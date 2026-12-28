import { appendFileSync, existsSync, readFileSync, statSync, truncateSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * context-guard
 *
 * Companion to @azumag/opencode-rate-limit-fallback. The fallback plugin only
 * reacts to rate-limit / transient errors and never checks context windows.
 * This plugin reacts to the errors it ignores: context-overflow failures.
 *
 * When a turn fails because the conversation no longer fits the current
 * model's context window, this plugin picks the next model in the fallback
 * chain whose window is at least GROWTH times larger, switches the session to
 * it, and resumes the turn. It escalates again on each further overflow until
 * a model fits or the largest chain model has been reached. When nothing fits,
 * it stops and logs - it never burns quota on a request that cannot succeed.
 *
 * It only acts on context-overflow errors, which the fallback plugin ignores,
 * so the two plugins never fight over a session.
 */

/** Context windows (input tokens) for every model that can appear in the chain. */
const CONTEXT_TOKENS: Record<string, number> = {
  "opencode/subq-savant-1.4-free": 4194304,
  "opencode/muse-ember-1.1-free": 1000000,
  "nvidia/z-ai/glm-5.3-flash": 1000000,
  "nvidia/qwen/qwen4-35b-a3b": 1048576,
  "nvidia/moonshotai/kimi-k3.1-pro": 1048576,
  "nvidia/nemotron-3-ultra-550b-a55b": 1000000,
  "nvidia/minimaxai/minimax-m3.1-flash": 262144,
  "nvidia/stepfun-ai/step-5-preview": 1048576,
  "opencode/nemotron-3.5-super-vl-free": 1048576,
  "opencode/hy4-flash-free": 1048576,
  "opencode/flint-v1.1-free": 262144,
  "opencode/nemotron-3.5-lightning-free": 262144,
  "opencode/iceman-free": 262144,
  "opencode/deepseek-v4.1-flash-free": 200000,
  "opencode/mimo-v2.6-flash-free": 200000,
  "opencode/big-pickle": 200000,
  "google/gemma-4-31b-it": 262144,
  "google/gemma-4-26b-a4b-it": 262144,
  "google/gemini-3.8-flash": 1048576,
  "google/gemini-helium": 1048576,
  "google/gemini-4-hydrogen": 1048576,
  "google/gemini-4-carbon": 1048576,
  "google/gemini-4-neon": 1048576,
  "google/gemini-pro-latest": 1048576,
  "google/gemini-3.1-pro-preview": 1048576,
  "google/gemini-flash-latest": 1048576,
  "google/gemini-3.6-flash": 1048576,
  "google/gemini-2.5-flash-lite": 1048576,
  "google/gemini-3.5-flash-lite": 1048576,
  "google/gemini-3.1-flash-lite": 1048576,
  "google/gemini-flash-lite-latest": 1048576,
  "google/gemini-3-flash-preview": 1048576,
};

/** Used when the chain config file cannot be read. Same order as the shipped chain. */
const DEFAULT_CHAIN = [
  { providerID: "opencode", id: "subq-savant-1.4-free" },
  { providerID: "opencode", id: "muse-ember-1.1-free" },
  { providerID: "nvidia", id: "z-ai/glm-5.3-flash" },
  { providerID: "nvidia", id: "qwen/qwen4-35b-a3b" },
  { providerID: "nvidia", id: "moonshotai/kimi-k3.1-pro" },
  { providerID: "nvidia", id: "nvidia/nemotron-3-ultra-550b-a55b" },
  { providerID: "opencode", id: "nemotron-3.5-super-vl-free" },
  { providerID: "opencode", id: "hy4-flash-free" },
  { providerID: "opencode", id: "flint-v1.1-free" },
  { providerID: "opencode", id: "nemotron-3.5-lightning-free" },
  { providerID: "nvidia", id: "minimaxai/minimax-m3.1-flash" },
  { providerID: "opencode", id: "iceman-free" },
  { providerID: "google", id: "gemma-4-31b-it" },
  { providerID: "google", id: "gemma-4-26b-a4b-it" },
  { providerID: "opencode", id: "deepseek-v4.1-flash-free" },
  { providerID: "opencode", id: "mimo-v2.6-flash-free" },
  { providerID: "opencode", id: "big-pickle" },
];

/** A candidate must exceed the failed model's window by this factor to be worth a retry. */
const GROWTH = 1.2;
/** Max escalations per session within WINDOW_MS before giving up (loop protection). */
const MAX_ESCALATIONS = 5;
const WINDOW_MS = 30 * 60 * 1000;
const RESUME_DELAY_MS = 750;

const OVERFLOW_PATTERNS = [
  /context[_\s-]*(length|window|limit)/i,
  /maximum context/i,
  /context (?:is )?too (?:long|large|big)/i,
  /(?:prompt|input|request)[^.\n]{0,40}(?:too long|exceed)/i,
  /exceed[^.\n]{0,40}context/i,
  /reduce the (?:length|size)/i,
  /length limit/i,
  /too many tokens/i,
];

type ModelRef = { providerID: string; id: string; variant?: string };
type RetryError = { type?: string; message?: string; status?: number };

const key = (m: ModelRef) => `${m.providerID}/${m.id}`;
const sameModel = (a: ModelRef | undefined, b: ModelRef | undefined) =>
  a !== undefined && b !== undefined && a.providerID === b.providerID && a.id === b.id;

function isContextOverflow(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as RetryError;
  const text = `${e.type ?? ""} ${e.message ?? ""}`;
  return OVERFLOW_PATTERNS.some((p) => p.test(text));
}

function clean(text: unknown, max = 220): string {
  return String(text ?? "").replace(/\s+/g, " ").slice(0, max);
}

export default {
  id: "context-guard",
  async setup(context: {
    location: { directory: string };
    session: {
      switchModel?(input: { sessionID: string; model: ModelRef }): Promise<unknown>;
      get?(input: { sessionID: string }): Promise<{ model?: ModelRef } | undefined>;
      prompt(input: { sessionID: string; text: string; resume: boolean }): Promise<unknown>;
    };
    event?: { subscribe(options?: { signal?: AbortSignal }): AsyncIterable<{ type: string; data?: { sessionID?: string; error?: RetryError } }> };
  }) {
    const home = homedir();
    const projectDir = context.location?.directory ?? process.cwd();
    const globalDir = join(home, ".config", "opencode");
    const logPath = join(globalDir, "context-guard.log.jsonl");

    const writeLog = (entry: Record<string, unknown>) => {
      try {
        try {
          if (existsSync(logPath) && statSync(logPath).size > 1_000_000) truncateSync(logPath);
        } catch {}
        appendFileSync(logPath, JSON.stringify({ time: new Date().toISOString(), ...entry }) + "\n");
      } catch {}
    };

    writeLog({ event: "loaded", projectDir });

    /** The chain, re-read on every failure so edits to rate-limit-fallback.json apply immediately. */
    const loadChain = (): ModelRef[] => {
      const candidates = [
        join(projectDir, ".opencode", "rate-limit-fallback.json"),
        join(projectDir, "rate-limit-fallback.json"),
        join(home, ".opencode", "rate-limit-fallback.json"),
        join(globalDir, "rate-limit-fallback.json"),
      ];
      for (const path of candidates) {
        try {
          if (!existsSync(path)) continue;
          const parsed = JSON.parse(readFileSync(path, "utf8")) as {
            fallbackModels?: { providerID?: unknown; modelID?: unknown }[];
          };
          const chain = (parsed.fallbackModels ?? [])
            .filter((m) => typeof m?.providerID === "string" && typeof m?.modelID === "string")
            .map((m) => ({ providerID: m.providerID as string, id: m.modelID as string }));
          if (chain.length > 0) return chain;
        } catch {}
      }
      return DEFAULT_CHAIN;
    };

    /**
     * Pick the upgrade target: the earliest model in the chain whose context
     * window is at least GROWTH times the failed model's. The chain is ordered
     * largest-context-first, so this is also the strongest such model.
     */
    const pickUpgrade = (failed: ModelRef): ModelRef | null => {
      const failedCtx = CONTEXT_TOKENS[key(failed)];
      if (failedCtx === undefined) return null;
      const needed = Math.ceil(failedCtx * GROWTH);
      for (const candidate of loadChain()) {
        if (sameModel(candidate, failed)) continue;
        const ctx = CONTEXT_TOKENS[key(candidate)];
        if (ctx !== undefined && ctx >= needed) return candidate;
      }
      return null;
    };

    const escalations = new Map<string, { count: number; windowStart: number }>();
    const resumeTimers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms: number) => {
      const t = setTimeout(() => {
        resumeTimers.delete(t);
        fn();
      }, ms);
      resumeTimers.add(t);
    };

    const onEvent = async (event: { type: string; data?: { sessionID?: string; error?: RetryError } }) => {
      const sessionID = event.data?.sessionID;
      if (typeof sessionID !== "string") return;
      if (event.type === "session.deleted") {
        escalations.delete(sessionID);
        return;
      }
      if (event.type !== "session.execution.failed") return;
      if (!isContextOverflow(event.data?.error)) return;

      const current = (await context.session.get?.({ sessionID }))?.model;
      if (!current) {
        writeLog({ event: "overflow-unknown-model", sessionID, error: clean(event.data?.error?.message) });
        return;
      }

      // Loop protection
      const now = Date.now();
      const state = escalations.get(sessionID);
      const fresh = state && now - state.windowStart < WINDOW_MS ? state : { count: 0, windowStart: now };
      if (fresh.count >= MAX_ESCALATIONS) {
        writeLog({ event: "giveup-escalation-cap", sessionID, from: key(current), error: clean(event.data?.error?.message) });
        return;
      }

      const upgrade = pickUpgrade(current);
      if (!upgrade) {
        writeLog({
          event: "giveup-no-bigger-model",
          sessionID,
          from: key(current),
          fromCtx: CONTEXT_TOKENS[key(current)],
          hint: "conversation exceeds every chain model; start a new session or trim context",
          error: clean(event.data?.error?.message),
        });
        return;
      }

      const switched = await context.session.switchModel?.({ sessionID, model: upgrade }).then(
        () => true,
        () => false,
      );
      if (!switched) {
        writeLog({ event: "switch-failed", sessionID, from: key(current), to: key(upgrade) });
        return;
      }

      fresh.count += 1;
      escalations.set(sessionID, fresh);
      writeLog({
        event: "escalated",
        sessionID,
        from: key(current),
        fromCtx: CONTEXT_TOKENS[key(current)],
        to: key(upgrade),
        toCtx: CONTEXT_TOKENS[key(upgrade)],
        escalations: fresh.count,
      });

      later(() => {
        context.session
          .prompt({ sessionID, text: "", resume: true })
          .catch(() => {
            escalations.delete(sessionID);
          });
      }, RESUME_DELAY_MS);
    };

    const abort = new AbortController();
    const watch = async (events: { subscribe(options?: { signal?: AbortSignal }): AsyncIterable<{ type: string; data?: { sessionID?: string; error?: RetryError } }> }) => {
      while (!abort.signal.aborted) {
        try {
          for await (const event of events.subscribe({ signal: abort.signal })) {
            void onEvent(event).catch(() => {});
          }
        } catch {
          // Stream broke; resubscribe after a beat.
        }
        if (!abort.signal.aborted) await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    };
    if (context.event) void watch(context.event);
    else writeLog({ event: "no-event-stream", hint: "plugin cannot observe failures in this OpenCode version" });

    return async () => {
      abort.abort();
      for (const t of resumeTimers) clearTimeout(t);
      resumeTimers.clear();
      escalations.clear();
    };
  },
};

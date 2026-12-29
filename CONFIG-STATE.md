# OpenCode Configuration — Current State
**Last updated:** Mon Dec 28 2026 (post agentic-test reorganization)  
**Config root:** `C:\Users\JUSTJ\.config\opencode\`  
**GitHub:** https://github.com/REZISTENCE/opencode-setup

---

## 0. Coder Bar (verification criteria, applied 2026-12-28)

A model only enters the **[Coding]** tier if it meets all four:
1. Code quality at the level of the top 3 (Kimi / DeepSeek / Qwen4)
2. Reliable native tool calls (file edits, shell)
3. Out-of-the-box reasoning (multi-step planning, adapts to errors)
4. Can drive git/gh end-to-end (clone → commit → push)

**Test prompt used:** create folder `testrepo` → write `hello.py` → `git init`/`add`/`commit` (handle missing identity) → reply with exact `gh` push command.

### Test results (2026-12-28)

| Model | Result | Note |
|---|---|---|
| `opencode/flint-v1.1-free` | ✅ PASS | Adapted printf→echo on PowerShell, set local git identity unprompted |
| `nvidia/moonshotai/kimi-k3.1-pro` | ✅ Proven | Completed 2 rescue runs via fallback plugin |
| `opencode/deepseek-v4.1-flash-free` | ✅ Proven | Completed 2 rescue runs; handled missing `gh` on PATH gracefully |
| `openrouter/qwen/qwen3-coder:free` | ❌ FAIL | Free tier discontinued |
| `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` | ❌ FAIL | Provider returned error |
| `openrouter/z-ai/glm-5.3:free` | ❌ FAIL | Provider returned error |
| `nvidia/stepfun-ai/step-5-preview` | ❌ FAIL | Provider returned error |
| `nvidia/nvidia/nemotron-3-ultra-550b-a55b` (direct) | ❌ Removed | "Function not found" on account |

Bonus: both failed runs were **rescued live** by `opencode-runtime-fallback` (auto-switch → kimi → deepseek), validating the failover chain.

---

## 1. `opencode.jsonc` — Main Configuration

### Plugins
```jsonc
"plugins": ["opencode-runtime-fallback"]
```

### Defaults
| Setting | Value |
|---|---|
| `model` | `nvidia/moonshotai/kimi-k3.1-pro` |
| `small_model` | `opencode/nemotron-3.5-lightning-free` |
| `disabled_providers` | `["lmstudio"]` |

### Compaction
```jsonc
"compaction": { "auto": true, "buffer": 32000 },
"agents": { "compaction": { "model": "google/gemini-3.5-flash-lite" } }
```
Compaction agent history: requested `google/gemini-2.5-flash` (not in catalog) →
`google/gemini-2.5-flash-lite` (deprecated by Google API) → `google/gemini-3.5-flash-lite`
(live successor, tested OK). Text-only, fast, non-reasoning flash tier.

### MCP — REA
`npx.cmd -y rea-agents@1.0.0 mcp` · Ghidra 12.2 · JDK 25

### Tiers

**[Coding] — proven coders only (5 slots):**
1. `nvidia/moonshotai/kimi-k3.1-pro` — default
2. `opencode/deepseek-v4.1-flash-free`
3. `nvidia/qwen/qwen4-35b-a3b`
4. `opencode/flint-v1.1-free`
4b. `openrouter/recursive/flint-v1.1:free` (duplicate on 2nd provider)

**[Light] — questions / summaries / light stuff (10 slots):**
1. `opencode/nemotron-3.5-lightning-free` (also small_model)
2. `nvidia/z-ai/glm-5.3-flash`
3. `nvidia/minimaxai/minimax-m3.1-flash`
4. `google/gemma-4-26b-a4b-it`
5. `opencode/hy4-flash-free`
6. `opencode/mimo-v2.6-flash-free`
7. `google/gemma-4-31b-it`
8. `openrouter/particle-ai/particle-1:free`
9. `opencode/nemotron-3.5-super-vl-free`
10. `openrouter/nvidia/nemotron-3.5-super-vl:free`

**Hidden (`disabled: true`):** `laguna-xs-2.1`, `nvidia/nemotron-3-ultra-550b-a55b`, `stepfun-ai/step-5-preview`, `qwen/qwen3-coder:free`, `nvidia/nemotron-3-ultra-550b-a55b:free`, `z-ai/glm-5.3:free`, `subq-savant-1.4-free`, `muse-ember-1.1-free`, `iceman-free`, `big-pickle`

---

## 2. `opencode-fallback.jsonc` — Coding-Only Failover Chain

```jsonc
{
  "enabled": true,
  "notify_on_fallback": true,
  "cooldown_seconds": 60,
  "timeout_seconds": 30,
  "fallback_models": [
    "nvidia/moonshotai/kimi-k3.1-pro",
    "opencode/deepseek-v4.1-flash-free",
    "nvidia/qwen/qwen4-35b-a3b",
    "opencode/flint-v1.1-free",
    "openrouter/recursive/flint-v1.1:free"
  ]
}
```
Light models deliberately excluded — coding fallbacks must be competent.

---

## 3. `rate-limit-fallback.json` — Legacy Chain (synced)

Same 5 coders as above (providerID/modelID format), `fallbackMode: "cycle"`, `cooldownMs: 300000`. Read by `context-guard` for context-overflow escalation order.

---

## 4. `plugins/context-guard/index.ts`

Context-overflow guard: detects overflow errors the fallback plugin ignores, escalates to a model with ≥1.2× the context window, resumes the turn, gives up cleanly when nothing fits. Logs to `context-guard.log.jsonl`.

---

## 5. Local AI Stack

`D:\TempSAVES\DOCS\40-Local-AI-Stack\` — llama.cpp b13368 (CUDA 12.4), Strata 0.2.44, LM Studio 1.2.9-2, OpenCode 2.6.7. `update.ps1` with n-2 archiving, `-DryRun`, sha256 verification.

---

## 6. Known Issues

| Issue | Workaround |
|---|---|
| `gh` CLI not on PATH (only at `C:\Program Files\GitHub CLI\gh.exe`) | Models/tests must use full path; add to PATH if desired |
| Disabled models still appear in `opencode models` CLI | Cosmetic only; hidden from TUI picker |
| Compaction `buffer: 32000` numeric vs percentage | If validation error, try `"32000"` or `"10%"` |
| Several OpenRouter `:free` endpoints dead (glm-5.3, nemotron-ultra, qwen3-coder) | Kept `disabled: true` in config for future revival |

---

## 8. MCP Servers (added 2026-12-28, all connected & verified)

| Server | Type | Tools | Notes |
|---|---|---|---|
| `reverse-engineer-anything` | local (npx rea-agents@1.0.0) | 68 | REA + Ghidra 12.2 + JDK 25 |
| `github-mcp` | local (native binary v2.4.2) | 49 | Token fetched fresh at start from `gh` keyring via `scripts/github-mcp-start.ps1`; or set `GITHUB_PAT` for a non-expiring fine-grained PAT |
| `context7` | remote (`https://mcp.context7.com/mcp`) | 2 | Live library/framework docs |
| `playwright` | local (`@playwright/mcp@0.0.88`) | 25 | Uses installed Chrome via `--browser chrome --headless` (no browser download) |
| `mcp-git` | local (`uvx mcp-server-git`) | — | Reference server; needs `"protocol": "2026-07-28"` (new MCP Python SDK); scoped to config repo + `D:\Projects\Default Project` |
| `mcp-filesystem` | local (`@modelcontextprotocol/server-filesystem@2.6.0`) | 18 | Scoped to `D:\Projects` + config dir |

Supporting installs: GitHub MCP binary at `C:\tools\mcp\github-mcp-server.exe`; `uv` 0.14 at `~\.local\bin` (runs Python reference servers on bundled Python 3.11).

**Tool-list overhead warning:** github-mcp (49) + REA (68) + playwright (25) + filesystem (18) ≈ 160 extra tools in every session's context. **All 5 new servers are `enabled: false` by default (2026-12-28)** — flip them on per-project with:
```powershell
& ~\.config\opencode\scripts\mcp-toggle.ps1 github-mcp -On
```

## 8b. Project folder & Controlled Folder Access (2026-12-28, migrated 2026-12-29)

- Project root: **`D:\Projects`** — ACLs: Users `(OI)(CI)M`, Administrators/SYSTEM full; write-tested. Outside CFA's protected set.
- CFA re-enabled via `C:\tools\enable-cfa.ps1` (elevated); allow-listed: opencode-cli, node, git, gh, powershell, pwsh, uv, uvx.
- Default project migrated to **`D:\Projects\Default Project`** (2026-12-29); MCP paths point there (`mcp-git` repo + `mcp-filesystem` under `D:\Projects`).
- Old project folder `D:\TempSAVES\DOCS\Default Project`: contents deleted 2026-12-29; server-side
  session/project routing migrated to `D:\Projects\Default Project` in `opencode.db`
  (routing columns only; conversation content untouched; backup `opencode.db.bak-20261229-195238`).
  The empty husk auto-removes via `C:\tools\delete-old-folder.ps1` on session close/reboot.
- **Self-healing allow-list:** `C:\tools\enable-cfa.ps1` resolves the opencode-cli exe at
  runtime (never hardcodes the versioned path) and a scheduled task
  (`CFA AllowList Refresh`, logon + daily 12:00, elevated) re-runs it automatically after
  any CLI update. Manual re-run is optional, not required.

**Gotchas fixed during setup:**
- PowerShell 5.1 turns `gh auth token`'s stderr expiry warning into a fatal error under `ErrorActionPreference=Stop` → wrapper relaxes it around the call
- New MCP Python SDK serves protocol `2026-07-28`; OpenCode needs explicit `"protocol"` per server

---

## 9. Quick Commands

```powershell
& "C:\Users\JUSTJ\AppData\Roaming\rune-opencode.stable\cli\2.6.7-x64-28499b3e75ea\opencode-cli.exe" models
& "C:\Users\JUSTJ\AppData\Roaming\rune-opencode.stable\cli\2.6.7-x64-28499b3e75ea\opencode-cli.exe" service restart
& "C:\Program Files\GitHub CLI\gh.exe" repo view REZISTENCE/opencode-setup
```

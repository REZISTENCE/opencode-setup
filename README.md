# OpenCode Setup — Free Fallback Chain + Context Guard + Local AI Stack

Replicate a complete OpenCode V2 environment that survives rate limits, context overflows, and provider outages using only **free** models and providers.

## What This Setup Gives You

| Feature | How It Works |
|---|---|
| **17-model fallback chain** | Cycles through free models from NVIDIA NIM, OpenCode, OpenRouter, and Google when 429/503/timeout errors hit |
| **Context-overflow guard** | Local plugin that detects context-window exhaustion (which the fallback plugin ignores) and auto-escalates to a larger-context model |
| **Top-3 coding models** | Kimi K3.1 Pro → DeepSeek V4.1 Flash → Qwen4 35B-A3B (ordered by preference) |
| **Automatic compaction** | Compacts when within 32k tokens of the model's window, using `nemotron-3.5-lightning-free` for summarisation turns |
| **REA + Ghidra** | Reverse Engineer Anything MCP server for binary analysis, decompilation, and application graph recovery |
| **Local AI stack** | llama.cpp, Strata, LM Studio, OpenCode desktop — downloadable via `update.ps1` with n-2 archiving |

## Quick Start

### 1. Clone this repo
```powershell
git clone https://github.com/YOUR-USERNAME/opencode-setup.git
cd opencode-setup
```

### 2. Install (script) or copy config manually

Or run `pwsh -NoProfile -File scripts/setup.ps1` — it does everything below plus MCP
dependencies (GitHub MCP binary, uv, token wrapper).

<details>
<summary>Manual copy</summary>

### 2b. Copy config to OpenCode
```powershell
# Copy main config
Copy-Item opencode.jsonc "$env:USERPROFILE\.config\opencode\opencode.jsonc"

# Copy fallback chain
Copy-Item opencode-fallback.jsonc "$env:USERPROFILE\.config\opencode\opencode-fallback.jsonc"

# Copy legacy rate-limit fallback
Copy-Item rate-limit-fallback.json "$env:USERPROFILE\.config\opencode\rate-limit-fallback.json"

# Copy context-guard plugin
New-Item -ItemType Directory -Path "$env:USERPROFILE\.config\opencode\plugins\context-guard" -Force
Copy-Item plugins\context-guard\index.ts "$env:USERPROFILE\.config\opencode\plugins\context-guard\index.ts"
Copy-Item AGENTS.md "$env:USERPROFILE\.config\opencode\AGENTS.md"
Copy-Item skills -Destination "$env:USERPROFILE\.config\opencode\skills" -Recurse -Force
```

</details>

### 3. Set environment variables
```powershell
# NVIDIA NIM API key (free tier)
[System.Environment]::SetEnvironmentVariable("NVIDIA_API_KEY", "your-nim-key", "User")

# Optional: OpenRouter key for overflow models
[System.Environment]::SetEnvironmentVariable("OPENROUTER_API_KEY", "your-openrouter-key", "User")
```

### 4. Restart OpenCode
```powershell
& "$env:USERPROFILE\AppData\Roaming\rune-opencode.stable\cli\2.6.7-x64-28499b3e75ea\opencode-cli.exe" service restart
```

### 5. Verify
```powershell
# List models
& "..."\opencode-cli.exe models

# Test default model (Kimi)
& "..."\opencode-cli.exe run -m nvidia/moonshotai/kimi-k3.1-pro "Reply SHORT: OK"
```

## Files in This Repo

| File | Purpose |
|---|---|
| `opencode.jsonc` | Main OpenCode config — providers, models, compaction, MCP/REA, defaults |
| `opencode-fallback.jsonc` | Ordered 14-model failover chain (Kimi → DeepSeek → Qwen → ...) |
| `rate-limit-fallback.json` | Legacy 17-model cycle chain with 5-min cooldown |
| `plugins/context-guard/index.ts` | Local plugin: detects context overflow, auto-escalates to larger model |
| `skills/ms-store-check/SKILL.md` | Skill: Microsoft Store certification / MSIX readiness audit |
| `AGENTS.md` | Global agent rules: retry protocol, model/MCP conventions, design-system rules |
| `scripts/retry.ps1` | Wait-&-retry wrapper for permission errors (3×60s, never relocate) |
| `scripts/mcp-toggle.ps1` | Flip MCP servers on/off in opencode.jsonc |
| `scripts/github-mcp-start.ps1` | GitHub MCP token wrapper (gh keyring or GITHUB_PAT) |
| `SETUP.md` | Detailed step-by-step replication guide |
| `scripts/setup.ps1` | PowerShell script to automate installation |

## MCP Servers (added 2026-12-28)

| Server | What it gives you |
|---|---|
| `github-mcp` (native binary v2.4.2) | 49 GitHub tools: repos, PRs, issues, actions, code search. Token fetched fresh from `gh` keyring at start (or `GITHUB_PAT`) |
| `context7` (remote) | Live, up-to-date library/framework docs before writing code |
| `playwright` (`@playwright/mcp@0.0.88`) | 25 browser-automation tools; drives your installed Chrome headless |
| `mcp-git` (uvx reference server) | Git repo operations; needs `"protocol": "2026-07-28"` |
| `mcp-filesystem` (reference server) | Scoped file access to `D:\Projects` + config dir |
| `reverse-engineer-anything` | 68 REA tools (binaries, decompile, web bundles) + Ghidra |

`scripts/setup.ps1` installs the supporting pieces (GitHub MCP binary, uv). Note the tool-list overhead: ~160 extra tools ride in every session — toggle `enabled: false` per server for lean sessions.

## Model Tiers (verified by agentic test, 2026-12-28)

Every model was tested against a 4-part **coder bar**: real tool use, git execution
(with self-recovery from errors), out-of-the-box reasoning, and producing a correct
`gh` push command. Only models that passed (or are proven top coders) are in the
coding tier; everything else moved to the light tier or was disabled.

### [Coding] tier — coding fallback chain (competent only)

1. **`nvidia/moonshotai/kimi-k3.1-pro`** — default, agentic, vision, 1M ctx
2. **`opencode/deepseek-v4.1-flash-free`** — tested, strong coder
3. **`nvidia/qwen/qwen4-35b-a3b`** — fast, 1M output tokens
4. **`opencode/flint-v1.1-free`** — tested PASS (adapts to PowerShell quirks)
4b. **`openrouter/recursive/flint-v1.1:free`** — same model, second provider

### [Light] tier — questions, summaries, light stuff

1. `opencode/nemotron-3.5-lightning-free` (also small_model)
2. `nvidia/z-ai/glm-5.3-flash` · 3. `nvidia/minimaxai/minimax-m3.1-flash`
4. `google/gemma-4-26b-a4b-it` · 5. `opencode/hy4-flash-free`
6. `opencode/mimo-v2.6-flash-free` · 7. `google/gemma-4-31b-it`
8. `openrouter/particle-ai/particle-1:free`
9. `opencode/nemotron-3.5-super-vl-free` · 10. `openrouter/nvidia/nemotron-3.5-super-vl:free`

### Disabled (failed test or dead endpoints — kept for future revival)

`laguna-xs-2.1`, `nvidia/nemotron-3-ultra-550b-a55b` (+ `:free` via OpenRouter),
`stepfun-ai/step-5-preview`, `qwen/qwen3-coder:free` (free tier discontinued),
`z-ai/glm-5.3:free`, `subq-savant-1.4-free`, `muse-ember-1.1-free`, `iceman-free`, `big-pickle`

## Local AI Stack

Downloaded installers live at `D:\TempSAVES\DOCS\40-Local-AI-Stack\` on your machine. The `update.ps1` script dynamically resolves latest versions, verifies checksums, archives previous versions (n-2), and supports dry-run mode.

| Tool | Version |
|---|---|
| llama.cpp | b13368 (CUDA 12.4) |
| Strata | 0.2.44 |
| LM Studio | Bionic 1.2.9-2 |
| OpenCode desktop | 2.6.7 |

## Known Limitations

- **Default model must exist on your account**: `nemotron-3-ultra-550b-a55b` returned "Function not found" — switched default to `kimi-k3.1-pro`
- **Disabled models still appear in `opencode models` CLI**: `disabled: true` hides from TUI picker only
- **Compaction `buffer`**: numeric value `32000`; if OpenCode rejects it, try `"32000"` or `"10%"`
- **Y: (NAS) offline**: Local AI Stack `_library.ps1` integration is parked; D: stack is standalone

## License

MIT — use freely, modify as needed.

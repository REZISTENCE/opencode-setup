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

### 2. Copy config to OpenCode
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
```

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
| `SETUP.md` | Detailed step-by-step replication guide |
| `scripts/setup.ps1` | PowerShell script to automate installation |

## Default Model Chain

1. **`nvidia/moonshotai/kimi-k3.1-pro`** — 1M context, vision-capable, default coding model
2. **`opencode/deepseek-v4.1-flash-free`** — OpenCode free, strong coder
3. **`nvidia/qwen/qwen4-35b-a3b`** — NVIDIA NIM, 1M output tokens
4. `openrouter/particle-ai/particle-1:free` — OpenRouter overflow
5. `nvidia/stepfun-ai/step-5-preview` — Reasoning model
6. `openrouter/qwen/qwen3-coder:free` — Qwen3 Coder 480B
7. `opencode/flint-v1.1-free` + `openrouter/recursive/flint-v1.1:free` — Dual Flint failover
8. `opencode/nemotron-3.5-super-vl-free` + `openrouter/nvidia/nemotron-3.5-super-vl:free` — Vision/UI backup
9. `nvidia/z-ai/glm-5.3-flash` — 1M docs/logs
10. `opencode/nemotron-3.5-lightning-free` — Fastest general model (also compaction agent)
11. `google/gemma-4-26b-a4b-it` — Fast Q&A

## Hidden Models (disabled in picker)

These are kept in config but marked `disabled: true` so they don't clutter the model selector:
- `laguna-xs-2.1` (NVIDIA)
- `subq-savant-1.4-free`, `muse-ember-1.1-free`, `iceman-free`, `big-pickle` (OpenCode)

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

# Step-by-Step Replication Guide

Follow these steps to replicate this OpenCode setup on any Windows machine.

## Prerequisites

- Windows 10/11 with PowerShell 7+
- OpenCode CLI installed (check `where opencode-cli`)
- NVIDIA GPU with at least 4 GB VRAM (optional, for local models)
- Internet access for API providers

## Step 1: Get API Keys

### NVIDIA NIM (required for cloud models)
1. Go to https://build.nvidia.com/
2. Sign up and get a free API key
3. Set it:
   ```powershell
   [System.Environment]::SetEnvironmentVariable("NVIDIA_API_KEY", "your-key", "User")
   ```

### OpenRouter (optional, for overflow models)
1. Go to https://openrouter.ai/
2. Get a free API key
3. Set it:
   ```powershell
   [System.Environment]::SetEnvironmentVariable("OPENROUTER_API_KEY", "your-key", "User")
   ```

## Step 2: Install OpenCode CLI

Download from https://opencode.ai/ or use winget:
```powershell
winget install OpenCode
```

Verify:
```powershell
opencode-cli --version
```

## Step 3: Copy Configuration Files

```powershell
$configDir = "$env:USERPROFILE\.config\opencode"
New-Item -ItemType Directory -Path $configDir -Force

# Main config
Copy-Item opencode.jsonc "$configDir\opencode.jsonc"

# Fallback chain
Copy-Item opencode-fallback.jsonc "$configDir\opencode-fallback.jsonc"

# Legacy rate-limit fallback
Copy-Item rate-limit-fallback.json "$configDir\rate-limit-fallback.json"

# Context-guard plugin
New-Item -ItemType Directory -Path "$configDir\plugins\context-guard" -Force
Copy-Item plugins\context-guard\index.ts "$configDir\plugins\context-guard\index.ts"
```

## Step 4: Restart OpenCode

```powershell
# Find your OpenCode CLI path
$cli = Get-Command opencode-cli -ErrorAction SilentlyContinue
if (-not $cli) {
  $cli = "C:\Users\$env:USERNAME\AppData\Roaming\rune-opencode.stable\cli\*\opencode-cli.exe"
}

& $cli service restart
```

## Step 5: Verify Installation

```powershell
# List available models
& $cli models | Select-String "kimi|deepseek|qwen"

# Test default model
& $cli run -m nvidia/moonshotai/kimi-k3.1-pro "Reply SHORT: OK"

# Check plugins loaded
Get-Content "$env:USERPROFILE\.local\share\opencode\log\opencode.log" -Tail 20 | Select-String "plugin"
```

## Step 6: Set Default Model (if needed)

If you want to override the default:
```powershell
& $cli config set model nvidia/moonshotai/kimi-k3.1-pro
```

## Step 7: Optional — Install Local AI Stack

The local AI stack (llama.cpp, Strata, LM Studio, OpenCode desktop) is at `D:\TempSAVES\DOCS\40-Local-AI-Stack\` on the original machine. Copy the `update.ps1` script and run:

```powershell
# Dry run first (no downloads)
pwsh -NoProfile -File update.ps1 -DryRun

# Real run (downloads ~2.4 GB)
pwsh -NoProfile -File update.ps1
```

Then double-click installers for Strata, LM Studio, and OpenCode desktop. llama.cpp is portable — run `llama-server.exe` directly.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Function not found" on default model | Change `"model"` in `opencode.jsonc` to `nvidia/moonshotai/kimi-k3.1-pro` |
| Disabled models show in CLI | Expected — `disabled: true` hides from TUI picker only |
| Compaction config error | Change `buffer: 32000` to `buffer: "10%"` in `opencode.jsonc` |
| Context overflow not caught | Ensure `plugins/context-guard/index.ts` is in the plugins folder |
| 429 errors not failing over | Check `opencode-runtime-fallback` plugin loaded in server logs |

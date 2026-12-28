#!/usr/bin/env pwsh
# opencode-setup.ps1 — Automated installation script
# Replicates the complete OpenCode fallback + context-guard + compaction setup

param(
  [string]$ConfigDir = "$env:USERPROFILE\.config\opencode",
  [string]$RepoDir = (Get-Location).Path,
  [switch]$Force
)

Write-Host "=== OpenCode Setup ===" -ForegroundColor Cyan

# 1. Ensure config directory exists
if (-not (Test-Path $ConfigDir)) {
  New-Item -ItemType Directory -Path $ConfigDir -Force | Out-Null
  Write-Host "Created config directory: $ConfigDir" -ForegroundColor Green
}

# 2. Copy main config
$src = Join-Path $RepoDir "opencode.jsonc"
$dst = Join-Path $ConfigDir "opencode.jsonc"
if (Test-Path $src) {
  Copy-Item $src $dst -Force
  Write-Host "Installed: opencode.jsonc" -ForegroundColor Green
} else {
  Write-Host "MISSING: $src" -ForegroundColor Red
}

# 3. Copy fallback chain
$src = Join-Path $RepoDir "opencode-fallback.jsonc"
$dst = Join-Path $ConfigDir "opencode-fallback.jsonc"
if (Test-Path $src) {
  Copy-Item $src $dst -Force
  Write-Host "Installed: opencode-fallback.jsonc" -ForegroundColor Green
}

# 4. Copy legacy rate-limit fallback
$src = Join-Path $RepoDir "rate-limit-fallback.json"
$dst = Join-Path $ConfigDir "rate-limit-fallback.json"
if (Test-Path $src) {
  Copy-Item $src $dst -Force
  Write-Host "Installed: rate-limit-fallback.json" -ForegroundColor Green
}

# 5. Copy context-guard plugin
$pluginDst = Join-Path $ConfigDir "plugins\context-guard"
New-Item -ItemType Directory -Path $pluginDst -Force | Out-Null
$src = Join-Path $RepoDir "plugins\context-guard\index.ts"
$dst = Join-Path $pluginDst "index.ts"
if (Test-Path $src) {
  Copy-Item $src $dst -Force
  Write-Host "Installed: plugins/context-guard/index.ts" -ForegroundColor Green
}

# 6. Reminder about environment variables
Write-Host @"
=== IMPORTANT ===
Set these environment variables (User scope) before restarting OpenCode:

  [System.Environment]::SetEnvironmentVariable("NVIDIA_API_KEY", "your-nim-key", "User")
  [System.Environment]::SetEnvironmentVariable("OPENROUTER_API_KEY", "your-openrouter-key", "User")

Then restart OpenCode:
  opencode-cli service restart

Verify:
  opencode-cli models
"@ -ForegroundColor Yellow

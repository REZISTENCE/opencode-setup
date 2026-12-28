# mcp-toggle.ps1 — flip an MCP server on/off in opencode.jsonc
# Usage:
#   .\mcp-toggle.ps1 github-mcp -On
#   .\mcp-toggle.ps1 playwright -Off
#   .\mcp-toggle.ps1 context7 -On; .\mcp-toggle.ps1 mcp-git -On; .\mcp-toggle.ps1 mcp-filesystem -On
# OpenCode hot-reloads the config; no restart needed.
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Server,
    [switch]$On,
    [switch]$Off
)

if (-not $On -and -not $Off) { throw 'Pass -On or -Off' }
$want = if ($On) { 'true' } else { 'false' }
$path = Join-Path $env:USERPROFILE '.config\opencode\opencode.jsonc'

$text = Get-Content $path -Raw
$pattern = '(?s)("' + [regex]::Escape($Server) + '"\s*:\s*\{.*?)"enabled"\s*:\s*(true|false)'
if ($text -notmatch $pattern) { throw "Server '$Server' not found in $path" }
$text = [regex]::Replace($text, $pattern, ('${1}"enabled": ' + $want))
Set-Content -Path $path -Value $text -NoNewline

Write-Host "toggled: $Server -> enabled: $want" -ForegroundColor Green

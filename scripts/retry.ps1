# retry.ps1 — wait & retry wrapper for PERMISSION errors only.
# Protocol (also in AGENTS.md): on a permission failure (access denied, EPERM/EACCES,
# UnauthorizedAccess, Defender Controlled Folder Access block) do NOT relocate files.
# Announce the wait, sleep 60s, retry — up to 3 attempts — because the user needs the
# window to approve the block in Defender/UAC. Non-permission errors fail immediately.
#
# Usage:
#   .\retry.ps1 { robocopy $src $dst /E /R:3 /W:60 }
#   .\retry.ps1 { Set-Content .\file.txt "data" }
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [scriptblock]$Command,
    [int]$Attempts = 3,
    [int]$WaitSeconds = 60
)

$permissionPatterns = @(
    'unauthorizedaccess',
    'access is denied',
    'access denied',
    'controlled folder',
    'eperm',
    'eacces',
    'permission denied',
    'blocked'
)

for ($i = 1; $i -le $Attempts; $i++) {
    try {
        & $Command
        return 0
    } catch {
        $msg = $_.Exception.Message
        $isPermission = $false
        foreach ($p in $permissionPatterns) {
            if ($msg -like "*$p*") { $isPermission = $true; break }
        }
        if (-not $isPermission) { throw }
        if ($i -eq $Attempts) {
            throw "Permission error persisted after $Attempts attempts: $msg"
        }
        Write-Host "WAITING FOR RETRY $i/$Attempts ($WaitSeconds s) - approve in Defender/UAC now, auto-retrying after wait: $msg" -ForegroundColor Yellow
        Start-Sleep -Seconds $WaitSeconds
    }
}

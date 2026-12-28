# github-mcp-server launcher (stdio wrapper)
# Fetches a FRESH GitHub token at every server start:
#   1. GITHUB_PAT env var (fine-grained PAT, if you set one — never expires)
#   2. otherwise `gh auth token` from the gh keyring (auto-refreshed by gh)
# The token is never written to disk or into any config file.
# NOTE: gh prints an expiry WARNING to stderr; Windows PowerShell 5.1 turns native
# stderr into error records, so we relax ErrorActionPreference around the call.

$token = $null
if ($env:GITHUB_PAT) {
    $token = $env:GITHUB_PAT
} else {
    $gh = 'C:\Program Files\GitHub CLI\gh.exe'
    if (Test-Path $gh) {
        $prev = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        $out = & $gh auth token 2>$null
        $ErrorActionPreference = $prev
        $token = ($out | Out-String).Trim()
    }
}
if (-not $token -or $token -notmatch '^(gho|ghu|ghs|ghp|github_pat)_') {
    throw 'No usable GitHub token. Set GITHUB_PAT or run: gh auth login'
}

$env:GITHUB_PERSONAL_ACCESS_TOKEN = $token
& 'C:\tools\mcp\github-mcp-server.exe' stdio

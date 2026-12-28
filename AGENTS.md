# Global agent rules (all sessions, all projects)

## Permission errors: wait & retry — never relocate

When a file or shell operation fails with a **permission error** (access denied, EPERM/EACCES,
UnauthorizedAccess, Windows Defender Controlled Folder Access block):

1. **Do NOT change folder or file locations** to work around it.
2. **Tell the user immediately**: you are waiting for retry N/3 (60 seconds) and they should
   approve the block in Defender/UAC during that window.
3. **Wait 60 seconds, retry the same operation. Maximum 3 attempts.**
4. Only after all 3 attempts fail, report the failure and ask the user how to proceed.

For scripted operations use `~\.config\opencode\scripts\retry.ps1` (implements exactly this
protocol). For robocopy use `/R:3 /W:60`. The CFA allow-list self-heals via the scheduled
task `CFA AllowList Refresh` (logon + daily), so most blocks resolve themselves or on user
approval — relocation is the last resort, not the first response.

## Model & MCP conventions

- Coding models must pass the agentic coder bar (tools + git + reasoning + gh push) before
  entering the fallback chain; see CONFIG-STATE.md §0.
- MCP servers ship disabled by default; enable per-project with
  `scripts\mcp-toggle.ps1 <server> -On`.
- Config lives in `~\.config\opencode` (a git clone of REZISTENCE/opencode-setup): edit,
  commit, push there. Projects live in `D:\Projects`.

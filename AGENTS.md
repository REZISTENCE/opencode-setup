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

## Communication Style
- Keep responses short, concise, and to the point unless asked otherwise.

## Environment & Execution Check (Ask First)
- Before executing plans or spawning sub-agents, check whether the active provider is a
  **local model** (e.g., Ollama/localhost) or a **cloud API**.
- If unclear or running locally, **ask the user first**:
  1. Are we running on a single local GPU or cloud APIs?
  2. Should sub-agents run **sequentially** (avoid VRAM/queue bottlenecks on local hardware)
     or **in parallel**?
- Adapt sub-agent concurrency and model routing based on the answer.

## Plan Mode Rules
- In Plan mode, **must** ask clarifying questions before proceeding.
- Never assume design choices, tech stack, or features.
- Use sub-agents or background agents for research when approved for the hardware setup.
- Use background agents to review different aspects of the plan before presenting it.

## Build / Edit Mode Rules (Sub-Agent Delegation)
- Act as a coordinator; delegate implementation to sub-agents to protect the main context.
- Sub-agents return only a concise final summary of what they completed.
- **Cloud APIs:** run independent tasks in parallel; complex tasks to flagship models,
  simple tasks (docs) to faster models.
- **Local hardware:** sub-agents sequentially (one at a time) unless the user explicitly
  approves parallel; keep context/summaries compact.

## Code Quality & Verification
- After completing features, run available verification commands (`lint`, `typecheck`,
  `test`, `build`).
- Strictly follow project database rules, security checks, and testing frameworks.

## UI & Design System
- Follow the project's **active** design system: by default the as-built spec (`UI-SPEC.md`
  §5 in this project). Alternate selectable styles in `design.md` apply only when the user
  explicitly chooses one; if ambiguous, ask which style before writing UI code.
- Do not invent new colors, arbitrary spacing, or unapproved fonts.
- After significant UI changes that introduce new tokens or patterns, update the active
  design doc, or add the new pattern to the chosen style in `design.md`.

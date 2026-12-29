---
name: ms-store-check
description: Audit a Windows application for Microsoft Store certification compliance, MSIX packaging readiness, and runtime stability before submission.
---

## Audit Checklist
Review the codebase and build configuration against Microsoft Store policies:
1. **No Self-Updaters:** Flag any built-in auto-update code (e.g., Squirrel, electron-updater, custom downloaders). Microsoft Store handles all updates; apps that download executable code get rejected.
2. **Clean Uninstallation & File Paths:** Ensure the app writes user data strictly to `AppData` (`Local` or `Roaming`) and never attempts to write to `Program Files` or system directories without elevation.
3. **Privacy & Network Disclosure:** List every external URL, analytics SDK, or API endpoint the app contacts so they can be declared in the Partner Center privacy policy.
4. **Placeholder & Crash Audit:** Scan for `TODO`s, dead buttons, broken links, uncaught promise rejections, or missing error boundaries that will cause immediate rejection during Microsoft's manual test pass.
5. **Manifest & Assets:** Verify that all required MSIX icon sizes, package identity names, and capability declarations (e.g., `internetClient`, `webcam`) match what the code actually uses.

---
name: Browser export checks
description: Notes for running Chromium-based export checks in this workspace.
---

The Room Furniture Studio check uses the system Chromium binary and the Chrome DevTools Protocol rather than adding a browser automation package. Replit's preview proxy is available at `http://127.0.0.1:80` when no `PORT` or explicit URL is supplied. CDP can briefly reject evaluations with “Inspected target navigated or closed” during reloads.

**Why:** This keeps the browser check repeatable without an app-level Playwright dependency, and transient navigation errors occurred while reloading the board fixture.

**How to apply:** Reuse the preview proxy for standalone browser checks, pass an explicit URL when testing another server, and retry transient CDP navigation errors while waiting for a page to settle.

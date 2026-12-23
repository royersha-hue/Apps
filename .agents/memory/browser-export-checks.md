---
name: Browser export checks
description: Notes for running Chromium-based export checks in this workspace.
---

The Room Furniture Studio check uses the system Chromium binary and the Chrome DevTools Protocol rather than adding a browser automation package. Replit's preview proxy is available at `http://127.0.0.1:80` when no `PORT` or explicit URL is supplied. CDP can briefly reject evaluations with “Inspected target navigated or closed” during reloads. Multi-page print checks should generate and inspect a PDF; `visibility: hidden` keeps non-print content in layout and can create blank trailing pages, so remove it from flow and keep the print sheet in normal flow. To test user-selectable paper formats, do not fix a page size in `@page`; pass explicit `paperWidth` and `paperHeight` with `preferCSSPageSize: false` to `Page.printToPDF`.

**Why:** This keeps browser checks repeatable without an app-level Playwright dependency. Inspecting actual PDFs catches blank pages and content issues that print-media CSS inspection alone misses. A fixed CSS page size can also prevent print-dialog paper and orientation choices from taking effect, while explicit CDP dimensions make those choices testable.

**How to apply:** Reuse the preview proxy for standalone browser checks, pass an explicit URL when testing another server, retry transient CDP navigation errors while waiting for a page to settle, and verify PDF page contents and bounds after print-style changes.

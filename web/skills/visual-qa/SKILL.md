---
name: visual-qa
description: Screenshot pages at mobile/tablet/desktop widths with headless Chromium and collect console errors and HTTP status. Use to check UI work, compare against a design, analyze reference sites, or verify a page renders.
---

# Visual QA with Playwright

Chromium and Playwright are preinstalled in the sandbox. Nothing runs on the host.

## Quick check
```bash
brain-shoot <outdir> <url> [url...]
```
Takes full-page screenshots at 375, 768 and 1440 px, writes `<outdir>/report.json`
(status code + console/page errors per shot) and exits non-zero if anything failed.
Save output under `$BRAIN_MEMORY/projects/$BRAIN_PROJECT/qa/<name>/` so later roles can see it.

## Then actually look
Open the PNGs and check against the design spec: spacing, alignment, overflow,
text wrapping, image cropping, sticky elements, focus states. A clean report.json is
not proof that the page looks right.

## Dev server
Start it in the background (`npm run dev > /tmp/dev.log 2>&1 &`), wait until it
responds (`curl -sf localhost:3000 >/dev/null`), then shoot `http://localhost:3000/...`.

## Custom flows
For interactions (forms, menus, CMS edit → frontend), write a small Playwright script
with `require('playwright')` (NODE_PATH is set) or use the project's own @playwright/test.
If the project pins a different Playwright version, run `npx playwright install chromium`
once in the project.

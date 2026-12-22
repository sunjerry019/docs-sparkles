# Plan: "Sparkles" browser extension for Google Docs

Typing in Google Docs makes sparkles appear at the cursor. Finishing a line triggers a silent "bing, yay!" celebration. Randomness and variety are built in. Target: Firefox first; Chrome should work from the same code (see "Chrome compatibility").

## The hard part: Google Docs doesn't type into a normal page
Google Docs draws the document onto a `<canvas>`, so the page holds no ordinary text box to watch. The extension depends on two tricks, and Google could change either one:

1. **Catching keystrokes.**
   - Keys go into a hidden iframe (historically `.docs-texteventtarget-iframe`).
   - Key events inside that iframe don't reach the main page, so listeners must be attached inside the iframe (via `iframe.contentDocument` from the top-frame content script).
   - The iframe appears after page load, so wait for it with a `MutationObserver`.
   - Fallback: inject the script into every frame (`all_frames: true` + `match_about_blank: true`).
2. **Finding where the cursor is.**
   - Docs still draws its blinking cursor as a real DOM element (historically `.kix-cursor-caret`).
   - `getBoundingClientRect()` on it gives screen coordinates for sparkles.
   - If not found, use the last known position or skip the effect.

**Spike result (2026-12-14, Firefox Developer Edition only; Chrome not yet tested):**
- `.docs-texteventtarget-iframe` exists (`src="javascript:undefined"`). Listeners on its `contentDocument` from the top-frame script receive every key. The top document receives none.
- `.kix-cursor-caret` is present and its rect tracks the cursor; soft wraps show up as a downward caret jump.
- Decision: single capture path via `iframe.contentDocument` from the top frame; no `all_frames`.
- Still unverified: telling our own caret apart from collaborators' carets.

## What "done with a line" means (assumption, can be changed)
- **Enter pressed** (new paragraph): the big "bing, yay!" celebration.
- **Soft wrap** (cursor Y jumps down after a typed character): a smaller celebration.
- **Guards:** no celebration for empty lines, a held-down Enter key, or Enter pressed again within ~1.5 s.

If only Enter should count, drop the wrap detection.

## What triggers sparkles
- Only character-producing keys, plus optionally Backspace with a sadder, droopier effect.
- Ignored: Cmd/Ctrl shortcuts, arrow keys, IME composition intermediate steps.
- Key repeat (holding a key) is throttled.
- The extension never reads or stores what is typed. It only notices that a key was pressed.

## Drawing the effects
- One transparent, full-viewport canvas on top of Docs with `pointer-events: none`. It never takes focus.
- The `requestAnimationFrame` loop runs only while particles are alive; zero cost when idle.
- Particles are pooled and capped (~300).
- Pause when the tab is hidden.
- Respect `prefers-reduced-motion`: smaller, calmer effects.

## Randomness and variability
**Each keystroke picks at random:**
- 3–8 particles
- direction, speed, gravity
- size, spin, lifetime (400–900 ms)
- shape: 4-point star, dot, diamond, tiny ✦
- a colour from the current palette with slight hue jitter

**Typing streak:** fast typing builds a hidden combo counter that makes sparkles bigger and brighter; pausing decays it.

**Palettes:** gold, pastel, neon, aurora, etc. Rotate every few hundred characters or on line completion.

**Line-complete celebrations** (weighted random):

| Variant | Effect | Weight |
|---|---|---|
| Ring "bing" | Expanding glowing ring + quick flash at the cursor | common |
| Starburst | Radial explosion of stars | common |
| Word pop | Random word ("yay!", "nice!", "✨", "woo!", "ding!") floats up, random tilt/font | common |
| Confetti shower | Pieces drift down from the top edge | uncommon |
| Fireworks | 2–3 delayed bursts | uncommon |
| **Jackpot** | Rainbow shockwave, screen-edge glow, big "YAY!!" | ~1 in 50 |

Never repeat the same celebration twice in a row.

## File layout
```
manifest.json        # Manifest V3, gecko id, matches https://docs.google.com/document/*
src/
  adapters/gdocs.js  # hooks the hidden iframe, finds the cursor, emits onType / onLineDone
  engine/particles.js# pooled particles, physics, animation loop
  engine/effects.js  # sparkle + celebration variants, weighted random picks
  engine/random.js   # rand, pick, weightedPick, jitter helpers
  content.js         # wires the adapter to the effects
  options/           # intensity slider, palette lock, toggles (browser storage)
```
All Google Docs-specific code lives in `adapters/gdocs.js`. Another site later = a new adapter file.

## Build steps
1. **Spike:** content script that only logs key events and the cursor rect in a real doc. Verifies selectors and iframe behaviour, in both Firefox and Chrome.
2. **Typing sparkles:** canvas overlay, particles, one sparkle effect at the cursor.
3. **Line detection:** Enter + wrap detection + guards, one celebration variant.
4. **Variety:** all celebration variants, palettes, typing streak, jackpot.
5. **Polish:** reduced motion, options page, performance check on a long document. *Done 2026-12-14: settings page + popup, debug off by default, synthetic perf check (60 fps at 4× CPU throttle). A long real Doc is still to be checked by the user.*
6. **Packaging** (below).
7. **README** Write a README to the root of the repo. *Done: AMO link (https://addons.mozilla.org/en-US/firefox/addon/sparkles-typing-confetti/, approved 2026-12-18), name and an Overleaf screenshot added. A typing GIF would still be nice.*
   - **"Get the add-on" button:** Mozilla's official badge, saved as `docs/images/get-the-addon-firefox.svg`.
     - Guidelines: https://extensionworkshop.com/documentation/publish/promoting-your-extension/ (save the image, link it to the AMO listing)
     - SVG source: https://blog.mozilla.org/addons/files/2020/04/get-the-addon-fx-apr-2020.svg (PNG versions at 172×60 and 129×45 are on the guidelines page)

## Chrome compatibility
The same code should run in Chrome with small adjustments:
- **Manifest V3** is required in Chrome; Firefox supports it too, so use MV3 for both.
- **No background script** is needed, which avoids the main MV3 difference (Chrome service worker vs Firefox background scripts).
- **API namespace:** Firefox has `browser.*`, Chrome has `chrome.*`. Only `storage` is used (options page), so a one-line shim `const api = globalThis.browser ?? globalThis.chrome;` is enough. `webextension-polyfill` is the alternative.
- **`browser_specific_settings.gecko`** in the manifest is Firefox-only; Chrome ignores it with a warning. Optionally generate per-browser manifests in a tiny build script.
- **Iframe access:** a top-frame content script reading a same-origin `iframe.contentDocument` works in both browsers. Verify in the step-1 spike.
- **Installing:** Chrome is easier. "Load unpacked" in `chrome://extensions` with Developer mode on persists across restarts. Publishing to the Chrome Web Store costs a one-time $5 developer fee.

## Installing in Firefox
- **Development:** `web-ext run` for live reload, or "temporary add-on" from `about:debugging`.
- **Temporary add-ons disappear when Firefox restarts.**
- **Permanent:** either sign it as an "unlisted" add-on on addons.mozilla.org (free, not published), or use Firefox Developer Edition / Nightly with `xpinstall.signatures.required` = false.

## Publishing (step 6)
**Released:** 0.1.0 approved on AMO 2026-12-18: https://addons.mozilla.org/en-US/firefox/addon/sparkles-typing-confetti/

Decision (2026-12-14): publish **listed on addons.mozilla.org (AMO)**, source on **GitHub**, under the **MIT** licence (already in `LICENSE`). Release Firefox won't install unsigned add-ons, so GitHub alone only reaches Developer Edition/Nightly users. Chrome Web Store only after Chrome is actually tested.

Decision (2026-12-15): also publish on the **Chrome Web Store** (the one-time US$5 developer fee is fine), after the AMO release has settled: test in real Chrome first (Docs, Overleaf, Cmd+S, a custom server), add `npm run build:chrome` with a Chrome-only manifest, fill in the store's permission justifications and privacy form, and make a 440×280 promo tile.
  - 2026-12-18: tested in Chrome Canary on Google Docs, Overleaf and sharelatex.tum.de (all work). `npm run build:chrome`, store texts and the promo tile are in `docs/chrome-web-store.md`. Left: register (US$5) and upload.
  - 2026-12-21: registered and submitted 0.1.1 to the Chrome Web Store.
  - 2026-12-22: **published**: https://chromewebstore.google.com/detail/iejeiagmjipbbkbjhibbkmbgepefmojf. README has Google's official badge next to the Firefox one.

Before the first AMO upload:
- [x] **Permanent `gecko.id`:** `{f959c2e3-6041-4280-ac40-1c5a39f64235}` (a UUID, so it isn't tied to a username). Fixed from the first upload on; never change it.
- [x] **Options page** (step 5): settings page + toolbar popup (on/off, amount, toggles, palette, preview, debug).
- [x] **Icons:** `icons/sparkles.svg` is the source; PNGs at 16/32 (toolbar) and 48/96/128 (add-on). Re-render the PNGs if the SVG changes.
- [x] **`debug: false`** (users can turn it on under Settings → Advanced).
- [x] **Minimum version:** desktop 140 (includes ESR), `gecko_android` 142. Lint: 0 errors, 1 expected warning (`background.service_worker` is ignored by Firefox).
- [x] **Version:** `0.1.0` for the first release (uploaded to AMO 2026-12-15). The code is now at `0.1.1`; AMO never accepts the same version twice.
- [x] **Name:** "Sparkles – typing confetti" (site-neutral). Google Docs and Overleaf are mentioned only in the description; no logos, and the listing says it is unofficial (not affiliated with Google or Overleaf).
- [x] **Listing text:** drafted in `docs/amo-listing.md` (summary, description, release notes, form fields). Screenshots in `docs/screenshots/`. Description, and a privacy line saying it never reads or stores the text you type and collects no data.
- [x] **Reviewer notes** (in `docs/amo-listing.md`): explain the optional `https://*/*` / `http://*/*` host permissions. They are never requested as a whole: the settings page asks for one self-hosted Overleaf server at a time, and only `/project/*` pages get the content scripts. Also explain the `scripting` permission (registering those scripts) and the background script (keeps registrations in sync).
- [x] Source is plain unminified JS with no build step, so no separate source upload is needed for review.

## Roadmap after the first release
Decided 2026-12-14. Order: finish steps 5–7 for Google Docs and publish, then Overleaf, then (optionally) Monaco, then desktop VS Code as a separate project. **Changed 2026-12-15:** Overleaf (with custom servers) was moved before the first release.

### Overleaf (next site)
**Status 2026-12-15:** moved before the first release at the user's request. Built: shared `line-detector.js`, `overleaf.js`, overleaf.com in the manifest, custom servers (`sites.js`, `background.js`, settings section). Passes e2e against a real CodeMirror 6 editor. Confirmed loading on sharelatex.tum.de (CodeMirror 6) after the Firefox path fix. **Compile celebrations not yet tried on a live server.** Calmer Enter on Overleaf (4 s cooldown, short lines → small, big again after a quiet minute) and compile-success celebrations for user-started compiles were added after the user's feedback; `\end{…}` was dropped (Overleaf auto-inserts it). Details in `docs/overleaf.md`.

The notes below are the original plan:

- **Reuse:** everything except the adapter. Engine, effects, celebrations, streak and settings carry over unchanged.
- **New `src/adapters/overleaf.js`** (~100–150 lines).
  - Overleaf's editor is CodeMirror 6: a normal `contenteditable` (`.cm-content`) in the top document, with no hidden iframe.
  - The caret is drawn as a DOM element (expected `.cm-cursor-primary`).
  - Collaborators' cursors should be separate decorations.
  - All of this is from memory: **verify with a spike first**, as for Docs.
- **Refactor when adding it, not before:** move the "caret dropped a line" logic from `gdocs.js` into a shared `src/adapters/line-detector.js`. Each adapter then only supplies key capture, `readCaret()` and the scroll container.
- **Manifest / `content.js`:** add a content-script match for `https://www.overleaf.com/project/*`; `content.js` picks the adapter by host.
- **Custom domains** (self-hosted Overleaf / ShareLaTeX, e.g. `https://sharelatex.tum.de/`):
  - A "Sites" section in the settings page where the user adds a domain.
  - On add: `permissions.request({ origins: [...] })` (declared under `optional_host_permissions`), then `scripting.registerContentScripts(...)` with `persistAcrossSessions: true`, so the scripts are injected on that domain.
  - Each saved site entry records **which editor/adapter** it uses (e.g. `{ origin, adapter: "overleaf" }`), because `content.js` can't infer the adapter from an unknown host.
  - Removing a domain unregisters the scripts and calls `permissions.remove`.
  - Self-hosted instances may run an **older Overleaf version** (possibly not CodeMirror 6). The spike must also be run on `sharelatex.tum.de` itself, behind the user's login.
  - Needs the `scripting` permission. Verify in both Firefox and Chrome.
- **LaTeX-specific celebrations to decide:**
  - Enter alone may celebrate too often, since LaTeX has many short lines and Overleaf wraps long lines by default.
  - Candidates: closing an `\end{…}`, finishing a `\section{…}`, and especially a **successful compile**.
  - The adapter can only see keys and the DOM, so these must come from the rendered editor or the compile UI state, never by storing text.

### Monaco: vscode.dev / github.dev (optional)
Those run VS Code's editor (Monaco) in the browser. Keys go to a hidden `textarea.inputarea`; the caret is `.monaco-editor .cursor`. A Monaco adapter costs about the same as Overleaf and also covers other Monaco-based sites.

### Safari (decided against for now, 2026-12-15)
Firefox and Chrome (which also covers Edge, Brave and other Chromium browsers) are enough. A Safari version that stays installed for other people needs the Apple Developer Program (US$99/year); the free route is a temporary extension that Safari removes after 24 hours or on quit. Details, and the small code changes it would need: [safari-distribution.md](../research/safari-distribution.md).
**Changed 2026-12-19:** planned after all, free routes first (a userscript, then self-build instructions), with paying for Developer ID as a later decision. Plan: [safari-distribution.md](safari-distribution.md).

### GitHub releases and automated store uploads (2026-12-21)
**Now:** `.github/workflows/release.yml`, started by hand (Actions → Release → Run workflow). It reads the version from `manifest.json`, stops if that release exists, runs the tests and lint, builds `sparkles.user.js`, the Chrome zip and the (unsigned) Firefox zip, and creates a **draft** release `v<version>` with notes from `docs/amo-listing.md`. The user checks the draft and publishes it. Uses only the built-in `GITHUB_TOKEN`. Clones with `git clone`, because `actions/checkout` can't fetch this repository's SHA-256 commits.
  - 2026-12-21: first run; GitHub release **v0.1.2** published with all three files. The README's Safari link resolves to it, and the released `sparkles.user.js` is identical to a local build. The userscript's install link and `@updateURL` point at `releases/latest/download/sparkles.user.js`, so every release must carry it.

**Later, optional: send each version to the stores from the same workflow.** Check the current docs before building either; the details below are from memory, not re-read.
- **Mozilla Add-ons:** `web-ext sign --channel listed --api-key … --api-secret …` uploads a version for review on the existing listing (the add-on ID in the manifest ties it to it). Needs API credentials from AMO's developer hub, stored as GitHub secrets (`AMO_JWT_ISSUER`, `AMO_JWT_SECRET`). Points to settle:
  - release notes and reviewer notes: web-ext can send metadata with the upload (`--amo-metadata` JSON); otherwise add them on AMO by hand
  - source code: not needed while the code stays unminified (the userscript and Chrome builds are not uploaded to AMO)
  - the signed `.xpi` only exists after approval, so it can't go into the same release run; link to AMO instead
- **Chrome Web Store:** has an API to upload a new zip and submit it for review. Authentication is a Google Cloud OAuth client plus a refresh token, or a service account added to the developer account in newer versions of the API. Secrets for the client ID/secret/refresh token (or the service-account key) and the extension's item ID. Only one version can be in review at a time, so the step should fail clearly if one is pending. Community actions exist that wrap it; prefer calling the API directly or a well-maintained one.
- Both store steps should run only after the draft release is checked, e.g. a second, separate workflow or a checkbox input on the release workflow, so a mistake isn't sent to two stores at once.

### Desktop VS Code (separate project, later)
- Browser extensions don't run in desktop VS Code, and its API doesn't let an extension draw over the editor.
- The only overlay route is text decorations at a document position, refreshed on a timer with animated images as backgrounds. "Power Mode" works this way; it's possible but hacky.
- **Reuse:** concepts and config (variants, weights, streak), the random helpers, and possibly the engine as an offline renderer of animated sprites for the decorations to pick from.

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
5. **Polish:** reduced motion, options page, performance check on a long document.
6. **Packaging** (below).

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

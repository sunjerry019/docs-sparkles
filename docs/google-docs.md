# How the Google Docs adapter works

All Google Docs-specific code is in [`src/adapters/gdocs.js`](../src/adapters/gdocs.js). If Google changes Docs and the extension stops reacting, this is the only file that should need fixing. The line detection described below is shared with Overleaf and lives in [`src/adapters/line-detector.js`](../src/adapters/line-detector.js); see also [overleaf.md](overleaf.md).

## Why it isn't straightforward

Google Docs draws the document onto `<canvas>`. Two consequences:

1. The DOM holds no normal text field. **Keystrokes** go to a hidden, same-origin iframe, `.docs-texteventtarget-iframe` (its `src` is `javascript:undefined`). Key events inside it **do not bubble** to the main page, so a `keydown` listener on the top `document` never fires.
2. The **cursor** is still a real DOM element in the top document: `.kix-cursor-caret`. Its `getBoundingClientRect()` gives the cursor's on-screen position.

Both were confirmed in Firefox Developer Edition on 2026-12-14. Chrome has not been tested.

## Key capture

- The content script runs only in the top frame. It finds the iframe with a `MutationObserver`; once attached, the observer is disconnected.
- It adds a capturing `keydown` listener to `iframe.contentDocument`, and re-adds it if the iframe's document reloads.
- A 5-second interval checks whether the iframe element was replaced and, if so, attaches again.
- `classify(e)` (in `line-detector.js`) maps a key to `"char"`, `"enter"`, `"delete"`, or `null` (ignored):
  - Ignored: IME composition, dead keys, Cmd/Meta shortcuts, Ctrl shortcuts, arrows, Tab and other named keys.
  - **Option/Alt is not treated as a shortcut**, because it types real characters on macOS (e.g. `@`, brackets, umlauts). Ctrl+Alt (AltGr on Windows) also types characters.
  - `[...e.key].length === 1` counts emoji (two UTF-16 units) as one character.

The listener never calls `preventDefault`, so Docs behaves exactly as without the extension.

## Caret reading

- `readCaret()` returns `{ x, y, h }` in viewport pixels. The element is cached and looked up again only if it was removed or has zero height. If nothing is found, the last known position is used.
- `pickOwnCaret()`: with collaborators in the doc there are several carets. Collaborator carets carry a visible name flag (`.kix-cursor-name` with text); ours doesn't. Tested with a second window: sparkles followed only our own cursor.
- The overlay canvas is in the top document too, so caret coordinates can be used directly.

## Line detection

For each relevant key, the `onKeydown` built by `SPK.createLineDetector()` in `line-detector.js`:

1. Reads the caret **before** Docs handles the key. Our listener is a capturing one, so it runs first. It also records the scroll position.
2. Waits two animation frames for Docs to move the caret, then reads it **after**.
3. Computes, in document space (corrected for scrolling):
   - `dy` = how far the caret moved down
   - `dx` = how far it moved sideways
   - `h` = caret height (≈ line height)

Decisions:

| Key | Celebrates when | Why the extra conditions |
|---|---|---|
| Enter | `dy > minDropRatio·h` **and** `|dx| > emptyLineXTolerancePx` **and** not key-repeat **and** cooldown passed **and** the adapter allows it (Overleaf: no autocomplete list open). Big celebration; on Overleaf, short lines get the small one (see [overleaf.md](overleaf.md#calmer-enter-celebrations)). | `dy` rules out Enter in menus or on an empty bullet (which leaves the list: the cursor moves left, not down). `dx` rules out empty lines. Repeat rules out holding Enter. |
| Character | `dy > minDropRatio·h` **and** `dx < −wrapMinLeftJumpRatio·h` **and** cooldown passed | A soft wrap moves the cursor down *and* back to the left margin. |

The celebration plays at the **before** position, i.e. where the finished line ended.

**Scroll correction:** Docs scrolls an inner container (`.kix-appview-editor`), not the window. A capturing `scroll` listener (`SPK.trackScroll` in `line-detector.js`) remembers whichever element scrolled last, and its `scrollTop` is added to the caret's `y`. That way, scrolling between keystrokes, or Docs auto-scrolling at the bottom of the window, isn't mistaken for a line change.

### Reading the debug log

With debug logging on (Settings → Advanced, or `config.debug = true`), every Enter and every possible wrap prints a line like:

```
[sparkles] enter { dx: -129, dy: 22, h: 19, movedDown: true, emptyLine: false, repeat: false, enterAllowed: true, celebrate: true }
[sparkles] wrap? { dx: -538, dy: 23, h: 19, jumpedLeft: true, celebrate: true }
```

| Pattern seen | Meaning |
|---|---|
| `enter … dx: 0, dy: ~22` | Enter on an empty line, so no celebration (correct). |
| `enter … dx: -48, dy: 0` | Enter on an empty bullet, which leaves the list (correct). |
| `wrap? … celebrate: false` with `jumpedLeft: true` | Blocked by `wrapCooldownMs`. |
| Every `enter` shows `dy ≈ 0` | The "before" sample is too late. Docs changed its timing; see below. |

## When it breaks

Open a Doc, open the console (Cmd+Opt+K in Firefox), filter `[sparkles`.

| Symptom | Likely cause | Fix |
|---|---|---|
| No `attached to text-event iframe` line | The iframe selector changed | In devtools, find the hidden iframe that receives keys (it's tiny or off-screen and contains a focused contenteditable `div`). Update `IFRAME_SELECTOR`. |
| `attached…` appears but nothing happens on typing | Key events go somewhere else now | Listen on the iframe's `contentWindow`, or inspect where `keydown` fires. |
| Effects appear in the wrong place, or not at all | The caret selector changed | Find the blinking cursor element in the inspector. Update `CARET_SELECTOR` (and `.kix-cursor` / `.kix-cursor-name` in `pickOwnCaret`). |
| Sparkles follow a collaborator's cursor | The own-cursor heuristic broke | Compare our caret's and a collaborator's DOM in a second window and update `pickOwnCaret()`. |
| Enter never celebrates, `dy ≈ 0` | Docs moves the caret during keydown | Use the caret saved from the previous keystroke as "before" instead of sampling at keydown. |
| Wrong celebrations after scrolling | Scroll container changed | Find the scrolling ancestor of the caret and pass it to `SPK.trackScroll()` in `gdocs.js`. |
| Nothing at all, no `[sparkles` lines | URL pattern or permission | Check `matches` in `manifest.json`. In Firefox, make sure the add-on is allowed on docs.google.com (puzzle-piece menu). |

# Development

No build step, and the extension itself has no dependencies. `npm install` only installs dev tools: web-ext, Playwright, and CodeMirror + esbuild for the e2e test.

## Load it in Firefox (Developer Edition)

1. `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → pick `manifest.json`.
2. Open a Google Doc or an Overleaf project. If nothing happens, allow the add-on on that site via the puzzle-piece menu.

Temporary add-ons disappear when Firefox restarts.

### Reload after a change

Click **Reload** for Sparkles in `about:debugging`, **then refresh the Docs or Overleaf tab**. Without the refresh, the old overlay canvas can stay on the page. Reloading also re-registers the content scripts for custom Overleaf servers.

### Install permanently (Developer Edition)

1. In `about:config`, set `xpinstall.signatures.required` to `false`.
2. Package it: `npm run build` (after `npm install`). This writes a zip to `web-ext-artifacts/`, which is gitignored, leaving out the dev-only folders.
3. Go to `about:addons` → gear icon → **Install Add-on From File…** → pick the zip. You may need to rename it to `.xpi`.

### Live reload alternative

`npx web-ext run --firefox=firefoxdeveloperedition` reloads on every save. It starts a fresh profile, so you have to sign in to Google or Overleaf there.

## Playground: preview effects without Google Docs

Open `playground/index.html` directly in any browser (double-click it, or `open playground/index.html`). It loads the real `src/config.js` and engine files, so after editing them just **refresh the page**. No extension reload is needed.

- **Celebrations:** one button per variant (Enter-size or wrap-size), **Random pick** (the real weighted pick), and **Auto-play all**, which cycles through every variant with its name shown.
- **Typing:** type in the practice page like a Doc (same Enter/wrap rules as the Docs adapter; the Overleaf tiers aren't simulated), or use **Simulate typing** at 30–110 wpm to judge density and the streak.
- **Streak heat:** the live meter; drag the slider, and tick **Hold** to pin it (e.g. 100% to see full-streak sparkles).
- **Look:** palette, rise above / fall below, reduced motion, Backspace crumbs.
- **Log:** the same `[sparkles]` messages as the console.

Changes made in the panel are not saved; they last until refresh. To keep them, edit `src/config.js`. The playground is dev-only and is excluded from the packaged add-on.

## User settings

The settings page (`options/`) and the toolbar popup (`popup/`) let users change a small set of choices. How it fits together:

```
options/options.html, popup/popup.html
   └─ options/settings-ui.js   binds every control with data-setting="<key>"
         └─ SPK.settings.save()  →  browser.storage.sync, key "settings"
                                       │  storage.onChanged (every open tab)
src/content.js  ← SPK.settings.load() / onChange()
   └─ SPK.settings.apply(s)    copies the choices onto SPK.config, in place
```

- `src/settings.js` holds `DEFAULTS` (the user-facing choices), `normalize()` (validates anything read from storage), and `apply()` (maps choices onto config keys).
- **Only choices that differ from `DEFAULTS` are stored.** If you retune a default later, it reaches every user who never touched that setting.
- `content.js` waits for the first `load()` before drawing anything, so "off" really means off. The overlay canvas is created on first use.
- Changes apply live in open Docs and Overleaf tabs via `storage.onChanged`. Switching off clears any particles on screen.
- Without an extension storage API (playground, `tests/smoke.js`) settings stay at the defaults and nothing is saved.
- The settings page's **Preview** uses the real engine with the current settings.

**Add a setting:**

1. Add the key and default to `DEFAULTS` in `src/settings.js`, and any validation to `normalize()`.
2. Map it onto config in `apply()`, adding the config key to `src/config.js` if needed.
3. Add a control with `data-setting="<key>"` to `options/options.html` (and `popup/popup.html` if it belongs there). Checkboxes, radios, ranges and selects are handled automatically.
4. Run `npm test` and `npm run test:e2e`.

## Chrome

`chrome://extensions` → Developer mode → **Load unpacked** → this folder. Chrome ignores `browser_specific_settings` with a harmless warning. The extension APIs are reached via `globalThis.browser ?? globalThis.chrome`.

`npm run test:e2e` exercises the unpacked extension in headless Chromium against a **fake** Docs page and a real CodeMirror 6 editor. Real Google Docs, Overleaf and a self-hosted Overleaf server were checked by hand in Chrome Canary on 2026-12-18.

**Chrome Web Store package:** `npm run build:chrome` ([scripts/build-chrome.js](../scripts/build-chrome.js)) copies the runtime files to `web-ext-artifacts/chrome/` with a Chrome-only manifest (no `browser_specific_settings`, and `background` reduced to `service_worker`), then zips it as `web-ext-artifacts/sparkles-chrome-<version>.zip`. Load `web-ext-artifacts/chrome/` with **Load unpacked** to check the exact upload, or run the end-to-end tests against it with `SPARKLES_EXT_DIR=web-ext-artifacts/chrome npm run test:e2e`. If you add a new top-level folder the extension needs at runtime, add it to `INCLUDE` in [scripts/stage.js](../scripts/stage.js), which all the build scripts share. The store texts are in [chrome-web-store.md](chrome-web-store.md).

`manifest.json` lists both `background.scripts` (used by Firefox) and `background.service_worker` (used by Chrome). Each browser ignores the other's key; `background.js` loads `sites.js` with `importScripts` when it runs as a service worker.

## Safari

Not released yet; the plan is in [.agent/plans/safari-distribution.md](../.agent/plans/safari-distribution.md). Two builds exist for testing:

- **Temporary extension:** `npm run build:safari` ([scripts/build-safari.js](../scripts/build-safari.js)) copies the runtime files, with the manifest unchanged, to `web-ext-artifacts/safari/`. In Safari: Settings → Advanced → "Show features for web developers", then Settings → Developer → **Add Temporary Extension…** and choose that folder. Safari removes it after 24 hours or when it quits, so this is for testing only. Safari runs `background.scripts` and doesn't grant `host_permissions` by itself: allow Google Docs and Overleaf from the toolbar button.
- **Userscript:** `npm run build:userscript` ([scripts/build-userscript.js](../scripts/build-userscript.js)) writes `web-ext-artifacts/sparkles.user.js`, for the free [Userscripts](https://github.com/quoid/userscripts) Safari extension or any other userscript manager. It is the content scripts in manifest order, in one file, using `@inject-into content`. It has no settings page or popup and always uses the default settings. The build:
  - fails if the two `content_scripts` entries in the manifest differ in more than their adapter file, so the userscript can't drift from the extension
  - wraps everything in a function with its own `globalThis` object, so the userscript manager's extension API is never used as Sparkles' storage; it fails if the code starts using anything else through `globalThis` or the extension API by its bare name
  - adds `@match` lines for Google Docs and overleaf.com; a custom Overleaf server is one more `@match` line, added by hand
  - sets `@updateURL`/`@downloadURL` to `releases/latest/download/sparkles.user.js` on GitHub, so attach `sparkles.user.js` to every GitHub release (the README links there too)

  `npm run build:userscript -- --debug` writes `sparkles.debug.user.js` instead. It hands Sparkles a stub storage with `debug: true`, so it logs its decisions (never the typed text), and first logs whether `browser`, `chrome` and `GM` are visible in the userscript manager's scope.

## Releasing on GitHub

[.github/workflows/release.yml](../.github/workflows/release.yml) makes a **draft** release; it publishes nothing and sends nothing to a store.

1. Bump `version` in `manifest.json`, and make sure [amo-listing.md](amo-listing.md) has a `## Release notes (version X.Y.Z…` section with the notes in a code block. [scripts/release-notes.js](../scripts/release-notes.js) turns it into the release text, with install links; run `node scripts/release-notes.js` to preview it.
2. Push, then on GitHub: **Actions → Release → Run workflow**.
3. It stops if release `vX.Y.Z` already exists (drafts included), runs all tests and the linter, and attaches `sparkles.user.js`, `sparkles-chrome-X.Y.Z.zip` and `sparkles-firefox-X.Y.Z-unsigned.zip`.
4. Check the draft under **Releases**, edit the text if needed (e.g. once the Chrome Web Store listing exists), and click **Publish**. Publishing creates the tag.

Every release must carry `sparkles.user.js`: the README and the userscript's `@updateURL` point at `releases/latest/download/sparkles.user.js`. Uploading to Mozilla Add-ons and the Chrome Web Store stays manual for now.

## Tests and lint

```
npm install                 # once: web-ext, Playwright, CodeMirror + esbuild (dev tooling only)
npm test                    # tests/smoke.js: engine + effects + settings, in Node
npm run test:e2e            # tests/e2e.js: the real extension in headless Chromium
npm run test:userscript     # tests/userscript.js: the userscript in WebKit and Chromium
npm run lint                # Mozilla's add-on linter
```

`test:e2e` needs a Chromium: run `npx playwright install chromium` once (it then uses Playwright's full Chromium, since the default headless shell can't load extensions), or point `SPARKLES_CHROME` at any Chrome or Chromium binary. It checks:

- the settings page and popup render and save
- only overrides are stored, and settings survive a reload and a reset
- on a fake Docs page served by request routing (no Google login needed), the content scripts attach, typing creates the overlay, and Enter celebrates
- the background worker runs; a custom Overleaf server gets a registered content script, and removing it unregisters it (the browser's permission prompt itself can't be clicked from a test)
- adding or removing a site copes with errors the way Safari words them: with faked errors, it carries on when the script was removed or added anyway, and reports the error when it wasn't
- on a real CodeMirror 6 editor (bundled from `node_modules` with esbuild and served at an overleaf.com project URL):
  - the caret comes from the drawn cursor
  - Enter after text celebrates; Enter on an empty line doesn't; a soft wrap celebrates (small)
  - an Enter that accepts a multi-line autocomplete snippet doesn't celebrate
  - Overleaf tiers: a short line gets the small celebration, a longer one the big one, and an Enter inside the 4 s cooldown none
  - compiles, on an imitation of Overleaf's compile toolbar: the compile on opening isn't the user's; Ctrl/Cmd+S and the Recompile button celebrate on success; a compile with errors doesn't
  - keys in a search box are ignored
- a content script registered from the settings page (as "Add server" does) actually runs
- switching off in the popup stops a Docs tab live

It takes about a minute, mostly waiting out cooldowns.

`test:userscript` builds the userscript and injects it into the same fake Docs and Overleaf pages ([tests/fixtures.js](../tests/fixtures.js)) in Playwright's WebKit, Safari's engine, and in Chromium. It needs `npx playwright install webkit` once, and Chromium as for `test:e2e` (`npx playwright install chromium` or `SPARKLES_CHROME`). It checks that typing and Enter work on both sites, a compile celebrates, and a fake userscript-manager API is left alone. It runs the script in the page, not in a userscript manager's content scope, and is not a Safari test.

Lint should show 0 errors and **1 expected warning**: `BACKGROUND_SERVICE_WORKER_IGNORED`, because Firefox ignores the Chrome-only `background.service_worker` key. Mozilla's linter requires `data_collection_permissions` (set to `"none"`), which needs Firefox 140 on desktop and 142 on Android. That's why `strict_min_version` is `140.0` and `gecko_android.strict_min_version` is `142.0`.

The add-on ID in `browser_specific_settings.gecko.id` ties updates to the Mozilla Add-ons listing. **Never change it.**

**Icons:** `icons/sparkles.svg` is the source. The PNGs (16 and 32 for the toolbar, 48, 96 and 128 for the add-on) are rendered from it; if you change the SVG, re-render them with `node docs/asset-generators/icons.js` (see [asset-generators/](asset-generators/README.md)). The S is the Baloo 2 ExtraBold glyph converted to a path, so the SVG doesn't need the font; the colours are pink `#f2668f` and yellow `#ffc93c`.

## Debugging

- Turn on **Settings → Advanced → Debug logging** (or `config.debug = true`). It logs attach status, every line-done decision, the celebration variant played, palette changes and streak steps, and on Overleaf an `inventory` line and every compile; see [google-docs.md](google-docs.md#reading-the-debug-log) and [overleaf.md](overleaf.md#reading-the-debug-log).
- To save logs: right-click in the console → **Save all messages to file**. Put them in `logs/` (gitignored, because exports contain part of the document or project URL).
- The overlay is a `<canvas data-sparkles="overlay">` at the end of `<html>`. It has `pointer-events: none`, so it never steals clicks or focus.

## Extending

### Add a particle shape

In [`src/engine/particles.js`](../src/engine/particles.js), add a `case "yourshape":` to `draw()`. The context is already translated to the particle's position, with `globalAlpha` and `fillStyle` set. Call `ctx.rotate(p.rot)` if it should spin, and draw around `(0, 0)` scaled by `p.size`. Then add `"yourshape"` to `config.sparkle.shapes`, or use it in an effect.

### Particle fields

`engine.spawn({...})` takes any of these (defaults in `DEFAULTS` in `particles.js`):

| Field | Meaning |
|---|---|
| `type` | `dot`, `star4`, `diamond`, `glyph`, `confetti`, `ring`, `flash`, `text`, `edgeGlow` (full-window, ignores `x`/`y`) |
| `x`, `y`, `vx`, `vy` | Position (viewport px) and velocity (px/s) |
| `gravity` | Vertical acceleration (px/s²). Negative floats up. |
| `drag` | Velocity multiplier per 1/60 s (`1` = none) |
| `life`, `delay` | Lifetime, and wait before appearing (ms) |
| `size`, `rot`, `vrot` | Size, rotation (rad), spin (rad/s) |
| `color` | Any CSS colour |
| `twinkle`, `phase` | Twinkle speed (0 = off) and its phase (also used as the sway/flip phase, and as the start hue for `edgeGlow`) |
| `glow` | `star4`: opacity of the soft halo (default 0.22) |
| `flip`, `sway`, `swaySpeed` | `confetti`: turn-over speed; side-to-side drift amplitude (px/s) and speed |
| `r0`, `r1`, `lineWidth` | `ring`/`flash`: start and end radius, stroke width |
| `text`, `font` | `text`: the string and CSS font-family |
| `tag` | Group name, counted with `engine.countTag(tag)` (used for `sparkle.maxAlive`) |

Particles fade out over their life (`ring`, `flash` and `text` have their own easing). The animation loop stops by itself when no particles are alive.

### Add a celebration variant

In [`src/engine/effects.js`](../src/engine/effects.js), add a function to the `VARIANTS` object:

```js
sparkleRain(x, y, size, P, boost) {
  // `this` is the Effects instance. P = config.celebrate.big|small, boost >= 1 from the streak.
  this.ring(x, y, rand(P.ringMin, P.ringMax));
  this.burst(x, y, this.count(10, 20, boost), { gravityMin: -50, gravityMax: 0 });
  this.maybeWord(x, y, size, P);
},
```

Then give it a weight in `config.celebrate.variants.big` and/or `.small`. Preview it with `debugForceVariant: "sparkleRain"`.

Building blocks on `Effects`:

- `flash(x, y, r)`
- `ring(x, y, r, { lineWidth, life, delay, color })`
- `burst(x, y, n, { speedMin, speedMax, gravityMin, gravityMax, drag, lifeMin, lifeMax, delay, sizeMul, shapes, color: (i, n) => css })`
- `confettiPop(x, y, n, power, colorFn)`
- `word(x, y, px, text?, color?)` and `maybeWord(x, y, size, P)`
- `count(min, max, boost)`: respects reduced motion
- `color()`: from the active palette
- `rainbow(i, n, offset)`: module-level helper

Use `delay` to stage things over time; `fireworks` is an example.

### Smoke test

`npm test` (= `node tests/smoke.js`, no install needed) loads config, settings, engine and effects into Node with a fake canvas, normally and with reduced motion. It checks:

- the typing streak at 30, 50 and 90 wpm, and that held keys don't build it
- the typing-sparkle cap
- every celebration variant at both sizes, with no NaN or invalid values reaching the canvas
- that the animation loop stops once particles die
- that no variant repeats back-to-back
- that settings take effect: intensity, words, jackpot and streak off, palette lock, and validation of bad stored values

It catches runtime errors, not visual quality: judge that in the playground or a real Doc.

### Support another site

Write `src/adapters/<site>.js` that sets `SPK.adapters.<site> = (handlers) => { … }`. Use `overleaf.js` as the template; it supplies only three things to the shared line detector:

- `readCaret()`: returns `{ x, y, h }` in viewport px, or `null`
- `scrollTop`: from `SPK.trackScroll(() => <the editor's scroll container>)`
- key capture: a capturing `keydown` listener that passes the editor's key events to the function returned by `SPK.createLineDetector({ readCaret, scrollTop, handlers, isEnterAllowed? })`

Then:

1. Add a `content_scripts` entry in `manifest.json` for the site's URL: the shared files, then your adapter, then `src/content.js`. The URL also goes in `host_permissions`.
2. In `content.js`, pick your adapter for that host.
3. The engine and effects need no changes.

If the site can be self-hosted like Overleaf, `src/sites.js` registers the same file list on the user's own servers. Keep its `JS` list identical to the manifest's Overleaf entry; `npm test` checks that.

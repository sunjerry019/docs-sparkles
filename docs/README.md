# Sparkles: developer docs

A Firefox extension for Google Docs and Overleaf, including self-hosted Overleaf servers (Chrome-compatible, but not yet tried on the real sites in Chrome). Typing makes sparkles rise from the cursor; finishing a line plays a silent "bing, yay!" celebration. There is no build step: the files in `src/` are loaded as-is.

| Doc | Read it when you want to… |
|---|---|
| [tuning.md](tuning.md) | change how things look or feel (counts, speeds, colours, words, when a line counts as done) |
| [google-docs.md](google-docs.md) | understand or fix how keystrokes and the cursor are read from Google Docs, and how a finished line is detected |
| [overleaf.md](overleaf.md) | understand or fix the Overleaf adapter, and how users add their own Overleaf server |
| [development.md](development.md) | preview effects in the playground; load, debug, lint or install the extension; add a new shape, effect or site |
| [amo-listing.md](amo-listing.md) | the Mozilla Add-ons listing text, reviewer notes and upload checklist |
| [asset-generators/](asset-generators/README.md) | remake the icons, store screenshots or Chrome promo tile |
| [chrome-web-store.md](chrome-web-store.md) | the Chrome Web Store listing text, permission justifications, promo tile and upload checklist |

The original plan, with the decisions behind it, is in [`.agent/plans/sparkles-extension.md`](../.agent/plans/sparkles-extension.md).

## How it fits together

```
Google Docs or Overleaf page (top frame)
│
│  keydown (capture)
│    Docs:     on the hidden iframe .docs-texteventtarget-iframe
│    Overleaf: on document, only when the target is inside .cm-content
│        ▼
│  adapters/gdocs.js | adapters/overleaf.js   key capture, readCaret(), scroll container
│        ▼
│  adapters/line-detector.js   classify key → caret before/after → "line done?"
│        │ onType(kind, caret)         onLineDone(how, caretBefore)
│        ▼
│  content.js          waits for settings, picks the adapter, routes events to effects
│                      (Overleaf also reports successful compiles: onCompiled)
│        ▼
│  engine/effects.js   decides WHAT to spawn (sparkle, crumble, celebrate)
│        ▼
│  engine/particles.js pooled particles + one full-window <canvas> overlay
│
└─ caret element (.kix-cursor-caret / .cm-cursor-primary)  ← where effects appear
```

Self-hosted Overleaf servers aren't in the manifest. The user adds them on the settings page, and `background.js` registers the same content scripts there (see [overleaf.md](overleaf.md#your-own-overleaf-server)).

The extension never reads or stores the text you type. It only sees which *kind* of key was pressed (character, Enter, Backspace/Delete) and where the cursor is.

## Files

All files share one global object, `globalThis.SPK`. They are loaded in the order listed in `manifest.json` → `content_scripts[].js` (one entry per site, each with exactly one adapter), and each later file relies on the earlier ones. Content scripts can't use `import`, so **order matters**.

| File | Responsibility | Exposes |
|---|---|---|
| `src/config.js` | Every tunable value (the defaults), plus `SPK.log` (prints only when `debug` is on) | `SPK.config`, `SPK.log` |
| `src/settings.js` | User settings: load, save (overrides only), validate, and apply onto `SPK.config` | `SPK.settings` |
| `src/engine/random.js` | Random helpers | `SPK.random` = `rand`, `randInt`, `pick`, `chance`, `jitter`, `weightedPick`, `pickFresh` |
| `src/engine/particles.js` | Overlay canvas, particle pool, physics, drawing of each particle `type` | `SPK.Engine` |
| `src/engine/effects.js` | Effect recipes: `sparkle`, `crumble`, celebration `VARIANTS`; typing streak; palette rotation | `SPK.Effects`, `SPK.celebrationVariants` |
| `src/adapters/line-detector.js` | Shared by all sites: key classification, caret before/after, Enter and wrap rules, scroll tracking | `SPK.createLineDetector`, `SPK.trackScroll`, `SPK.classifyKey` |
| `src/adapters/gdocs.js` | Google Docs: key capture via the hidden iframe, own-caret reading | `SPK.adapters.gdocs(handlers)` |
| `src/adapters/overleaf.js` | Overleaf (CodeMirror 6): key capture on `.cm-content`, caret reading, autocomplete guard, compile watching | `SPK.adapters.overleaf(handlers)` |
| `src/content.js` | Waits for settings, picks the adapter by host, wires adapter → effects. Top frame only, runs once | — |
| `src/sites.js` | The user's own Overleaf servers: parse an address, list granted sites, register their content scripts | `SPK.sites` |
| `src/background.js` | Keeps those registrations in step with granted permissions (install, update, start, grant changes) | — |
| `options/` | Settings page (`options.html`), shared form binding (`settings-ui.js`), the Overleaf server section (`sites-ui.js`) and styles | `SPK.bindSettings` |
| `popup/` | Toolbar popup: on/off and amount | — |
| `playground/` | Dev-only preview page; not packaged | — |
| `tests/` | `smoke.js` (Node) and `e2e.js` (headless Chromium) | — |

## Where do I change…?

| I want to… | Go to |
|---|---|
| More or fewer sparkles, speed, size, lifetime, direction | `config.sparkle` → [tuning.md](tuning.md#typing-sparkles) |
| Colours | `config.palettes`, `config.hueJitter` |
| The popup words or their fonts | `config.words`, `config.fonts` |
| Which celebrations play, and how often | `config.celebrate.variants`, `jackpotChance` → [tuning.md](tuning.md#celebrations) |
| How big celebrations are | `config.celebrate.big` / `.small` |
| Preview celebrations, typing, streak | open `playground/index.html` → [development.md](development.md#playground-preview-effects-without-google-docs) |
| The typing streak (heat) | `config.streak` → [tuning.md](tuning.md#typing-streak) |
| How often colours change | `config.palette`, `celebrate.paletteChangeChance` |
| When a line counts as "done" | `config.lineDone`, logic in `adapters/line-detector.js` |
| How often Overleaf celebrates (cooldown, short lines, quiet minute) | `config.sites.overleaf` → [tuning.md](tuning.md#per-site-changes-overleaf) |
| Compile celebrations | `config.sites.overleaf.compile`; detection in `adapters/overleaf.js` → [overleaf.md](overleaf.md#compile-celebrations) |
| Turn off the Backspace effect | `config.deleteSparkles = false` |
| Console logging | Settings → Advanced → Debug logging; default `config.debug` |
| Add a user-facing setting | `src/settings.js` + `options/options.html`; see [development.md](development.md#user-settings) |
| A new particle shape | `engine/particles.js` → `draw()`; see [development.md](development.md#add-a-particle-shape) |
| A new celebration variant | `engine/effects.js` → `VARIANTS`; see [development.md](development.md#add-a-celebration-variant) |
| Fix it after Google changes Docs | [google-docs.md](google-docs.md#when-it-breaks) |
| Fix it after Overleaf changes its editor | [overleaf.md](overleaf.md#when-it-breaks) |
| Custom Overleaf servers | `src/sites.js`, `src/background.js`, `options/sites-ui.js` → [overleaf.md](overleaf.md#your-own-overleaf-server) |
| Support another website | a new adapter; see [development.md](development.md#support-another-site) |

# Sparkles: developer docs

A Firefox extension for Google Docs (Chrome-compatible, but not yet tried on real Google Docs in Chrome). Typing makes sparkles rise from the cursor; finishing a line plays a silent "bing, yay!" celebration. There is no build step: the files in `src/` are loaded as-is.

| Doc | Read it when you want to… |
|---|---|
| [tuning.md](tuning.md) | change how things look or feel (counts, speeds, colours, words, when a line counts as done) |
| [google-docs.md](google-docs.md) | understand or fix how keystrokes and the cursor are read from Google Docs |
| [development.md](development.md) | preview effects in the playground; load, debug, lint or install the extension; add a new shape, effect or site |

The original plan, with the decisions behind it, is in [`.agent/plans/sparkles-extension.md`](../.agent/plans/sparkles-extension.md).

## How it fits together

```
Google Docs page (top frame)
│
├─ hidden iframe .docs-texteventtarget-iframe   ← your keystrokes land here
│        │ keydown (capture)
│        ▼
│  adapters/gdocs.js   classify key → read caret before/after → decide "line done?"
│        │ onType(kind, caret)         onLineDone(how, caretBefore)
│        ▼
│  content.js          waits for settings, routes events to effects
│        ▼
│  engine/effects.js   decides WHAT to spawn (sparkle, crumble, celebrate)
│        ▼
│  engine/particles.js pooled particles + one full-window <canvas> overlay
│
└─ .kix-cursor-caret   ← DOM element whose position = where effects appear
```

The extension never reads or stores the text you type. It only sees which *kind* of key was pressed (character, Enter, Backspace/Delete) and where the cursor is.

## Files

All files share one global object, `globalThis.SPK`. They are loaded in the order listed in `manifest.json` → `content_scripts[0].js`, and each later file relies on the earlier ones. Content scripts can't use `import`, so **order matters**.

| File | Responsibility | Exposes |
|---|---|---|
| `src/config.js` | Every tunable value (the defaults), plus `SPK.log` (prints only when `debug` is on) | `SPK.config`, `SPK.log` |
| `src/settings.js` | User settings: load, save (overrides only), validate, and apply onto `SPK.config` | `SPK.settings` |
| `src/engine/random.js` | Random helpers | `SPK.random` = `rand`, `randInt`, `pick`, `chance`, `jitter`, `weightedPick`, `pickFresh` |
| `src/engine/particles.js` | Overlay canvas, particle pool, physics, drawing of each particle `type` | `SPK.Engine` |
| `src/engine/effects.js` | Effect recipes: `sparkle`, `crumble`, celebration `VARIANTS`; typing streak; palette rotation | `SPK.Effects`, `SPK.celebrationVariants` |
| `src/adapters/gdocs.js` | Everything Google Docs-specific: key capture, caret reading, line detection | `SPK.attachGDocs(handlers)` |
| `src/content.js` | Waits for settings, then wires adapter → effects. Top frame only, runs once | — |
| `options/` | Settings page (`options.html`), shared form binding (`settings-ui.js`) and styles | `SPK.bindSettings` |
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
| When a line counts as "done" | `config.lineDone`, logic in `adapters/gdocs.js` → `onKeydown` |
| Turn off the Backspace effect | `config.deleteSparkles = false` |
| Console logging | Settings → Advanced → Debug logging; default `config.debug` |
| Add a user-facing setting | `src/settings.js` + `options/options.html`; see [development.md](development.md#user-settings) |
| A new particle shape | `engine/particles.js` → `draw()`; see [development.md](development.md#add-a-particle-shape) |
| A new celebration variant | `engine/effects.js` → `VARIANTS`; see [development.md](development.md#add-a-celebration-variant) |
| Fix it after Google changes Docs | [google-docs.md](google-docs.md#when-it-breaks) |
| Support another website | a new adapter; see [development.md](development.md#support-another-site) |

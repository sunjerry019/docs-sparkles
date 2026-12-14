# Development

No build step and no dependencies. `npx` fetches `web-ext` when needed.

## Load it in Firefox (Developer Edition)

1. `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → pick `manifest.json`.
2. Open a Google Doc. If nothing happens, allow the add-on on docs.google.com via the puzzle-piece menu.

Temporary add-ons disappear when Firefox restarts.

### Reload after a change

Click **Reload** for Sparkles in `about:debugging`, **then refresh the Docs tab**. Without the refresh, the old overlay canvas can stay on the page.

### Install permanently (Developer Edition)

1. In `about:config`, set `xpinstall.signatures.required` to `false`.
2. Package it: `npx web-ext build --ignore-files ".agent/**" "docs/**" "logs/**"`. This writes a zip to `web-ext-artifacts/`, which is gitignored.
3. Go to `about:addons` → gear icon → **Install Add-on From File…** → pick the zip. You may need to rename it to `.xpi`.

### Live reload alternative

`npx web-ext run --firefox=firefoxdeveloperedition` reloads on every save. It starts a fresh profile, so you have to sign in to Google there.

## Chrome (untested)

`chrome://extensions` → Developer mode → **Load unpacked** → this folder. Chrome ignores `browser_specific_settings` with a harmless warning. The code uses only DOM APIs, so it should work as-is. If a settings page is added later that uses `browser.storage`, use `globalThis.browser ?? globalThis.chrome`.

## Lint

```
npx web-ext lint --source-dir . --ignore-files ".agent/**" "docs/**" "logs/**"
for f in src/*.js src/*/*.js; do node --check "$f"; done
```

Expect 0 errors and 0 warnings. `strict_min_version` is `142.0` because Mozilla's linter requires `data_collection_permissions` (set to `"none"`), which needs Firefox 142.

## Debugging

- `config.debug = true` logs attach status and every line-done decision; see [google-docs.md](google-docs.md#reading-the-debug-log).
- To save logs: right-click in the console → **Save all messages to file**. Put them in `logs/` (gitignored, because exports contain part of the doc URL).
- The overlay is a `<canvas data-sparkles="overlay">` at the end of `<html>`. It has `pointer-events: none`, so it never steals clicks or focus.

## Extending

### Add a particle shape

In [`src/engine/particles.js`](../src/engine/particles.js), add a `case "yourshape":` to `draw()`. The context is already translated to the particle's position, with `globalAlpha` and `fillStyle` set. Call `ctx.rotate(p.rot)` if it should spin, and draw around `(0, 0)` scaled by `p.size`. Then add `"yourshape"` to `config.sparkle.shapes`, or use it in an effect.

### Particle fields

`engine.spawn({...})` takes any of these (defaults in `DEFAULTS` in `particles.js`):

| Field | Meaning |
|---|---|
| `type` | `dot`, `star4`, `diamond`, `glyph`, `ring`, `flash`, `text` |
| `x`, `y`, `vx`, `vy` | Position (viewport px) and velocity (px/s) |
| `gravity` | Vertical acceleration (px/s²). Negative floats up. |
| `drag` | Velocity multiplier per 1/60 s (`1` = none) |
| `life`, `delay` | Lifetime, and wait before appearing (ms) |
| `size`, `rot`, `vrot` | Size, rotation (rad), spin (rad/s) |
| `color` | Any CSS colour |
| `twinkle`, `phase` | Twinkle speed (0 = off) and its phase |
| `r0`, `r1`, `lineWidth` | `ring`/`flash`: start and end radius, stroke width |
| `text`, `font` | `text`: the string and CSS font-family |
| `tag` | Group name, counted with `engine.countTag(tag)` (used for `sparkle.maxAlive`) |

Particles fade out over their life (`ring`, `flash` and `text` have their own easing). The animation loop stops by itself when no particles are alive.

### Add a celebration variant

`Effects.celebrate(x, y, size)` in [`src/engine/effects.js`](../src/engine/effects.js) is currently one recipe with random variation. To add variants (planned as step 4), split it into functions such as `ringBing`, `starburst` or `confetti`, and pick one per call with `weightedPick` (avoiding the previous one with `pickFresh`). Put weights and sizes in `config.celebrate` so they stay tunable.

### Support another site

Write `src/adapters/<site>.js` exposing `SPK.attach<Site>(handlers)` that calls:

- `handlers.onType(kind, caret)`, where `kind` is `"char"`, `"enter"` or `"delete"`
- `handlers.onLineDone(how, caret)`, where `how` is `"enter"` or `"wrap"`

`caret` is `{ x, y, h }` in viewport px. Then add a `content_scripts` entry in `manifest.json` for the site's URL, and in `content.js` call the right adapter. The engine and effects need no changes.

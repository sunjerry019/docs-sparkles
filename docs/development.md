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
2. Package it: `npx web-ext build --ignore-files ".agent/**" "docs/**" "logs/**" "tests/**" "playground/**"`. This writes a zip to `web-ext-artifacts/`, which is gitignored.
3. Go to `about:addons` → gear icon → **Install Add-on From File…** → pick the zip. You may need to rename it to `.xpi`.

### Live reload alternative

`npx web-ext run --firefox=firefoxdeveloperedition` reloads on every save. It starts a fresh profile, so you have to sign in to Google there.

## Playground: preview effects without Google Docs

Open `playground/index.html` directly in any browser (double-click it, or `open playground/index.html`). It loads the real `src/config.js` and engine files, so after editing them just **refresh the page**. No extension reload is needed.

- **Celebrations:** one button per variant (Enter-size or wrap-size), **Random pick** (the real weighted pick), and **Auto-play all**, which cycles through every variant with its name shown.
- **Typing:** type in the practice page like a Doc (same Enter/wrap rules as the adapter), or use **Simulate typing** at 30–110 wpm to judge density and the streak.
- **Streak heat:** the live meter; drag the slider, and tick **Hold** to pin it (e.g. 100% to see full-streak sparkles).
- **Look:** palette, rise above / fall below, reduced motion, Backspace crumbs.
- **Log:** the same `[sparkles]` messages as the console.

Changes made in the panel are not saved; they last until refresh. To keep them, edit `src/config.js`. The playground is dev-only and is excluded from the packaged add-on.

## Chrome (untested)

`chrome://extensions` → Developer mode → **Load unpacked** → this folder. Chrome ignores `browser_specific_settings` with a harmless warning. The code uses only DOM APIs, so it should work as-is. If a settings page is added later that uses `browser.storage`, use `globalThis.browser ?? globalThis.chrome`.

## Lint

```
npx web-ext lint --source-dir . --ignore-files ".agent/**" "docs/**" "logs/**"
for f in src/*.js src/*/*.js; do node --check "$f"; done
node tests/smoke.js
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

```
node tests/smoke.js
```

This loads the engine and effects into Node with a fake canvas, then:

- types 80 fast characters
- plays every celebration variant at both sizes
- checks for NaN or invalid values reaching the canvas
- checks that the animation loop stops once particles die
- checks that no variant repeats back-to-back

It catches runtime errors, not visual quality: judge that in a real Doc.

### Support another site

Write `src/adapters/<site>.js` exposing `SPK.attach<Site>(handlers)` that calls:

- `handlers.onType(kind, caret)`, where `kind` is `"char"`, `"enter"` or `"delete"`
- `handlers.onLineDone(how, caret)`, where `how` is `"enter"` or `"wrap"`

`caret` is `{ x, y, h }` in viewport px. Then add a `content_scripts` entry in `manifest.json` for the site's URL, and in `content.js` call the right adapter. The engine and effects need no changes.

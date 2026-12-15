# Tuning

Everything here lives in [`src/config.js`](../src/config.js). To see a change, refresh the [playground](development.md#playground-preview-effects-without-google-docs), or reload the extension and refresh the Docs or Overleaf tab (see [development.md](development.md#reload-after-a-change)).

`config.js` holds the **defaults**. A few keys are also user settings (marked ⚙ below): at runtime `src/settings.js` overwrites them with the user's saved choices from the settings page. See [development.md](development.md#user-settings).

Units: distances in CSS px, speeds in px/s, accelerations in px/s², times in ms, angles in radians. A `chance` is a probability from 0 to 1. In arrays, a duplicated entry counts as extra weight.

## General

| Key | Default | Effect |
|---|---|---|
| `enabled` ⚙ | `true` | Master switch. |
| `debug` ⚙ | `false` | Logs attach status and every Enter/wrap decision to the console (`[sparkles]` prefix). Users turn it on under Settings → Advanced. |
| `intensity` ⚙ | `1` | Multiplies every particle count and `sparkle.maxAlive`. `1` is the tuned density; the settings slider goes from 0.25 to 2. |
| `celebrateOn` ⚙ | `{ enter: true, wrap: true, compile: true }` | Which line endings celebrate, and (Overleaf) successful compiles the user started. |
| `showWords` ⚙ | `true` | Popup words. `false` also removes the `wordPop` variant and the jackpot's word. |
| `paletteLock` ⚙ | `null` | A palette name to always use, or `null` to rotate. |
| `maxParticles` | `400` | Hard cap on all particles alive at once. Once reached, new particles are dropped. |
| `reducedMotionScale` | `0.3` | Multiplies particle counts when the OS "reduce motion" setting is on. The celebration flash is also skipped. |
| `deleteSparkles` ⚙ | `true` | Backspace/Delete drops a few grey bits from the bottom of the cursor. |

## Typing sparkles

`config.sparkle`. Each typed character spawns one "puff".

| Key | Default | Effect |
|---|---|---|
| `emitFrom` ⚙ | `"above"` | `"above"`: start above the cursor and float up. `"below"`: start below it and fall. Either way the line you're typing stays clear. |
| `gapPx` | `3` | Distance between the cursor's top (or bottom) and where sparkles start. |
| `counts` | 50% 1–2, 35% 2–3, 15% 4–6 | Puff sizes. Each keystroke picks one entry by `weight`, then a count from `min` to `max`. **The main density knob.** |
| `maxAlive` | `18` | Most typing sparkles on screen at once. Fast typing thins out instead of piling up. **The second density knob.** |
| `spawnJitterX` | `8` | Sparkles start up to this many px left or right of the cursor. |
| `speedMin` / `speedMax` | `40` / `120` | Starting speed. |
| `driftMin` / `driftMax` | `20` / `90` | Constant pull away from the line (upward for "above"). Higher means they leave faster. |
| `lifeMin` / `lifeMax` | `400` / `800` | How long each sparkle lives. Together with speed this sets how far it travels (about 1–2 lines). |
| `sizeMin` / `sizeMax` | `2` / `5` | Particle radius. |
| `shapes` | 3× `star4`, `dot`, `diamond`, `glyph` | Shapes to pick from. Duplicates are weights. |
| `spreadNarrow` / `spreadWide` | `0.75` / `1.3` | Half-angle of the fan around straight up (or down). `1.57` ≈ horizontal. |
| `wideChance` | `0.5` | Chance a puff uses the wide fan instead of the narrow one. |

Every particle also gets random rotation, spin, and a 50% chance to twinkle. Those are set in `Effects.sparkle()` in [`src/engine/effects.js`](../src/engine/effects.js).

**Too busy?** Lower `maxAlive` (e.g. 10) or shift `counts` weight towards the 1–2 entry. **Too sparse?** Do the reverse. **Clumped above the cursor?** Raise `spreadNarrow`, `spreadWide` or `spawnJitterX`.

## When a line is "done"

`config.lineDone`. The detection logic is explained in [google-docs.md](google-docs.md#line-detection). Overleaf overrides some of these; see [Per-site changes](#per-site-changes-overleaf).

| Key | Default | Effect |
|---|---|---|
| `enterCooldownMs` | `1500` | After an Enter celebration, further Enters stay quiet for this long. |
| `wrapCooldownMs` | `600` | The same for soft-wrap celebrations. |
| `minDropRatio` | `0.6` | The cursor must move down by at least this × its own height to count as a new line. |
| `wrapMinLeftJumpRatio` | `1` | For a soft wrap, the cursor must also jump left by at least this × its height. |
| `emptyLineXTolerancePx` | `3` | Enter that moves the cursor sideways by no more than this counts as an empty line, so no celebration. |

## Per-site changes (Overleaf)

`config.sites.overleaf`. LaTeX is written like code, with many short lines, so Enter is pressed far more often than in a Doc. Google Docs uses none of this.

| Key | Default | Effect |
|---|---|---|
| `lineDone` | `{ enterCooldownMs: 4000 }` | Merged over `config.lineDone` for Overleaf only. Any key from the table above can go here. |
| `enterTiers.shortLineRatio` | `10` | A line is "short" if the cursor moved left by less than this × its height on Enter (about 20 characters at Overleaf's default font; indentation doesn't count). Short lines get the **small** celebration. |
| `enterTiers.quietMs` | `60000` | If nothing has celebrated for this long, any finished line gets the **big** celebration, short or not. |
| `compile.userWindowMs` | `15000` | A compile counts as the user's if it starts within this long after Ctrl/Cmd+S, Ctrl/Cmd+Enter or a click on the Recompile button. Compiles on opening a project and auto-compile stay quiet. |
| `compile.pollMs` | `300` | How often the compile button's state is checked. |
| `compile.words` | `["compiled!", …]` | The word shown with a compile celebration (always shown unless words are off). |

Remove `enterTiers` to give every Overleaf Enter the big celebration, as in Docs.

## Celebrations

`config.celebrate`. `big` plays on Enter, `small` on a soft wrap.

### Variants

Each celebration picks one variant by weight from `variants.big` or `variants.small`. The same variant never plays twice in a row. A weight of `0` disables a variant.

| Variant | Looks like | big | small |
|---|---|---|---|
| `ringBing` | Flash, a glowing ring (sometimes two) and a halo of dots riding outward | 25 | 40 |
| `starburst` | Flash, ring and a radial burst of stars | 25 | 40 |
| `wordPop` | A big word pops up with sparkles around it | 20 | 20 |
| `confetti` | Party popper: confetti shoots up from the line end and flutters down | 15 | 0 |
| `fireworks` | 1–3 rockets fly up and burst, each in one colour | 15 | 0 |
| `jackpot` | Rainbow shockwave rings, a rainbow glow around the window edges, a rainbow burst, confetti and a big word | `jackpotChance` | never |

`jackpotChance` (`0.02`, about 1 in 50) is checked first on every big celebration (Enter, and in Overleaf a long line, a quiet minute or a successful compile); small ones never become a jackpot. ⚙ The "Rare jackpot" setting switches it between this value and 0. Its words come from `jackpotWords`. A jackpot always switches the palette.

**Preview a variant:** set `debugForceVariant` to its name (e.g. `"jackpot"`). Every celebration then plays that one. Set it back to `null` afterwards.

### Sizes

| Key | big | small | Used by |
|---|---|---|---|
| `burstMin` / `burstMax` | 22 / 36 | 8 / 14 | `starburst`: stars in the burst |
| `ringMin` / `ringMax` | 50 / 80 | 26 / 40 | all except `fireworks` and `jackpot`: ring radius |
| `wordChance` | 0.7 | 0.2 | all except `wordPop` and `jackpot`: chance of a popup word |
| `doubleRingChance` | 0.5 | 0.15 | `ringBing`: chance of a second, delayed ring |
| `confettiMin` / `confettiMax` | 30 / 45 | 12 / 18 | `confetti`: number of pieces |
| `fireworksMin` / `fireworksMax` | 2 / 3 | 1 / 1 | `fireworks`: number of rockets |

`paletteChangeChance` (`0.35`) is the chance the colour palette switches after a celebration.

## Typing streak

`config.streak`. A hidden "heat" value from 0 to 1 rises while you type quickly and cools when you pause. By default heat makes sparkles **bigger, faster and glowier, not more numerous**, so density stays as tuned in `config.sparkle`. Celebrations also get bigger. Held-down keys (auto-repeat) never build heat. With debug on, the console logs `streak heat 25%`, `50%` and so on.

Measured with `node tests/smoke.js` after 100 characters: 30 wpm → 0.02, 50 wpm → 0.40, 90 wpm → 1.00.

| Key | Default | Effect |
|---|---|---|
| `enabled` ⚙ | `true` | Turns the streak on or off. |
| `fastMs` / `gainFast` | `180` / `0.02` | A character typed within 180 ms of the previous one (about 65+ wpm) adds 0.02 (about 50 fast characters to full heat). |
| `slowMs` / `gainSlow` | `350` / `0.004` | Within 350 ms (about 35+ wpm) adds a little. Slower adds nothing. |
| `graceMs` | `600` | Pauses shorter than this don't cool the streak. |
| `decayTauMs` | `1500` | After the grace period, heat falls off exponentially with this time constant. |
| `sizeBoost` / `speedBoost` | `0.3` / `0.2` | +30% size, +20% speed at full heat. |
| `glowBoost` | `0.35` | Extra halo opacity on star sparkles. |
| `countBoost` | `0` | Extra sparkles per keystroke at full heat (`0.5` = +50%). Off by default because it makes fast typing crowded. |
| `maxAliveBoost` | `0` | Raises `sparkle.maxAlive` by up to this many at full heat. |
| `celebrationBoost` | `0.5` | Celebrations get up to 50% more particles (and slightly larger rings). |

`repeatSparkleChance` (`0.4`, top level of the config): when a key is held down, only this fraction of its repeats sparkle.

To turn the streak off, set `streak.enabled` to `false` (or untick it in the settings).

## Palette rotation

The active palette changes:

- after a random number of typed characters between `palette.changeEveryCharsMin` and `changeEveryCharsMax` (200–400)
- with `celebrate.paletteChangeChance` after a celebration
- always after a jackpot

It never switches to the palette that's already active.

## Words, fonts, colours

- `words`: popup words. The same word is never shown twice in a row. Emoji work.
- `fonts`: CSS font-family strings, one picked per word. Give fallbacks, since not every OS has every font.
- `palettes`: list of `{ name, colors: [[hue, saturation%, lightness%], …] }`. One palette is active at a time; each particle picks a colour from it. Docs pages are white, so keep lightness at about 70 or below or particles get hard to see.
- `hueJitter` (`12`): each particle's hue is shifted randomly by up to ± this many degrees.

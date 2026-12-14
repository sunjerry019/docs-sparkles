# Tuning

Everything here lives in [`src/config.js`](../src/config.js). After editing it, reload the extension and refresh the Docs tab (see [development.md](development.md#reload-after-a-change)).

Units: distances in CSS px, speeds in px/s, accelerations in px/s², times in ms, angles in radians. A `chance` is a probability from 0 to 1. In arrays, a duplicated entry counts as extra weight.

## General

| Key | Default | Effect |
|---|---|---|
| `debug` | `true` | Logs attach status and every Enter/wrap decision to the console (`[sparkles]` prefix). Set to `false` for everyday use. |
| `maxParticles` | `400` | Hard cap on all particles alive at once. Once reached, new particles are dropped. |
| `reducedMotionScale` | `0.3` | Multiplies particle counts when the OS "reduce motion" setting is on. The celebration flash is also skipped. |
| `deleteSparkles` | `true` | Backspace/Delete drops a few grey bits from the bottom of the cursor. |

## Typing sparkles

`config.sparkle`. Each typed character spawns one "puff".

| Key | Default | Effect |
|---|---|---|
| `emitFrom` | `"above"` | `"above"`: start above the cursor and float up. `"below"`: start below it and fall. Either way the line you're typing stays clear. |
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

`config.lineDone`. The detection logic is explained in [google-docs.md](google-docs.md#line-detection).

| Key | Default | Effect |
|---|---|---|
| `enterCooldownMs` | `1500` | After an Enter celebration, further Enters stay quiet for this long. |
| `wrapCooldownMs` | `600` | The same for soft-wrap celebrations. |
| `minDropRatio` | `0.6` | The cursor must move down by at least this × its own height to count as a new line. |
| `wrapMinLeftJumpRatio` | `1` | For a soft wrap, the cursor must also jump left by at least this × its height. |
| `emptyLineXTolerancePx` | `3` | Enter that moves the cursor sideways by no more than this counts as an empty line, so no celebration. |

## Celebrations

`config.celebrate`. `big` plays on Enter, `small` on a soft wrap. Each celebration is a flash, a ring (sometimes two), a burst of stars, and sometimes a word.

| Key | big | small | Effect |
|---|---|---|---|
| `burstMin` / `burstMax` | 22 / 36 | 8 / 14 | Number of stars in the burst. |
| `ringMin` / `ringMax` | 50 / 80 | 26 / 40 | Final radius of the "bing" ring. |
| `wordChance` | 1 | 0.25 | Chance a word pops up. |
| `doubleRingChance` | 0.5 | 0.15 | Chance of a second, delayed, larger ring. |

`paletteChangeChance` (`0.35`) is the chance the colour palette switches after any celebration.

## Words, fonts, colours

- `words`: popup words. The same word is never shown twice in a row. Emoji work.
- `fonts`: CSS font-family strings, one picked per word. Give fallbacks, since not every OS has every font.
- `palettes`: list of `{ name, colors: [[hue, saturation%, lightness%], …] }`. One palette is active at a time; each particle picks a colour from it. Docs pages are white, so keep lightness at about 70 or below or particles get hard to see.
- `hueJitter` (`12`): each particle's hue is shifted randomly by up to ± this many degrees.

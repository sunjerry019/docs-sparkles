# Asset generators

Scripts that render the images in this repo from source, so they can be remade when the logo, the effects or the settings page change. They drive headless Chromium with Playwright, like the end-to-end tests. The effects come from the real engine in `src/`.

Setup is the same as for `npm run test:e2e`: run `npm install`, then either `npx playwright install chromium` once, or set `SPARKLES_CHROME` to any Chrome or Chromium binary.

Run them from the repo root. By default each one **overwrites** the real asset. Pass `--out DIR` to write somewhere else first, and compare.

| Script | Makes | Notes |
| --- | --- | --- |
| `node docs/asset-generators/icons.js` | `icons/icon-{16,32,48,96,128}.png` from `icons/sparkles.svg` | Renders the SVG as is, at each size. The committed PNGs were made with a slightly different method when the logo changed: 128 px matches, but the small sizes differ a little. Only regenerate them if the SVG changes, and check 16 and 32 px by eye afterwards. |
| `node docs/asset-generators/store-screenshots.js` | `docs/screenshots/1-typing.png`, `2-line-done.png`, `3-starburst.png`, `4-jackpot.png`, `5-settings.png` (1280×800) | Uses `playground/index.html` with its panel hidden and a made-up "Weekend trip ideas" document, zoomed 1.4× so the particles show. `6-it_builds.png` is a real Overleaf screenshot and isn't generated. |
| `node docs/asset-generators/promo-tile.js` | `docs/screenshots/chrome-promo-tile.png` (440×280) | The layout is in `promo-tile.html`; the script adds a puff of sparkles rising from the cursor. The text uses the font Baloo 2 if it's installed, otherwise Avenir Next or the system font, so it can look different on another computer. |

**Randomness:** particles, colours and shapes are random. Add `--takes N` to the screenshot and tile scripts to save N numbered candidates, like `4-jackpot-1.png` and `4-jackpot-2.png`. Then keep the best one under the plain name. The timings in `store-screenshots.js` (`CELEBRATIONS`) are the moments that read best as a still.

**Where they're used:** the store listings ([amo-listing.md](../amo-listing.md), [chrome-web-store.md](../chrome-web-store.md)) and the README. Mozilla's "Get the add-on" button in `docs/images/` is Mozilla's own file, not generated; see the plan for its source.

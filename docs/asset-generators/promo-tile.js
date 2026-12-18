// Chrome Web Store small promo tile: docs/screenshots/chrome-promo-tile.png (440×280).
//   node docs/asset-generators/promo-tile.js [--out DIR] [--takes N]
// A puff of typing sparkles rises from the cursor after "Sparkles". Particles and colours are
// random, so use --takes to render a few and keep the one you like.
const path = require("path");
const { ROOT, launch, outDir, takes, takeName } = require("./common");
const { pathToFileURL } = require("url");

(async () => {
  const out = outDir(path.join("docs", "screenshots"));
  const n = takes();
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 440, height: 280 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (let i = 0; i < n; i++) {
    await page.goto(pathToFileURL(path.join(__dirname, "promo-tile.html")).href);
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const r = document.getElementById("caret").getBoundingClientRect();
      const caret = { x: r.right + 2, y: r.top, h: r.height };
      for (let k = 0; k < 10; k++) setTimeout(() => fx.sparkle(caret), k * 45);
    });
    await page.waitForTimeout(480);
    await page.screenshot({ path: path.join(out, takeName("chrome-promo-tile", i, n)) });
  }
  await browser.close();
  if (errors.length) throw new Error("page errors: " + errors.join("; "));
  console.log(`promo tile in ${path.relative(ROOT, out)}`);
})();

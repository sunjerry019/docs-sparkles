// Store screenshots (1280×800) from the playground with its panel hidden, plus the settings page.
//   node docs/asset-generators/store-screenshots.js [--out DIR] [--takes N]
// Writes 1-typing, 2-line-done, 3-starburst, 4-jackpot and 5-settings. 6-it_builds.png is a
// real Overleaf screenshot and isn't generated. Particles are random: use --takes to pick.
const path = require("path");
const fs = require("fs");
const { ROOT, launch, fileUrl, outDir, takes, takeName, cropPng } = require("./common");

const W = 1280, H = 800, SCALE = 1.4; // laid out at ~914×571 CSS px, zoomed so particles are visible
// 914×572 at 1.4 renders 1280×801 (Chrome rounds; no clip gives exactly 800), so crop the last row.
const VIEW = { width: 914, height: 572 };

// Make the practice page look like a short document; nothing personal in it.
const CSS = `
  header, .panel { display: none !important; }
  .desk { padding: 28px 24px; overflow: hidden; }
  .paper { max-width: 760px; font-size: 16px; line-height: 1.6; padding: 56px 72px; min-height: 900px; }
  .paper p { margin-bottom: 10px; }
  .paper p.sub { font-size: 19px; font-weight: bold; margin: 18px 0 8px; }
  .paper p.title { font-size: 26px; font-weight: bold; margin-bottom: 16px; }
`;
const DOC = `
  <p class="title">Weekend trip ideas</p>
  <p>Leave early on Saturday and take the train along the lake. The first stop is the old harbour town, where the market opens at nine.</p>
  <p>Lunch by the water, then a short walk up to the viewpoint before the afternoon boat back.</p>
  <p class="sub">Sunday</p>
  <p>Museum in the morning, then the slow way home through the vineyards. Trains run every hour, so there is no need to book.</p>`;
const LAST_LINE = "Pack a light jacket for the boat";

// [file, celebration variant, ms after it starts]: the moment that reads best as a still.
const CELEBRATIONS = [
  ["2-line-done", "ringBing", 260],
  ["3-starburst", "starburst", 220],
  ["4-jackpot", "jackpot", 500],
];

(async () => {
  const out = outDir(path.join("docs", "screenshots"));
  const n = takes();
  const browser = await launch();
  const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: SCALE });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const save = async (file) => fs.writeFileSync(path.join(out, file), await cropPng(browser, await page.screenshot(), W, H));
  const shot = (base, i) => save(takeName(base, i, n));

  // Fresh playground with the sample document, caret at the end of the last line.
  async function fresh(lastLine, heat = 0) {
    await page.goto(fileUrl("playground/index.html"));
    await page.addStyleTag({ content: CSS });
    await page.evaluate(([doc, lastLine, heat]) => {
      const paper = document.getElementById("paper");
      paper.innerHTML = doc + `<p>${lastLine || "<br>"}</p>`;
      paper.focus();
      const range = document.createRange();
      range.selectNodeContents(paper.lastElementChild);
      range.collapse(false);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      if (heat) {
        // Pin the typing streak so the sparkles are at their brightest.
        const hold = document.getElementById("holdHeat");
        hold.checked = true;
        hold.dispatchEvent(new Event("change"));
        const slider = document.getElementById("heat");
        slider.value = heat;
        slider.dispatchEvent(new Event("input"));
      }
    }, [DOC, lastLine, heat]);
    await page.waitForTimeout(300);
  }

  for (let i = 0; i < n; i++) {
    // Typing: real key presses, screenshot right after the last one.
    await fresh("", 100);
    await page.keyboard.type(LAST_LINE, { delay: 45 });
    await shot("1-typing", i);

    for (const [base, variant, ms] of CELEBRATIONS) {
      await fresh(LAST_LINE + ".");
      await page.evaluate((v) => document.querySelector(`#variants button[data-variant="${v}"]`).click(), variant);
      await page.waitForTimeout(ms);
      await shot(base, i);
    }
  }

  // Settings page, opened as a file: hide the "can't be saved from here" notice that only shows then.
  await page.goto(fileUrl("options/options.html"));
  await page.waitForTimeout(400);
  await page.addStyleTag({ content: "#noStorage { display: none !important; }" });
  await page.waitForTimeout(100);
  await save("5-settings.png");

  await browser.close();
  if (errors.length) throw new Error("page errors: " + errors.join("; "));
  console.log(`screenshots in ${path.relative(ROOT, out)}`);
})();

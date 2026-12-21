// Renders icons/sparkles.svg to the PNG sizes the manifest uses (16, 19, 32, 38, 48, 96, 128;
// 19 and 38 are Safari's toolbar sizes).
//   node docs/asset-generators/icons.js [--out DIR]
const fs = require("fs");
const path = require("path");
const { ROOT, launch, outDir } = require("./common");

const SIZES = [16, 19, 32, 38, 48, 96, 128];

(async () => {
  const out = outDir("icons");
  const svg = fs.readFileSync(path.join(ROOT, "icons", "sparkles.svg"), "utf8");
  const browser = await launch();
  for (const size of SIZES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await page.screenshot({ path: path.join(out, `icon-${size}.png`), omitBackground: true });
    await page.close();
  }
  await browser.close();
  console.log(`icons: ${SIZES.map((s) => `icon-${s}.png`).join(", ")} in ${path.relative(ROOT, out) || "."}`);
})();

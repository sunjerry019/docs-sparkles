// Shared helpers for the asset generators. See README.md in this folder.
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..", "..");

// Same browser as the end-to-end tests: Playwright's Chromium, or SPARKLES_CHROME.
const launch = () => chromium.launch({ executablePath: process.env.SPARKLES_CHROME || undefined });

const fileUrl = (p) => pathToFileURL(path.resolve(ROOT, p)).href;

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

// --out DIR writes somewhere else than the real asset folder (handy for trying changes).
function outDir(defaultDir) {
  const dir = path.resolve(arg("out", path.join(ROOT, defaultDir)));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// Effects are random. --takes N saves N candidates (name-1.png, name-2.png, …) to pick from.
const takes = () => Math.max(1, Number(arg("takes", 1)) || 1);
const takeName = (base, i, n) => (n === 1 ? `${base}.png` : `${base}-${i + 1}.png`);

// Crops a PNG to w×h (from the top left) in the browser, so no image library is needed.
async function cropPng(browser, png, w, h) {
  const page = await browser.newPage();
  const b64 = await page.evaluate(async ([src, w, h]) => {
    const img = new Image();
    img.src = "data:image/png;base64," + src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(img, 0, 0);
    return canvas.toDataURL("image/png").split(",")[1];
  }, [png.toString("base64"), w, h]);
  await page.close();
  return Buffer.from(b64, "base64");
}

module.exports = { ROOT, launch, fileUrl, arg, outDir, takes, takeName, cropPng };

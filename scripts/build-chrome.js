// Builds the Chrome Web Store zip: the same files as the Firefox package, with a
// Chrome-only manifest (no Firefox-only keys), so Chrome shows no manifest warnings.
//
//   npm run build:chrome  ->  web-ext-artifacts/sparkles-chrome-<version>.zip
//
// The unpacked copy stays in web-ext-artifacts/chrome/ so it can be loaded with
// "Load unpacked" to check the exact files that get uploaded.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "web-ext-artifacts");
const STAGE = path.join(OUT, "chrome");
// Everything the extension needs at runtime. Keep in step with the ignore list of
// `npm run build` in package.json (that one lists what to leave out instead).
const INCLUDE = ["LICENSE", "README.md", "icons", "options", "popup", "src"];

function chromeManifest(m) {
  const out = structuredClone(m);
  // Firefox-only: the add-on ID, minimum versions and data-collection declaration.
  delete out.browser_specific_settings;
  // Chrome runs the background as a service worker; background.js loads sites.js
  // itself there with importScripts. `scripts` is Firefox's event-page form.
  out.background = { service_worker: m.background.service_worker };
  return out;
}

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
fs.rmSync(STAGE, { recursive: true, force: true });
fs.mkdirSync(STAGE, { recursive: true });
for (const item of INCLUDE) fs.cpSync(path.join(ROOT, item), path.join(STAGE, item), { recursive: true });
fs.writeFileSync(path.join(STAGE, "manifest.json"), JSON.stringify(chromeManifest(manifest), null, 2) + "\n");

// Every file the manifest or registered scripts point at must exist in the copy.
const referenced = [
  ...Object.values(manifest.icons),
  ...Object.values(manifest.action.default_icon),
  manifest.action.default_popup,
  manifest.options_ui.page,
  manifest.background.service_worker,
  ...manifest.content_scripts.flatMap((c) => c.js),
];
const missing = referenced.filter((f) => !fs.existsSync(path.join(STAGE, f)));
if (missing.length) throw new Error("missing from the Chrome package: " + missing.join(", "));

const name = `sparkles-chrome-${manifest.version}.zip`;
execFileSync(
  path.join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "web-ext.cmd" : "web-ext"),
  ["build", "--source-dir", STAGE, "--artifacts-dir", OUT, "--filename", name, "--overwrite-dest"],
  { stdio: "inherit" }
);
console.log(`Chrome package: ${path.relative(ROOT, path.join(OUT, name))}`);

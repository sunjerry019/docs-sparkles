// Builds the Chrome Web Store zip: the same files as the Firefox package, with a
// Chrome-only manifest (no Firefox-only keys), so Chrome shows no manifest warnings.
//
//   npm run build:chrome  ->  web-ext-artifacts/sparkles-chrome-<version>.zip
//
// The unpacked copy stays in web-ext-artifacts/chrome/ so it can be loaded with
// "Load unpacked" to check the exact files that get uploaded.
const path = require("path");
const { execFileSync } = require("child_process");
const { ROOT, OUT, readManifest, stage } = require("./stage");

const STAGE = path.join(OUT, "chrome");

function chromeManifest(m) {
  const out = structuredClone(m);
  // Firefox-only: the add-on ID, minimum versions and data-collection declaration.
  delete out.browser_specific_settings;
  // Chrome runs the background as a service worker; background.js loads sites.js
  // itself there with importScripts. `scripts` is Firefox's event-page form.
  out.background = { service_worker: m.background.service_worker };
  return out;
}

const manifest = readManifest();
stage(STAGE, chromeManifest(manifest));

const name = `sparkles-chrome-${manifest.version}.zip`;
execFileSync(
  path.join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "web-ext.cmd" : "web-ext"),
  ["build", "--source-dir", STAGE, "--artifacts-dir", OUT, "--filename", name, "--overwrite-dest"],
  { stdio: "inherit" }
);
console.log(`Chrome package: ${path.relative(ROOT, path.join(OUT, name))}`);

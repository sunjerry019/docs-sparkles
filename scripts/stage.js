// Shared by the build scripts: copies the files the extension needs at runtime into a
// clean folder, with a manifest the caller may adjust per browser.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "web-ext-artifacts");
// Everything the extension needs at runtime. Keep in step with the ignore list of
// `npm run build` in package.json (that one lists what to leave out instead).
const INCLUDE = ["LICENSE", "README.md", "icons", "options", "popup", "src"];

const readManifest = () => JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));

// Copies INCLUDE into `dir` (emptied first) and writes `manifest` there. Fails if a file
// the manifest points at is missing from the copy.
function stage(dir, manifest) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const item of INCLUDE) fs.cpSync(path.join(ROOT, item), path.join(dir, item), { recursive: true });
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  const referenced = [
    ...Object.values(manifest.icons),
    ...[].concat(typeof manifest.action.default_icon === "string" ? manifest.action.default_icon : Object.values(manifest.action.default_icon)),
    manifest.action.default_popup,
    manifest.options_ui.page,
    ...(manifest.background.scripts || []),
    ...(manifest.background.service_worker ? [manifest.background.service_worker] : []),
    ...manifest.content_scripts.flatMap((c) => c.js),
  ];
  const missing = referenced.filter((f) => !fs.existsSync(path.join(dir, f)));
  if (missing.length) throw new Error(`missing from ${path.relative(ROOT, dir)}: ${missing.join(", ")}`);
}

module.exports = { ROOT, OUT, INCLUDE, readManifest, stage };

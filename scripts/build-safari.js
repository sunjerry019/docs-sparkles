// Copies the extension into a clean folder for Safari's "Add Temporary Extension…"
// (Safari → Settings → Developer). Only the runtime files: Safari would otherwise read
// node_modules, logs and the rest of the repo too.
//
//   npm run build:safari  ->  web-ext-artifacts/safari/
//
// The manifest is used as it is, except for an SVG toolbar icon: Safari runs
// `background.scripts` and ignores the Firefox keys. A temporary extension is removed after 24 hours or when Safari quits; this is
// for testing, not for handing out. See .agent/plans/safari-distribution.md.
const path = require("path");
const { ROOT, OUT, readManifest, stage } = require("./stage");

const STAGE = path.join(OUT, "safari");
const manifest = readManifest();
// Safari draws an SVG toolbar icon sharp at any size; Chrome can't use SVG here.
manifest.action.default_icon = "icons/sparkles.svg";
stage(STAGE, manifest);
console.log(`Safari test folder: ${path.relative(ROOT, STAGE)}/`);

// Prints the GitHub release notes for the version in manifest.json, as Markdown.
// The "what's new" lines come from docs/amo-listing.md, the block under
// "## Release notes (version <version>…". Fails if there is none, so a release can't go
// out without notes.
//
//   node scripts/release-notes.js > notes.md
const fs = require("fs");
const path = require("path");
const { ROOT, readManifest } = require("./stage");

const { version } = readManifest();
const listing = fs.readFileSync(path.join(ROOT, "docs", "amo-listing.md"), "utf8");
const heading = listing.split("\n").findIndex((l) => l.startsWith(`## Release notes (version ${version}`));
if (heading < 0) {
  console.error(`docs/amo-listing.md has no "## Release notes (version ${version}" section`);
  process.exit(1);
}
const rest = listing.split("\n").slice(heading + 1).join("\n");
const end = rest.search(/^## /m);
const block = (end < 0 ? rest : rest.slice(0, end)).match(/```\n([\s\S]*?)\n```/);
if (!block) {
  console.error(`the release notes section for ${version} has no code block`);
  process.exit(1);
}
const lines = block[1].split("\n").filter((l) => l.trim());

const repo = "https://github.com/sunjerry019/docs-sparkles";
console.log(`## What's new

${lines.map((l) => `- ${l}`).join("\n")}

## Install

- **Firefox:** [Mozilla Add-ons](https://addons.mozilla.org/firefox/addon/sparkles-typing-confetti/). Updates come from there; the version there may lag behind this release while Mozilla reviews it.
- **Chrome, Edge, Brave:** [Chrome Web Store](https://chromewebstore.google.com/detail/iejeiagmjipbbkbjhibbkmbgepefmojf). Updates come from there; the version there may lag behind this release while Google reviews it.
- **Safari:** install the free [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) app, then open [\`sparkles.user.js\`](${repo}/releases/latest/download/sparkles.user.js) and install it from the Userscripts toolbar button. See the [README](${repo}#safari-userscript).

## Files

- \`sparkles.user.js\`: the userscript (Safari via Userscripts, or any userscript manager).
- \`sparkles-chrome-${version}.zip\`: the Chrome package, as uploaded to the Chrome Web Store. To load it by hand: unzip it, open \`chrome://extensions\`, turn on Developer mode and choose **Load unpacked**.
- \`sparkles-firefox-${version}-unsigned.zip\`: the Firefox package as uploaded to Mozilla Add-ons. Not signed, so regular Firefox won't install it; use the Add-ons link above.`);

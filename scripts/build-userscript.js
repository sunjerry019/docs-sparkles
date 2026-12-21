// Builds the userscript version of Sparkles, for Safari through the free Userscripts app
// (https://github.com/quoid/userscripts), and for any other userscript manager.
//
//   npm run build:userscript  ->  web-ext-artifacts/sparkles.user.js
//   npm run build:userscript -- --debug  ->  web-ext-artifacts/sparkles.debug.user.js
//
// The --debug copy logs what it sees to the console (never the text you type), for
// checking it in Safari: which APIs the userscript manager exposes, and every decision.
//
// It is the extension's content scripts, in manifest order, in one file. No settings page
// or popup: it always uses the default settings. See .agent/plans/safari-distribution.md.
const fs = require("fs");
const path = require("path");
const { ROOT, OUT, readManifest } = require("./stage");

const DEBUG = process.argv.includes("--debug");
const RELEASE_URL = "https://github.com/sunjerry019/docs-sparkles/releases/latest/download/sparkles.user.js";
const manifest = readManifest();
const entries = manifest.content_scripts;

// One file for both sites: content.js picks the adapter by hostname, and each adapter only
// registers itself. The manifest entries must differ only in their adapter file, so the
// userscript can't drift from the extension.
const adapter = (f) => f.startsWith("src/adapters/") && f !== "src/adapters/line-detector.js";
const shared = entries.map((e) => e.js.filter((f) => !adapter(f)).join(","));
if (new Set(shared).size !== 1) throw new Error("manifest content_scripts differ in more than the adapter file");
const files = [];
for (const e of entries) for (const f of e.js) if (!files.includes(f)) files.push(f);
// Adapters register themselves, so they must come before content.js.
files.sort((a, b) => (a === "src/content.js") - (b === "src/content.js"));

// The bundled code reaches the outside world only through globalThis.SPK and the
// extension API (globalThis.browser ?? globalThis.chrome, in settings.js). The bundle
// shadows globalThis with a plain object, so a userscript manager's own extension API is
// never seen: settings.js then finds no storage and uses the defaults. Fail if the code
// starts using anything else through globalThis, or the API by its bare name.
const sources = files.map((f) => [f, fs.readFileSync(path.join(ROOT, f), "utf8")]);
for (const [f, src] of sources) {
  const code = src.replace(/\/\/.*$/gm, "");
  const used = [...code.matchAll(/globalThis\.(\w+)/g)].map((m) => m[1]).filter((n) => !["SPK", "browser", "chrome"].includes(n));
  if (used.length) throw new Error(`${f} uses globalThis.${used[0]}; the userscript shadows globalThis`);
  if (/(^|[^.\w])(browser|chrome)\./m.test(code)) throw new Error(`${f} uses the extension API by its bare name`);
}

const matches = [...new Set(entries.flatMap((e) => e.matches))];
const header = [
  "// ==UserScript==",
  `// @name         Sparkles – typing confetti${DEBUG ? " (debug)" : ""}`,
  `// @namespace    https://github.com/sunjerry019/docs-sparkles`,
  `// @version      ${manifest.version}`,
  `// @description  ${manifest.description}`,
  // The newest GitHub release's copy, so Userscripts can update it.
  ...(DEBUG ? [] : [`// @updateURL    ${RELEASE_URL}`, `// @downloadURL  ${RELEASE_URL}`]),
  ...matches.map((m) => `// @match        ${m}`),
  "// @run-at       document-idle",
  "// @inject-into  content",
  "// @noframes",
  "// @grant        none",
  "// ==/UserScript==",
];
// Without storage, settings.js uses the defaults, where debug is off; this stub storage
// hands it { debug: true } instead.
const shadow = DEBUG
  ? [
      '  console.log("[sparkles] userscript scope:", { browser: typeof browser, chrome: typeof chrome, GM: typeof GM });',
      "  const globalThis = {",
      "    browser: {",
      "      storage: {",
      "        sync: { get: async () => ({ settings: { debug: true } }), set: async () => {}, remove: async () => {} },",
      "        onChanged: { addListener() {} },",
      "      },",
      "    },",
      "  };",
    ]
  : ["  const globalThis = {};"];
const body = [
  "",
  "// Your own Overleaf server: copy the overleaf.com @match line above and put your",
  "// server's address in place of www.overleaf.com.",
  "",
  "// Built from the Sparkles extension's content scripts by scripts/build-userscript.js.",
  "// Don't edit below this line: changes are lost when the script is rebuilt.",
  "(() => {",
  "  // Hides any extension API from Sparkles (see scripts/build-userscript.js).",
  ...shadow,
  ...sources.map(([f, src]) => `\n// ---- ${f} ----\n${src.trimEnd()}`),
  "})();",
  "",
];
fs.mkdirSync(OUT, { recursive: true });
const out = path.join(OUT, DEBUG ? "sparkles.debug.user.js" : "sparkles.user.js");
fs.writeFileSync(out, header.join("\n") + "\n" + body.join("\n"));
console.log(`Userscript: ${path.relative(ROOT, out)} (${files.length} files)`);

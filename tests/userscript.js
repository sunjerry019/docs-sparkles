// Runs the built userscript (npm run build:userscript) on the fake Google Docs and Overleaf
// pages, in Playwright's WebKit (Safari's engine) and in Chromium.
//
//   npx playwright install webkit chromium   # once
//   npm run test:userscript
//
// It injects the script into the page itself, the way a userscript manager with
// @inject-into page would. It does NOT test Safari, the Userscripts app, its content-script
// scope or the real Docs/Overleaf pages: that needs a manual check in Safari.
const { webkit, chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { FAKE_DOC, FAKE_OVERLEAF, codemirrorBundle } = require("./fixtures");

const SCRIPT = path.join(__dirname, "..", "web-ext-artifacts", "sparkles.user.js");
if (!fs.existsSync(SCRIPT)) {
  console.error("Build it first: npm run build:userscript");
  process.exit(1);
}
// Expose the bundle's private globalThis so the test can turn on debug logging.
const source = fs.readFileSync(SCRIPT, "utf8");
const HOOK = "const globalThis = {};";
if (!source.includes(HOOK)) throw new Error("the userscript no longer shadows globalThis as expected");
const testSource = source.replace(HOOK, "const globalThis = (window.__spk = {});");

// What a userscript manager's own extension API might look like from inside its scope.
// Sparkles must not touch it.
const FOREIGN_API = () => {
  const boom = () => {
    throw new Error("Sparkles used the userscript manager's storage");
  };
  window.browser = { storage: { sync: { get: boom, set: boom, remove: boom }, onChanged: { addListener: boom } } };
};

const failures = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(engine, name) {
  const check = (ok, msg) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}: ${msg}`);
    if (!ok) failures.push(`${name}: ${msg}`);
  };
  const browser = await engine.launch({
    headless: true,
    executablePath: name === "chromium" ? process.env.SPARKLES_CHROME || undefined : undefined,
  });
  const ctx = await browser.newContext({ viewport: { width: 900, height: 1000 } });
  const errors = [];
  const bundle = codemirrorBundle();
  await ctx.route("https://docs.google.com/document/**", (r) => r.fulfill({ contentType: "text/html", body: FAKE_DOC }));
  await ctx.route("https://www.overleaf.com/**", (r) =>
    r.request().url().endsWith("/cm-bundle.js")
      ? r.fulfill({ contentType: "text/javascript", body: bundle })
      : r.fulfill({ contentType: "text/html", body: FAKE_OVERLEAF })
  );

  async function open(url) {
    const page = await ctx.newPage();
    const logs = [];
    page.on("console", (m) => m.text().includes("[sparkles]") && logs.push(m.text()));
    page.on("pageerror", (e) => errors.push(`${url}: ${e.message}`));
    await page.goto(url);
    await page.evaluate(FOREIGN_API);
    await page.addScriptTag({ content: testSource });
    await wait(300); // content.js applies the (default) settings first
    const state = await page.evaluate(() => {
      const SPK = window.__spk.SPK;
      SPK.config.debug = true;
      return { started: !!SPK.started, storage: SPK.settings.available, leaked: "SPK" in window };
    });
    return { page, logs, state };
  }

  try {
    // --- Google Docs ---------------------------------------------------------------
    const doc = await open("https://docs.google.com/document/d/fake/edit");
    check(doc.state.started, "starts on a Docs page");
    check(!doc.state.storage, "ignores the userscript manager's extension API (uses the defaults)");
    check(!doc.state.leaked, "keeps SPK out of the page's own globals");
    // Through the DOM, not Playwright's frame object: WebKit doesn't expose this
    // javascript:-URL iframe as a usable frame.
    await doc.page.evaluate(() => {
      const f = document.querySelector("iframe");
      f.focus();
      f.contentDocument.getElementById("t").focus();
    });
    await doc.page.keyboard.type("hello world", { delay: 60 });
    await wait(60);
    check(await doc.page.evaluate(() => !!document.querySelector("canvas[data-sparkles]")), "typing in the Docs iframe creates the overlay");
    await doc.page.keyboard.press("Enter");
    await wait(300);
    check(doc.logs.some((l) => l.includes("celebrate big")), "Enter at the end of a line celebrates");

    // --- Overleaf --------------------------------------------------------------------
    const ol = await open("https://www.overleaf.com/project/fake");
    check(ol.state.started, "starts on an Overleaf project page");
    await ol.page.click(".cm-content");
    await ol.page.keyboard.type("\\section{Intro} and some more words", { delay: 40 });
    await wait(100);
    check(await ol.page.evaluate(() => !!document.querySelector("canvas[data-sparkles]")), "typing in CodeMirror creates the overlay");
    await ol.page.keyboard.press("Enter");
    await wait(300);
    check(ol.logs.some((l) => l.includes("celebrate")), "Enter after text celebrates in CodeMirror");
    await wait(1500); // past the compile Overleaf runs when a project opens
    const mark = ol.logs.length;
    await ol.page.click("#recompile");
    await wait(2500); // the fake compile takes ~1 s, then the adapter waits for the logs badge
    check(ol.logs.slice(mark).some((l) => l.includes("celebrate big")), "a compile started with the Recompile button celebrates");

    check(errors.length === 0, `no page errors${errors.length ? ": " + errors.join(" | ") : ""}`);
  } finally {
    await browser.close();
  }
}

(async () => {
  await run(webkit, "webkit");
  await run(chromium, "chromium");
  if (failures.length) {
    console.error(`\n${failures.length} failed`);
    process.exit(1);
  }
  console.log("\nOK");
})();

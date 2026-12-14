// End-to-end test of the unpacked extension in headless Chromium (Playwright).
//
//   npm install
//   npx playwright install chromium      # or: SPARKLES_CHROME=/path/to/chrome npm run test:e2e
//   npm run test:e2e
//
// Covers: the settings page and popup render and save; settings survive a reload and reset;
// the real content scripts run on a fake Google Docs page (served via request routing, so no
// Google login is needed): typing creates the overlay, Enter celebrates, and switching the
// extension off from the popup stops it live. It does NOT cover the real Google Docs DOM
// (see docs/google-docs.md) or Firefox.
const { chromium } = require("playwright");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const EXT = path.resolve(__dirname, "..");
// Chrome derives an unpacked extension's ID from the absolute path of its folder.
const EXT_ID = [...crypto.createHash("sha256").update(EXT).digest("hex").slice(0, 32)]
  .map((c) => String.fromCharCode(97 + parseInt(c, 16)))
  .join("");

// Mimics the two things the adapter relies on: the hidden text-event iframe and the caret element.
const FAKE_DOC = `<!DOCTYPE html><html><body style="margin:0;font:16px Arial">
<div class="kix-appview-editor" style="position:absolute;inset:0;overflow:auto"><div style="height:3000px;position:relative">
  <div style="position:absolute;left:100px;top:100px">Fake Google Doc</div>
  <div class="kix-cursor"><div class="kix-cursor-caret" style="position:absolute;left:240px;top:100px;width:2px;height:19px;background:#000"></div></div>
</div></div>
<iframe class="docs-texteventtarget-iframe" src="javascript:undefined" style="position:absolute;top:-200px;width:1px;height:1px"></iframe>
<script>
  const f = document.querySelector("iframe");
  f.contentDocument.body.innerHTML = '<div contenteditable="true" id="t"></div>';
  f.contentDocument.addEventListener("keydown", (e) => {
    const c = document.querySelector(".kix-cursor-caret");
    if (e.key === "Enter") { c.style.left = "100px"; c.style.top = parseInt(c.style.top) + 22 + "px"; }
    else if (e.key.length === 1) c.style.left = parseInt(c.style.left) + 8 + "px";
  });
</script></body></html>`;

const failures = [];
const check = (ok, msg) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${msg}`);
  if (!ok) failures.push(msg);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sparkles-e2e-"));
  const ctx = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.SPARKLES_CHROME || undefined,
    headless: true,
    viewport: { width: 900, height: 1000 },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  const errors = [];
  const watch = (page, name) => {
    page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && errors.push(`${name}: ${m.text()}`));
  };

  try {
    // --- Settings page ---------------------------------------------------------
    const opt = await ctx.newPage();
    watch(opt, "options");
    await opt.goto(`chrome-extension://${EXT_ID}/options/options.html`);
    await wait(400);
    const initial = await opt.evaluate(() => ({
      enabled: document.querySelector('[data-setting="enabled"]').checked,
      words: document.querySelector('[data-setting="words"]').checked,
    }));
    check(initial.enabled && initial.words, "settings page shows defaults");

    await opt.click('[data-setting="words"]');
    await opt.locator('[data-setting="intensity"]').fill("0.5");
    await opt.click("summary");
    await opt.check('[data-setting="debug"]');
    await wait(600);
    const stored = (await opt.evaluate(() => chrome.storage.sync.get("settings"))).settings;
    check(JSON.stringify(stored) === JSON.stringify({ debug: true, intensity: 0.5, words: false }), `only overrides are stored: ${JSON.stringify(stored)}`);

    await opt.reload();
    await wait(400);
    const reloaded = await opt.evaluate(() => ({
      words: document.querySelector('[data-setting="words"]').checked,
      label: document.getElementById("intensityValue").textContent,
    }));
    check(!reloaded.words && reloaded.label.includes("0.5"), "settings survive a reload");

    // --- Popup -----------------------------------------------------------------
    const pop = await ctx.newPage();
    watch(pop, "popup");
    await pop.setViewportSize({ width: 280, height: 300 });
    await pop.goto(`chrome-extension://${EXT_ID}/popup/popup.html`);
    await wait(300);
    check((await pop.textContent("#intensityValue")).includes("0.5"), "popup shows the saved amount");

    // --- Content scripts on a fake Docs page -----------------------------------
    await ctx.route("https://docs.google.com/document/**", (r) => r.fulfill({ contentType: "text/html", body: FAKE_DOC }));
    const doc = await ctx.newPage();
    watch(doc, "doc");
    const logs = [];
    doc.on("console", (m) => m.text().includes("[sparkles]") && logs.push(m.text()));
    await doc.goto("https://docs.google.com/document/d/fake/edit");
    await wait(800);
    check(logs.some((l) => l.includes("attached to text-event iframe")), "content script attaches to the text-event iframe");

    const frame = doc.frames().find((f) => f !== doc.mainFrame());
    await frame.locator("#t").focus();
    await doc.keyboard.type("hello world", { delay: 60 });
    await wait(60);
    check(await doc.evaluate(() => !!document.querySelector("canvas[data-sparkles]")), "typing creates the overlay canvas");
    await doc.keyboard.press("Enter");
    await wait(300);
    check(logs.some((l) => l.includes("celebrate big")), "Enter at the end of a line celebrates");

    await pop.uncheck('[data-setting="enabled"]', { force: true });
    await wait(500);
    const mark = logs.length;
    await frame.locator("#t").focus();
    await doc.keyboard.type("abc", { delay: 60 });
    await doc.keyboard.press("Enter");
    await wait(400);
    check(!logs.slice(mark).some((l) => l.includes("celebrate")), "switching off in the popup stops celebrations live");

    // --- Reset -----------------------------------------------------------------
    await opt.bringToFront();
    await opt.click("summary").catch(() => {});
    await opt.click("#reset");
    await wait(300);
    const afterReset = (await opt.evaluate(() => chrome.storage.sync.get("settings"))).settings;
    check(afterReset === undefined, "reset removes all stored settings");

    check(errors.length === 0, `no page errors${errors.length ? ": " + errors.join(" | ") : ""}`);
  } finally {
    await ctx.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }

  if (failures.length) {
    console.error(`\n${failures.length} failed`);
    process.exit(1);
  }
  console.log("\nOK");
})();

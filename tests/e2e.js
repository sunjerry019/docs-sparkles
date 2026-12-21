// End-to-end test of the unpacked extension in headless Chromium (Playwright).
//
//   npm install
//   npx playwright install chromium      # or: SPARKLES_CHROME=/path/to/chrome npm run test:e2e
//   npm run test:e2e
//
// Covers: the settings page and popup render and save; settings survive a reload and reset;
// the real content scripts run on a fake Google Docs page (served via request routing, so no
// Google login is needed): typing creates the overlay, Enter celebrates, and switching the
// extension off from the popup stops it live. The Overleaf adapter runs against a real
// CodeMirror 6 editor (bundled from node_modules with esbuild) served at an overleaf.com
// project URL. It does NOT cover the real Google Docs or Overleaf DOM, or Firefox.
const { chromium } = require("playwright");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

// SPARKLES_EXT_DIR tests another copy, e.g. web-ext-artifacts/chrome from `npm run build:chrome`.
const EXT = path.resolve(process.env.SPARKLES_EXT_DIR || path.join(__dirname, ".."));
// Chrome derives an unpacked extension's ID from the absolute path of its folder.
const EXT_ID = [...crypto.createHash("sha256").update(EXT).digest("hex").slice(0, 32)]
  .map((c) => String.fromCharCode(97 + parseInt(c, 16)))
  .join("");

const { FAKE_DOC, FAKE_OVERLEAF, codemirrorBundle } = require("./fixtures");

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
    // Without a Chrome of its own, use Playwright's full Chromium: its default headless
    // shell can't load extensions.
    channel: process.env.SPARKLES_CHROME ? undefined : "chromium",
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

    // --- Your own Overleaf server ------------------------------------------------
    // The permission prompt can't be clicked from a test, so this checks the parts around
    // it: the section shows, the background worker runs, and sync() registers and removes a
    // content script for a site.
    check(await opt.isVisible("#sites"), "settings page shows the custom Overleaf server section");
    let [worker] = ctx.serviceWorkers();
    if (!worker) worker = await ctx.waitForEvent("serviceworker", { timeout: 5000 }).catch(() => null);
    check(!!worker, "background worker is running");
    const registered = await opt.evaluate(async () => {
      await SPK.sites.sync({ origins: ["https://sharelatex.example.org/*"] });
      const added = await chrome.scripting.getRegisteredContentScripts();
      await SPK.sites.sync({ origins: [] });
      const removed = await chrome.scripting.getRegisteredContentScripts();
      return { added, removed };
    });
    const site = registered.added.find((r) => r.id === "site:https://sharelatex.example.org");
    check(site && site.matches[0] === "https://sharelatex.example.org/project/*" && site.js.some((f) => f.endsWith("src/adapters/overleaf.js")),
      `a site gets a registered content script: ${JSON.stringify(registered.added)}`);
    check(registered.removed.length === 0, "removing the site unregisters it");
    // The settings page and the background script can both remove the same site at once.
    const raced = await opt.evaluate(async () => {
      await SPK.sites.sync({ origins: ["https://sharelatex.example.org/*"] });
      const results = await Promise.allSettled([SPK.sites.sync({ origins: [] }), SPK.sites.sync({ origins: [] })]);
      return { errors: results.filter((r) => r.status === "rejected").map((r) => String(r.reason)), left: (await chrome.scripting.getRegisteredContentScripts()).length };
    });
    check(raced.errors.length === 0 && raced.left === 0, `removing a site twice at once shows no error: ${JSON.stringify(raced)}`);
    // Chrome's own wording never reaches the "already gone / already there" checks above, so
    // fake the errors: one where the call did its job anyway (fine), one where it didn't (error).
    const faked = await opt.evaluate(async () => {
      const s = chrome.scripting;
      const real = { unregister: s.unregisterContentScripts, register: s.registerContentScripts };
      const site = ["https://sharelatex.example.org/*"];
      const outcome = (p) => p.then(() => "ok", (e) => "error: " + e.message);
      const out = {};
      try {
        await SPK.sites.sync({ origins: site });
        s.unregisterContentScripts = async (f) => { await real.unregister.call(s, f); throw new Error("no script with ID 'x'"); };
        out.goneAnyway = await outcome(SPK.sites.sync({ origins: [] }));
        await SPK.sites.sync({ origins: site });
        s.unregisterContentScripts = async () => { throw new Error("no script with ID 'x'"); };
        out.stillThere = await outcome(SPK.sites.sync({ origins: [] }));
        s.unregisterContentScripts = real.unregister;
        await SPK.sites.sync({ origins: [] });
        s.registerContentScripts = async (l) => { await real.register.call(s, l); throw new Error("script already exists"); };
        out.addedAnyway = await outcome(SPK.sites.sync({ origins: site }));
        s.registerContentScripts = real.register;
        await SPK.sites.sync({ origins: [] });
        s.registerContentScripts = async () => { throw new Error("some other failure"); };
        out.notAdded = await outcome(SPK.sites.sync({ origins: site }));
      } finally {
        s.unregisterContentScripts = real.unregister;
        s.registerContentScripts = real.register;
        await SPK.sites.sync({ origins: [] });
      }
      return out;
    });
    check(faked.goneAnyway === "ok" && faked.addedAnyway === "ok", `an error is ignored when the script is gone or added anyway: ${JSON.stringify(faked)}`);
    check(faked.stillThere.startsWith("error") && faked.notAdded.startsWith("error"), `an error is reported when the script wasn't removed or added: ${JSON.stringify(faked)}`);
    await opt.fill("#siteInput", "docs.google.com");
    await opt.click("#siteAdd");
    check((await opt.textContent("#siteMsg")).includes("already works"), "adding a built-in site explains it already works");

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

    // --- Content scripts on a real CodeMirror 6 editor (Overleaf adapter) -------
    const bundle = codemirrorBundle();
    await ctx.route("https://www.overleaf.com/**", (r) =>
      r.request().url().endsWith("/cm-bundle.js")
        ? r.fulfill({ contentType: "text/javascript", body: bundle })
        : r.fulfill({ contentType: "text/html", body: FAKE_OVERLEAF })
    );
    const ol = await ctx.newPage();
    watch(ol, "overleaf");
    const olLogs = [];
    ol.on("console", (m) => m.text().includes("[sparkles]") && olLogs.push(m.text()));
    await ol.goto("https://www.overleaf.com/project/fake");
    await wait(800);
    check(olLogs.some((l) => l.includes("listening for Overleaf editor keys")), "Overleaf adapter starts on a project page");

    await ol.click(".cm-content");
    await ol.keyboard.type("\\section{Intro}", { delay: 40 });
    await wait(100);
    check(await ol.evaluate(() => !!document.querySelector("canvas[data-sparkles]")), "typing in CodeMirror creates the overlay canvas");
    check(olLogs.some((l) => l.includes("caret source: cursor element")), "caret is read from CodeMirror's drawn cursor");
    await ol.keyboard.press("Enter");
    await wait(300);
    check(olLogs.some((l) => l.includes("celebrate big")), "Enter after text celebrates in CodeMirror");

    await wait(1700); // past the Enter cooldown, so a miss below is the empty-line rule
    let mark = olLogs.length;
    await ol.keyboard.press("Enter");
    await wait(300);
    check(olLogs.slice(mark).some((l) => l.includes("enter") && l.includes("emptyLine: true")) &&
      !olLogs.slice(mark).some((l) => l.includes("celebrate")), "Enter on an empty line does not celebrate");

    await ol.keyboard.type("a long sentence that keeps going until CodeMirror has to wrap it onto the next line", { delay: 15 });
    await wait(300);
    check(olLogs.some((l) => l.includes("celebrate small")), "a soft-wrapped line celebrates (small)");

    await ol.keyboard.press("Enter");
    await wait(1700);
    await ol.keyboard.type("sparkle", { delay: 40 });
    await wait(300);
    const tooltip = await ol.evaluate(() => !!document.querySelector(".cm-tooltip-autocomplete"));
    mark = olLogs.length;
    await ol.keyboard.press("Enter");
    await wait(300);
    const caretMovedDown = olLogs.slice(mark).some((l) => l.includes("movedDown: true"));
    check(tooltip && caretMovedDown && !olLogs.slice(mark).some((l) => l.includes("celebrate")),
      "Enter that accepts a multi-line autocomplete snippet does not celebrate");

    // Overleaf tiers: after a recent celebration a short line gets the small one; a longer
    // line still gets the big one (once the 4 s Overleaf cooldown has passed).
    await wait(4200);
    mark = olLogs.length;
    await ol.keyboard.type("\\item x", { delay: 30 });
    await ol.keyboard.press("Enter");
    await wait(300);
    check(olLogs.slice(mark).some((l) => l.includes("celebrate small")), "Overleaf: Enter after a short line gets the small celebration");
    await wait(4200);
    mark = olLogs.length;
    await ol.keyboard.type("a longer line of LaTeX text here", { delay: 15 });
    await ol.keyboard.press("Enter");
    await wait(300);
    check(olLogs.slice(mark).some((l) => l.includes("celebrate big")), "Overleaf: Enter after a longer line gets the big celebration");
    mark = olLogs.length;
    await ol.keyboard.type("too soon", { delay: 15 });
    await ol.keyboard.press("Enter");
    await wait(300);
    check(!olLogs.slice(mark).some((l) => l.includes("celebrate")), "Overleaf: Enter within the 4 s cooldown doesn't celebrate");

    // Compiles: the one on opening the project stays quiet; one the user starts celebrates;
    // one with errors doesn't.
    check(olLogs.some((l) => l.includes("compile finished")) && !olLogs.some((l) => l.includes("compiled!") ), "the compile on opening a project was seen");
    const openCompile = olLogs.filter((l) => l.includes("compile started"));
    check(openCompile.length >= 1 && openCompile[0].includes("byUser: false"), `the compile on opening a project isn't counted as the user's: ${openCompile[0]}`);
    mark = olLogs.length;
    await ol.click(".cm-content");
    await ol.keyboard.press("ControlOrMeta+s");
    await wait(1800);
    check(olLogs.slice(mark).some((l) => l.includes("compile started") && l.includes("byUser: true")) &&
      olLogs.slice(mark).some((l) => l.includes("celebrate big")), "a successful compile started with Ctrl/Cmd+S celebrates");
    await ol.evaluate(() => setCompileErrors(true));
    mark = olLogs.length;
    await ol.click("#recompile");
    await wait(1800);
    check(olLogs.slice(mark).some((l) => l.includes("compile finished")) && !olLogs.slice(mark).some((l) => l.includes("celebrate big")),
      "a compile with errors doesn't celebrate");
    await ol.evaluate(() => setCompileErrors(false));
    mark = olLogs.length;
    await ol.click("#recompile");
    await wait(1800);
    check(olLogs.slice(mark).some((l) => l.includes("celebrate big")), "a successful compile started with the Recompile button celebrates");

    mark = olLogs.length;
    await ol.click("#search");
    await ol.keyboard.type("find me", { delay: 30 });
    await ol.keyboard.press("Enter");
    await wait(300);
    check(!olLogs.slice(mark).some((l) => l.includes("enter") || l.includes("celebrate")), "keys outside the editor (e.g. a search box) are ignored");
    await ol.close();

    // A script registered from the settings page (as "Add" does) must actually run. Uses a
    // path on overleaf.com that the manifest doesn't cover, so only the registration can inject.
    await opt.evaluate((js) => chrome.scripting.registerContentScripts([
      { id: "e2e-registered", matches: ["https://www.overleaf.com/registered/*"], js, runAt: "document_idle" },
    ]), await opt.evaluate(() => [...SPK.sites.JS]));
    const reg = await ctx.newPage();
    const regLogs = [];
    reg.on("console", (m) => m.text().includes("[sparkles]") && regLogs.push(m.text()));
    await reg.goto("https://www.overleaf.com/registered/fake");
    await wait(800);
    check(regLogs.some((l) => l.includes("listening for Overleaf editor keys")), "a script registered from the settings page runs on the page");
    await opt.evaluate(() => chrome.scripting.unregisterContentScripts({ ids: ["e2e-registered"] }));
    await reg.close();

    await pop.uncheck('[data-setting="enabled"]', { force: true });
    await wait(500);
    mark = logs.length;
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

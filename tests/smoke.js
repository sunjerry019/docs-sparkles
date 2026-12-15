// Headless smoke test: runs every effect against a fake canvas and checks for runtime errors,
// invalid values reaching the canvas, density caps, and the streak behaviour.
// Usage: node tests/smoke.js
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const root = path.join(__dirname, "..");
const failures = [];
const check = (ok, msg) => {
  if (!ok) failures.push(msg);
};

function load({ reducedMotion }) {
  const state = { raf: [], now: 0, bad: [] };
  const badNum = (v) => typeof v === "number" && !Number.isFinite(v);
  const badStr = (v) => typeof v === "string" && v.includes("NaN");
  const gradient = () => ({ addColorStop: (o, c) => (badNum(o) || badStr(c)) && state.bad.push(`stop ${o} ${c}`) });
  const ctx = new Proxy(
    {},
    {
      get(t, k) {
        if (k in t) return t[k];
        if (k === "createRadialGradient" || k === "createLinearGradient") return gradient;
        return (...args) => {
          if (args.some(badNum)) state.bad.push(`${String(k)}(${args.join(", ")})`);
        };
      },
      set(t, k, v) {
        if (badNum(v) || badStr(v)) state.bad.push(`${String(k)} = ${v}`);
        t[k] = v;
        return true;
      },
    }
  );
  const el = () => ({ style: {}, dataset: {}, setAttribute() {}, getContext: () => ctx, appendChild() {} });
  const sandbox = {
    console, Math, Object, Number, Array, String, JSON,
    performance: { now: () => state.now },
    requestAnimationFrame: (f) => state.raf.push(f),
    document: { createElement: el, documentElement: el(), addEventListener() {}, hidden: false, querySelectorAll: () => [], querySelector: () => null },
    innerWidth: 1280, innerHeight: 800, devicePixelRatio: 2,
    addEventListener() {},
    matchMedia: () => ({ matches: reducedMotion }),
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const f of ["src/config.js", "src/settings.js", "src/engine/random.js", "src/engine/particles.js", "src/engine/effects.js"]) {
    vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), sandbox, { filename: f });
  }
  const SPK = sandbox.SPK;
  SPK.config.debug = false;
  const engine = new SPK.Engine(SPK.config.maxParticles);
  const fx = new SPK.Effects(engine);
  const pump = (ms) => {
    for (let t = 0; t < ms; t += 16) {
      state.now += 16;
      const q = state.raf;
      state.raf = [];
      q.forEach((f) => f(state.now));
    }
  };
  return { SPK, engine, fx, pump, state };
}

const caret = { x: 400, y: 300, h: 19 };

for (const reducedMotion of [false, true]) {
  const label = reducedMotion ? "[reduced motion]" : "[normal]";
  console.log(label);
  const { SPK, engine, fx, pump, state } = load({ reducedMotion });
  const C = SPK.config;

  // Streak at different typing speeds, and the density cap.
  for (const [name, interval] of [["slow, 30 wpm", 400], ["steady, 50 wpm", 240], ["fast, 90 wpm", 130]]) {
    fx.heat = 0;
    engine.clear();
    let peak = 0;
    for (let i = 0; i < 100; i++) {
      fx.sparkle(caret);
      pump(interval);
      peak = Math.max(peak, engine.countTag("sparkle"));
    }
    console.log(`  ${name.padEnd(15)} heat after 100 chars: ${fx.currentHeat().toFixed(2)}  peak sparkles alive: ${peak}`);
    check(peak <= C.sparkle.maxAlive + C.streak.maxAliveBoost, `${label} ${name}: ${peak} sparkles alive exceeds the cap`);
  }

  // Held key: repeats must not build the streak.
  fx.heat = 0;
  for (let i = 0; i < 100; i++) {
    fx.sparkle(caret, { repeat: true });
    pump(33);
  }
  check(fx.currentHeat() === 0, `${label} held key built the streak`);

  fx.crumble(caret);
  pump(1000);

  // Every celebration variant at both sizes: runs, and the loop stops afterwards.
  for (const v of SPK.celebrationVariants) {
    for (const size of ["big", "small"]) {
      C.debugForceVariant = v;
      fx.celebrate(400, 300, size);
      const spawned = engine.live.length;
      pump(3000);
      check(engine.live.length === 0 && !engine.running, `${label} ${v}/${size} still animating after 3 s`);
      if (size === "big") console.log(`  ${v.padEnd(10)} big spawns ${spawned}`);
    }
  }
  C.debugForceVariant = null;

  // Random picks: never the same variant twice in a row.
  let prev = null;
  let repeats = 0;
  for (let i = 0; i < 1000; i++) {
    fx.celebrate(400, 300, i % 2 ? "big" : "small");
    if (fx.lastVariant === prev) repeats++;
    prev = fx.lastVariant;
    engine.clear();
  }
  check(repeats === 0, `${label} a variant repeated back-to-back ${repeats}×`);
  check(state.bad.length === 0, `${label} invalid canvas values: ${state.bad.slice(0, 3).join("; ")}`);
}

// Settings: validation and their effect on the engine.
{
  const { SPK, engine, fx, pump } = load({ reducedMotion: false });
  const S = SPK.settings;
  const C = SPK.config;
  check(!S.available, "settings should report no storage outside the extension");

  const junk = S.normalize({ intensity: 99, emitFrom: "sideways", palette: "nope", enabled: "yes", unknown: 1 });
  check(junk.intensity === S.INTENSITY_MAX && junk.emitFrom === "above" && junk.palette === "rotate" && junk.enabled === true && !("unknown" in junk),
    `normalize() did not sanitise input: ${JSON.stringify(junk)}`);

  S.apply(S.normalize({ intensity: 0.25, words: false, jackpot: false, streak: false, palette: "neon" }));
  let peak = 0;
  for (let i = 0; i < 100; i++) {
    fx.sparkle(caret);
    pump(130);
    peak = Math.max(peak, engine.countTag("sparkle"));
  }
  check(peak <= Math.round(C.sparkle.maxAlive * 0.25), `intensity 0.25: ${peak} sparkles alive`);
  check(fx.currentHeat() === 0, "streak off but heat built up");
  const picks = new Set();
  let texts = 0;
  for (let i = 0; i < 400; i++) {
    fx.celebrate(400, 300, "big");
    picks.add(fx.lastVariant);
    texts += engine.live.filter((p) => p.type === "text").length;
    engine.clear();
  }
  check(!picks.has("wordPop") && !picks.has("jackpot"), `words/jackpot off but picked: ${[...picks]}`);
  check(texts === 0, `words off but ${texts} words were spawned`);
  check(fx.palette().name === "neon", `palette lock ignored: ${fx.palette().name}`);
  console.log(`[settings] intensity 0.25 peak ${peak}, variants seen: ${[...picks].join(", ")}`);
}

// --- Your own Overleaf servers: address parsing and which grants count -----------
{
  const box = { URL };
  box.globalThis = box;
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(root, "src/sites.js"), "utf8"), box, { filename: "src/sites.js" });
  const { parse, customOrigins, JS } = box.SPK.sites;
  const ok = (input, origin) => check(parse(input).origin === origin, `parse(${JSON.stringify(input)}) = ${JSON.stringify(parse(input))}, want ${origin}`);
  ok("sharelatex.tum.de", "https://sharelatex.tum.de");
  ok("  https://sharelatex.tum.de/project/abc123  ", "https://sharelatex.tum.de");
  ok("http://overleaf.intranet.example:8080/", "http://overleaf.intranet.example"); // ports dropped: patterns can't have one
  ok("localhost:3000", "https://localhost");
  for (const bad of ["", "not a url", "*.tum.de", "ftp://files.example.org", "www.overleaf.com", "docs.google.com", "intranet"]) {
    check(parse(bad).error, `parse(${JSON.stringify(bad)}) should be rejected, got ${JSON.stringify(parse(bad))}`);
  }
  const got = customOrigins(["https://docs.google.com/document/*", "https://www.overleaf.com/project/*", "https://*/*", "http://*/*", "<all_urls>",
    "https://sharelatex.tum.de/*", "http://latex.example.org/*", "https://sharelatex.tum.de/*"]);
  check(JSON.stringify(got) === JSON.stringify(["http://latex.example.org", "https://sharelatex.tum.de"]), `customOrigins: ${JSON.stringify(got)}`);

  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  const overleafEntry = manifest.content_scripts.find((c) => c.matches.some((m) => m.includes("overleaf.com")));
  check(JS.every((f) => f.startsWith("/")), "sites.js JS paths must start with / (Firefox resolves them against the calling page)");
  check(JSON.stringify(JS.map((f) => f.slice(1))) === JSON.stringify(overleafEntry.js), "sites.js JS list differs from the manifest's Overleaf entry");
}

if (failures.length) {
  console.error("\nFAIL\n- " + failures.join("\n- "));
  process.exit(1);
}
console.log("\nOK");

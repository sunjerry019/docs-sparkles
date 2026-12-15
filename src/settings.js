// User settings: load/save the user's choices and map them onto SPK.config.
//
// Only choices that differ from DEFAULTS are stored (browser.storage.sync, key "settings"),
// so retuning a default later reaches users who never touched that setting.
// Without an extension storage API (playground, tests) everything stays at the defaults.
(() => {
  const SPK = globalThis.SPK;
  if (SPK.settings) return;

  const C = SPK.config;
  const api = globalThis.browser ?? globalThis.chrome;
  const storage = api && api.storage && api.storage.sync ? api.storage.sync : null;
  const KEY = "settings";

  // The user-facing choices. Each maps onto config in apply().
  const DEFAULTS = Object.freeze({
    enabled: true,
    intensity: 1, // 0.25 .. 2
    celebrateEnter: true,
    celebrateWrap: true,
    celebrateCompile: true,
    words: true,
    streak: true,
    jackpot: true,
    crumbs: true,
    emitFrom: "above", // "above" | "below"
    palette: "rotate", // "rotate" | a palette name from config.palettes
    debug: false,
  });

  const INTENSITY_MIN = 0.25;
  const INTENSITY_MAX = 2;

  // Values from config.js that settings switch between.
  const base = { jackpotChance: C.celebrate.jackpotChance };

  function normalize(raw) {
    const s = { ...DEFAULTS };
    if (raw && typeof raw === "object") {
      for (const k of Object.keys(DEFAULTS)) {
        if (typeof raw[k] === typeof DEFAULTS[k]) s[k] = raw[k];
      }
    }
    s.intensity = Math.min(INTENSITY_MAX, Math.max(INTENSITY_MIN, Number(s.intensity) || 1));
    if (s.emitFrom !== "below") s.emitFrom = "above";
    if (s.palette !== "rotate" && !C.palettes.some((p) => p.name === s.palette)) s.palette = "rotate";
    return s;
  }

  // Only the keys that differ from the defaults.
  function overrides(s) {
    const out = {};
    for (const k of Object.keys(DEFAULTS)) if (s[k] !== DEFAULTS[k]) out[k] = s[k];
    return out;
  }

  // Mutates SPK.config in place: effects and the adapter hold references to it.
  function apply(s) {
    C.enabled = s.enabled;
    C.intensity = s.intensity;
    C.celebrateOn.enter = s.celebrateEnter;
    C.celebrateOn.wrap = s.celebrateWrap;
    C.celebrateOn.compile = s.celebrateCompile;
    C.showWords = s.words;
    C.streak.enabled = s.streak;
    C.celebrate.jackpotChance = s.jackpot ? base.jackpotChance : 0;
    C.deleteSparkles = s.crumbs;
    C.sparkle.emitFrom = s.emitFrom;
    C.paletteLock = s.palette === "rotate" ? null : s.palette;
    C.debug = s.debug;
  }

  async function load() {
    if (!storage) return { ...DEFAULTS };
    try {
      const result = await storage.get(KEY);
      return normalize(result && result[KEY]);
    } catch (err) {
      console.warn("[sparkles] could not read settings:", err);
      return { ...DEFAULTS };
    }
  }

  async function save(partial) {
    const next = normalize({ ...(await load()), ...partial });
    if (storage) await storage.set({ [KEY]: overrides(next) });
    return next;
  }

  async function reset() {
    if (storage) await storage.remove(KEY);
    return { ...DEFAULTS };
  }

  function onChange(callback) {
    if (!storage) return;
    api.storage.onChanged.addListener((changes, area) => {
      if (area === "sync" && changes[KEY]) callback(normalize(changes[KEY].newValue));
    });
  }

  SPK.settings = { DEFAULTS, INTENSITY_MIN, INTENSITY_MAX, available: !!storage, normalize, apply, load, save, reset, onChange };
})();

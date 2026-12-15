// Wires the site's adapter to the effects. Loaded last.
// Each content-script entry loads exactly one adapter: Google Docs gets gdocs.js; overleaf.com
// and the user's own Overleaf domains get overleaf.js.
// Waits for the user's settings before drawing anything, so "off" really means off.
(async () => {
  if (window !== window.top) return;
  const SPK = globalThis.SPK;
  if (SPK.started) return;
  SPK.started = true;
  const C = SPK.config;

  SPK.settings.apply(await SPK.settings.load());

  // The overlay canvas is only created once there is something to draw.
  let engine = null;
  let fx = null;
  const effects = () => {
    if (!fx) {
      engine = new SPK.Engine(C.maxParticles);
      fx = new SPK.Effects(engine);
    }
    return fx;
  };

  SPK.settings.onChange((s) => {
    SPK.settings.apply(s);
    if (!C.enabled && engine) engine.clear();
    SPK.log("settings updated", s);
  });

  const attach = location.hostname === "docs.google.com" ? SPK.adapters.gdocs : SPK.adapters.overleaf;
  if (!attach) return SPK.log("no adapter for", location.hostname);

  attach({
    onType(kind, caret, info) {
      if (!C.enabled) return;
      if (kind === "char") effects().sparkle(caret, info);
      else if (kind === "delete" && C.deleteSparkles) effects().crumble(caret);
    },
    onLineDone(how, caret, info = {}) {
      if (!C.enabled || !C.celebrateOn[how === "enter" ? "enter" : "wrap"]) return;
      // Celebrate where the finished line ended, not where the new one starts.
      effects().celebrate(caret.x, caret.y + caret.h / 2, info.size || (how === "enter" ? "big" : "small"));
    },
    // Overleaf: a compile the user started has succeeded. `at` = { x, y } in viewport px.
    onCompiled(at, word) {
      if (!C.enabled || !C.celebrateOn.compile) return;
      effects().celebrate(at.x, at.y, "big", { word });
    },
  });

  SPK.log("ready", C.enabled ? "(on)" : "(off)");
})();

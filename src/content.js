// Wires the Google Docs adapter to the effects. Loaded last.
(() => {
  if (window !== window.top) return;
  const SPK = globalThis.SPK;
  if (SPK.started) return;
  SPK.started = true;

  const engine = new SPK.Engine(SPK.config.maxParticles);
  const fx = new SPK.Effects(engine);

  SPK.attachGDocs({
    onType(kind, caret) {
      const y = caret.y + caret.h / 2;
      if (kind === "char") fx.sparkle(caret.x, y, caret.h);
      else if (kind === "delete" && SPK.config.deleteSparkles) fx.crumble(caret.x, y);
    },
    onLineDone(how, caret) {
      // Celebrate where the finished line ended, not where the new one starts.
      fx.celebrate(caret.x, caret.y + caret.h / 2, how === "enter" ? "big" : "small");
    },
  });

  SPK.log("ready");
})();

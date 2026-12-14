// Settings page: binds the form and runs a small live preview with the real engine.
(async () => {
  const SPK = globalThis.SPK;
  const C = SPK.config;
  SPK.started = true;

  if (!SPK.settings.available) document.getElementById("noStorage").hidden = false;

  // Palette choices come from config.js.
  const paletteSel = document.getElementById("palette");
  for (const p of C.palettes) paletteSel.add(new Option(p.name[0].toUpperCase() + p.name.slice(1), p.name));

  const ui = await SPK.bindSettings(document.querySelector("main"));
  document.getElementById("reset").addEventListener("click", () => ui.reset());

  // --- Preview ---------------------------------------------------------------
  let fx = null;
  const effects = () => (fx ??= new SPK.Effects(new SPK.Engine(C.maxParticles)));

  const sample = document.getElementById("sample");
  const fullText = sample.textContent;

  // The caret sits right after the sample text.
  function caret() {
    const r = document.querySelector(".sample .caret").getBoundingClientRect();
    return { x: r.left, y: r.top, h: r.height };
  }

  let typing = null;
  document.getElementById("previewType").addEventListener("click", () => {
    clearInterval(typing);
    sample.textContent = "";
    let i = 0;
    typing = setInterval(() => {
      sample.textContent = fullText.slice(0, ++i);
      effects().sparkle(caret());
      if (i >= fullText.length) {
        clearInterval(typing);
        setTimeout(() => {
          if (C.celebrateOn.enter) celebrate();
        }, 250);
      }
    }, 110);
  });

  function celebrate() {
    const c = caret();
    effects().celebrate(c.x, c.y + c.h / 2, "big");
  }
  document.getElementById("previewCelebrate").addEventListener("click", celebrate);
})();

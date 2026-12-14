// Playground: drives the real engine/effects from src/ without Google Docs or the extension.
(() => {
  const SPK = globalThis.SPK;
  const C = SPK.config;
  SPK.started = true;
  C.debug = true;

  const $ = (id) => document.getElementById(id);
  const paper = $("paper");
  const nowEl = $("now");
  const logEl = $("log");

  // --- Log panel: mirror SPK.log -----------------------------------------
  const consoleLog = SPK.log;
  SPK.log = (...args) => {
    consoleLog(...args);
    const li = document.createElement("li");
    li.textContent = args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ");
    logEl.prepend(li);
    while (logEl.children.length > 60) logEl.lastChild.remove();
  };

  const engine = new SPK.Engine(C.maxParticles);
  const fx = new SPK.Effects(engine);

  // --- Caret in the practice paper ---------------------------------------
  function readCaret() {
    const sel = window.getSelection();
    if (!sel.rangeCount || !paper.contains(sel.focusNode)) return null;
    const range = sel.getRangeAt(0).cloneRange();
    range.collapse(false);
    let r = range.getClientRects()[0];
    if (!r || r.height === 0) {
      // Empty line: measure its block element instead.
      const node = sel.focusNode.nodeType === 1 ? sel.focusNode : sel.focusNode.parentElement;
      const box = node.getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(node).lineHeight) || 22;
      r = { left: box.left + parseFloat(getComputedStyle(node).paddingLeft || 0), top: box.top, height: lh };
    }
    return { x: r.left, y: r.top, h: r.height };
  }

  function classify(e) {
    if (e.isComposing || e.key === "Dead" || e.key === "Process") return null;
    if (e.metaKey || (e.ctrlKey && !e.altKey)) return null;
    if (e.key === "Enter") return "enter";
    if (e.key === "Backspace" || e.key === "Delete") return "delete";
    if ([...e.key].length === 1) return "char";
    return null;
  }

  // Same rules as src/adapters/gdocs.js, applied to a normal contenteditable.
  let lastEnterAt = 0;
  let lastWrapAt = 0;
  paper.addEventListener(
    "keydown",
    (e) => {
      const kind = classify(e);
      if (!kind) return;
      const before = readCaret();
      const beforeScroll = paper.parentElement.scrollTop;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const after = readCaret();
          if (!after) return;
          if (kind === "char") fx.sparkle(after, { repeat: e.repeat });
          else if (kind === "delete" && C.deleteSparkles) fx.crumble(after);
          if (!before || kind === "delete") return;
          const h = after.h || 20;
          const dy = after.y + paper.parentElement.scrollTop - (before.y + beforeScroll);
          const dx = after.x - before.x;
          const movedDown = dy > C.lineDone.minDropRatio * h;
          const now = performance.now();
          if (kind === "enter") {
            const emptyLine = Math.abs(dx) <= C.lineDone.emptyLineXTolerancePx;
            if (movedDown && !emptyLine && !e.repeat && now - lastEnterAt > C.lineDone.enterCooldownMs) {
              lastEnterAt = now;
              celebrate("big", before);
            }
          } else if (movedDown && dx < -C.lineDone.wrapMinLeftJumpRatio * h && now - lastWrapAt > C.lineDone.wrapCooldownMs) {
            lastWrapAt = now;
            celebrate("small", before);
          }
        })
      );
    },
    true
  );

  // --- Celebrations --------------------------------------------------------
  // Buttons play at the end of the last line of text (where an Enter would celebrate).
  function target() {
    const blocks = [...paper.querySelectorAll("p, div")].filter((el) => el.textContent.trim());
    const last = blocks[blocks.length - 1];
    if (last) {
      // Measure the last character itself: browsers disagree on rects for a collapsed range at a block's end.
      const walker = document.createTreeWalker(last, NodeFilter.SHOW_TEXT);
      let text = null;
      for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.length) text = n;
      if (text) {
        const range = document.createRange();
        range.setStart(text, text.length - 1);
        range.setEnd(text, text.length);
        const rects = range.getClientRects();
        const r = rects[rects.length - 1];
        if (r) return { x: r.right, y: r.top + r.height / 2, bottom: r.bottom };
      }
    }
    const r = paper.getBoundingClientRect();
    return { x: r.left + r.width * 0.55, y: Math.min(window.innerHeight * 0.45, r.top + 260) };
  }

  const size = () => document.querySelector('input[name="size"]:checked').value;

  function celebrate(sz, caret, forced = null) {
    const at = caret ? { x: caret.x, y: caret.y + caret.h / 2 } : target();
    const prev = C.debugForceVariant;
    if (forced) C.debugForceVariant = forced;
    fx.celebrate(at.x, at.y, sz);
    C.debugForceVariant = prev;
    showNow(`${fx.lastVariant} · ${sz === "big" ? "Enter" : "wrap"}`);
  }

  let nowTimer = null;
  function showNow(text) {
    nowEl.textContent = text;
    document.querySelectorAll("#variants button").forEach((b) => b.classList.toggle("playing", b.dataset.variant === fx.lastVariant));
    clearTimeout(nowTimer);
    nowTimer = setTimeout(() => document.querySelectorAll("#variants button").forEach((b) => b.classList.remove("playing")), 1200);
  }

  const variantsEl = $("variants");
  for (const name of SPK.celebrationVariants) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = name;
    b.dataset.variant = name;
    b.addEventListener("click", () => celebrate(size(), null, name));
    variantsEl.appendChild(b);
  }
  $("random").addEventListener("click", () => celebrate(size(), null));

  let autoTimer = null;
  $("autoplay").addEventListener("click", (e) => {
    const btn = e.currentTarget;
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
      btn.setAttribute("aria-pressed", "false");
      return;
    }
    btn.setAttribute("aria-pressed", "true");
    let i = 0;
    const step = () => {
      celebrate(size(), null, SPK.celebrationVariants[i % SPK.celebrationVariants.length]);
      i++;
    };
    step();
    autoTimer = setInterval(step, 2400);
  });

  // --- Simulated typing ----------------------------------------------------
  let simTimer = null;
  $("simulate").addEventListener("click", (e) => {
    const btn = e.currentTarget;
    if (simTimer) return stopSim(btn);
    btn.setAttribute("aria-pressed", "true");
    const r = paper.getBoundingClientRect();
    const left = r.left + 96;
    const right = r.right - 96;
    const lineH = 22;
    let x = left;
    // Start two lines below the existing text so the simulation doesn't write over it.
    const end = target();
    let y = (end.bottom ?? r.top + 72) + lineH * 2;
    let line = 0;
    const lines = 4;
    const interval = 60000 / (Number($("wpm").value) * 5);
    simTimer = setInterval(() => {
      fx.sparkle({ x, y, h: 19 });
      x += 7 + Math.random() * 2;
      if (x > right) {
        line++;
        if (line >= lines) {
          celebrate("big", { x, y, h: 19 });
          return stopSim(btn);
        }
        celebrate("small", { x, y, h: 19 });
        x = left;
        y += lineH;
      }
    }, interval);
  });
  function stopSim(btn) {
    clearInterval(simTimer);
    simTimer = null;
    btn.setAttribute("aria-pressed", "false");
  }

  // --- Streak heat ---------------------------------------------------------
  const heatSlider = $("heat");
  const holdHeat = $("holdHeat");
  heatSlider.addEventListener("input", () => {
    fx.heat = heatSlider.value / 100;
    fx.lastCharAt = performance.now();
  });

  // --- Look ----------------------------------------------------------------
  const paletteSel = $("palette");
  C.palettes.forEach((p, i) => paletteSel.add(new Option(p.name, String(i))));
  paletteSel.addEventListener("change", () => {
    fx.paletteIndex = Number(paletteSel.value);
  });

  document.querySelector(`input[name="emit"][value="${C.sparkle.emitFrom === "below" ? "below" : "above"}"]`).checked = true;
  document.querySelectorAll('input[name="emit"]').forEach((el) =>
    el.addEventListener("change", () => {
      C.sparkle.emitFrom = el.value;
    })
  );

  const reduced = $("reduced");
  reduced.checked = fx.reducedMotion.matches;
  reduced.addEventListener("change", () => {
    fx.reducedMotion = { matches: reduced.checked };
  });

  const crumble = $("crumble");
  crumble.checked = C.deleteSparkles;
  crumble.addEventListener("change", () => {
    C.deleteSparkles = crumble.checked;
  });

  // --- Live readouts -------------------------------------------------------
  setInterval(() => {
    if (holdHeat.checked) {
      fx.heat = heatSlider.value / 100;
      fx.lastCharAt = performance.now();
    }
    const heat = Math.round(fx.currentHeat() * 100);
    $("heatValue").textContent = `${heat}%`;
    if (!holdHeat.checked && document.activeElement !== heatSlider) heatSlider.value = String(heat);
    $("alive").textContent = `${engine.live.length} particles alive · ${engine.countTag("sparkle")} typing sparkles`;
    if (document.activeElement !== paletteSel) paletteSel.value = String(fx.paletteIndex);
  }, 100);

  // Put the caret at the end of the empty last line so typing works immediately.
  const lastP = paper.lastElementChild;
  const range = document.createRange();
  range.selectNodeContents(lastP);
  range.collapse(false);
  paper.focus();
  window.getSelection().removeAllRanges();
  window.getSelection().addRange(range);
  showNow("Pick a celebration, or start typing");
})();

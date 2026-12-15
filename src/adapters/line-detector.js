// Shared by every site adapter: turns a keydown plus two caret readings into
// onType / onLineDone events. The adapter only supplies how to read the caret and
// which element scrolls; it decides which keydowns to pass in.
//
//   const onKeydown = SPK.createLineDetector({ readCaret, scrollTop, handlers, isEnterAllowed? });
//   someTarget.addEventListener("keydown", onKeydown, true);
//
// readCaret() -> { x, y, h } in viewport pixels, or null
// scrollTop(e) -> current scroll offset of the editor's scroll container (e = the keydown)
// handlers.onType(kind, caret, { repeat })  kind: "char" | "enter" | "delete"
// handlers.onLineDone(how, caretBefore, { size })  how: "enter" | "wrap"; size: "big" | "small"
// isEnterAllowed() -> false to skip celebrating this Enter (e.g. it accepted an autocomplete)
// site -> optional per-site config (config.sites.<name>): `lineDone` overrides and `enterTiers`
//
// Never reads or stores typed text: only the kind of key and the caret position.
(() => {
  const SPK = globalThis.SPK;
  if (SPK.createLineDetector) return;
  const C = SPK.config;

  function classify(e) {
    if (e.isComposing || e.key === "Dead" || e.key === "Process") return null;
    // Option/Alt types real characters on macOS (and AltGr elsewhere), so only Meta and plain Ctrl are shortcuts.
    if (e.metaKey || (e.ctrlKey && !e.altKey)) return null;
    if (e.key === "Enter") return "enter";
    if (e.key === "Backspace" || e.key === "Delete") return "delete";
    if ([...e.key].length === 1) return "char";
    return null;
  }

  // Remembers whichever element scrolled last, so caret movement can be measured in
  // document space rather than viewport space. `fallback` finds the editor's scroller
  // before anything has scrolled.
  function trackScroll(fallback) {
    let scrollEl = null;
    document.addEventListener(
      "scroll",
      (e) => {
        scrollEl = e.target === document ? document.scrollingElement : e.target;
      },
      { capture: true, passive: true }
    );
    return () => {
      if (!scrollEl || !scrollEl.isConnected) scrollEl = fallback() || document.scrollingElement;
      return scrollEl ? scrollEl.scrollTop : 0;
    };
  }

  function createLineDetector({ readCaret, scrollTop, handlers, isEnterAllowed = () => true, site = null }) {
    // -Infinity, not 0: performance.now() starts at page load, so 0 would put the first
    // seconds after opening a document inside the cooldown.
    let lastEnterAt = -Infinity;
    let lastWrapAt = -Infinity;
    let lastCelebrationAt = -Infinity;
    let loggedTiming = false;
    // Read on every key so config changes apply live.
    const rules = () => (site && site.lineDone ? { ...C.lineDone, ...site.lineDone } : C.lineDone);

    // Enter is "big" unless the site has tiers, the line was short, and something
    // celebrated recently.
    function enterSize(dx, h, now) {
      const tiers = site && site.enterTiers;
      if (!tiers) return { size: "big" };
      const short = -dx < tiers.shortLineRatio * h;
      const quiet = now - lastCelebrationAt > tiers.quietMs;
      return { size: short && !quiet ? "small" : "big", short, quiet };
    }

    return function onKeydown(e) {
      const kind = classify(e);
      if (!kind) return;

      // Sample "before" now: adapters listen in the capture phase, before the editor handles the key.
      const before = readCaret();
      const beforeScroll = scrollTop(e);
      const enterAllowed = kind === "enter" ? isEnterAllowed() : true;

      // Editors move the caret after processing the key; read it a couple of frames later.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const after = readCaret();
          if (!after) return;
          handlers.onType(kind, after, { repeat: e.repeat });

          if (!before || kind === "delete") return;
          const h = after.h || 16;
          const dy = after.y + scrollTop(e) - (before.y + beforeScroll);
          const dx = after.x - before.x;
          const R = rules();
          const movedDown = dy > R.minDropRatio * h;
          const now = performance.now();

          if (C.debug && !loggedTiming) {
            loggedTiming = true;
            SPK.log("timing check (before should differ from after for a char):", { before, after });
          }

          if (kind === "enter") {
            const emptyLine = Math.abs(dx) <= R.emptyLineXTolerancePx;
            const ok = movedDown && !emptyLine && !e.repeat && enterAllowed && now - lastEnterAt > R.enterCooldownMs;
            const tier = ok ? enterSize(dx, h, now) : {};
            SPK.log("enter", { dx: Math.round(dx), dy: Math.round(dy), h: Math.round(h), movedDown, emptyLine, repeat: e.repeat, enterAllowed, celebrate: ok, ...tier });
            if (ok) {
              lastEnterAt = now;
              lastCelebrationAt = now;
              handlers.onLineDone("enter", before, { size: tier.size });
            }
          } else if (kind === "char" && movedDown) {
            const jumpedLeft = dx < -R.wrapMinLeftJumpRatio * h;
            const ok = jumpedLeft && now - lastWrapAt > R.wrapCooldownMs;
            SPK.log("wrap?", { dx: Math.round(dx), dy: Math.round(dy), h: Math.round(h), jumpedLeft, celebrate: ok });
            if (ok) {
              lastWrapAt = now;
              lastCelebrationAt = now;
              handlers.onLineDone("wrap", before, { size: "small" });
            }
          }
        })
      );
    };
  }

  SPK.createLineDetector = createLineDetector;
  SPK.trackScroll = trackScroll;
  SPK.classifyKey = classify;
})();

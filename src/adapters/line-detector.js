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
// handlers.onLineDone(how, caretBefore)     how:  "enter" | "wrap"
// isEnterAllowed() -> false to skip celebrating this Enter (e.g. it accepted an autocomplete)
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

  function createLineDetector({ readCaret, scrollTop, handlers, isEnterAllowed = () => true }) {
    let lastEnterAt = 0;
    let lastWrapAt = 0;
    let loggedTiming = false;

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
          const movedDown = dy > C.lineDone.minDropRatio * h;
          const now = performance.now();

          if (C.debug && !loggedTiming) {
            loggedTiming = true;
            SPK.log("timing check (before should differ from after for a char):", { before, after });
          }

          if (kind === "enter") {
            const emptyLine = Math.abs(dx) <= C.lineDone.emptyLineXTolerancePx;
            const ok = movedDown && !emptyLine && !e.repeat && enterAllowed && now - lastEnterAt > C.lineDone.enterCooldownMs;
            SPK.log("enter", { dx: Math.round(dx), dy: Math.round(dy), h: Math.round(h), movedDown, emptyLine, repeat: e.repeat, enterAllowed, celebrate: ok });
            if (ok) {
              lastEnterAt = now;
              handlers.onLineDone("enter", before);
            }
          } else if (kind === "char" && movedDown) {
            const jumpedLeft = dx < -C.lineDone.wrapMinLeftJumpRatio * h;
            const ok = jumpedLeft && now - lastWrapAt > C.lineDone.wrapCooldownMs;
            SPK.log("wrap?", { dx: Math.round(dx), dy: Math.round(dy), h: Math.round(h), jumpedLeft, celebrate: ok });
            if (ok) {
              lastWrapAt = now;
              handlers.onLineDone("wrap", before);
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

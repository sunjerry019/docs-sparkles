// Google Docs adapter: the only file that knows about Docs' DOM.
//
// Verified in Firefox (spike, 2026-12-14):
//  - Keys go to a hidden same-origin iframe `.docs-texteventtarget-iframe`
//    (src="javascript:undefined"); its key events do NOT reach the top document.
//  - The caret is a real DOM element `.kix-cursor-caret` in the top document.
//
// Emits:
//  onType(kind, caret, { repeat })  kind: "char" | "enter" | "delete"; repeat = key held down
//  onLineDone(how, caretBefore)     how:  "enter" | "wrap"
// caret = { x, y, h } in viewport pixels. Never reads or stores typed text.
(() => {
  const SPK = globalThis.SPK;
  if (SPK.attachGDocs) return;

  const C = SPK.config;
  const IFRAME_SELECTOR = ".docs-texteventtarget-iframe";
  const CARET_SELECTOR = ".kix-cursor-caret";

  function classify(e) {
    if (e.isComposing || e.key === "Dead" || e.key === "Process") return null;
    // Option/Alt types real characters on macOS (and AltGr elsewhere), so only Meta and plain Ctrl are shortcuts.
    if (e.metaKey || (e.ctrlKey && !e.altKey)) return null;
    if (e.key === "Enter") return "enter";
    if (e.key === "Backspace" || e.key === "Delete") return "delete";
    if ([...e.key].length === 1) return "char";
    return null;
  }

  // --- Caret ---------------------------------------------------------------
  let caretEl = null;
  let lastCaret = null;

  // With collaborators present there are several carets: collaborator carets carry a
  // visible name flag, ours doesn't. Checked with a second window (2026-12-14): sparkles
  // followed only our own caret.
  function pickOwnCaret() {
    const visible = [...document.querySelectorAll(CARET_SELECTOR)].filter((el) => el.getBoundingClientRect().height > 0);
    if (visible.length <= 1) return visible[0] || null;
    const own = visible.find((el) => {
      const cursor = el.closest(".kix-cursor");
      const name = cursor && cursor.querySelector(".kix-cursor-name");
      return !name || !name.textContent.trim();
    });
    return own || visible[0];
  }

  function readCaret() {
    if (!caretEl || !caretEl.isConnected) caretEl = pickOwnCaret();
    let r = caretEl ? caretEl.getBoundingClientRect() : null;
    if (!r || r.height === 0) {
      caretEl = pickOwnCaret();
      r = caretEl ? caretEl.getBoundingClientRect() : null;
    }
    if (!r || r.height === 0) return lastCaret;
    lastCaret = { x: r.left, y: r.top, h: r.height };
    return lastCaret;
  }

  // --- Scroll tracking ------------------------------------------------------
  // Docs scrolls an inner container, not the window. Remember whichever element scrolled
  // last so caret movement can be measured in document space, not viewport space.
  let scrollEl = null;
  document.addEventListener(
    "scroll",
    (e) => {
      scrollEl = e.target === document ? document.scrollingElement : e.target;
    },
    { capture: true, passive: true }
  );
  const scrollTop = () => {
    if (!scrollEl) scrollEl = document.querySelector(".kix-appview-editor") || document.scrollingElement;
    return scrollEl ? scrollEl.scrollTop : 0;
  };

  function attachGDocs(handlers) {
    let lastEnterAt = 0;
    let lastWrapAt = 0;
    let loggedTiming = false;

    function onKeydown(e) {
      const kind = classify(e);
      if (!kind) return;

      // Sample "before" now: our capture listener runs before Docs handles the key.
      const before = readCaret();
      const beforeScroll = scrollTop();

      // Docs moves the caret after processing the key; read it a couple of frames later.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const after = readCaret();
          if (!after) return;
          handlers.onType(kind, after, { repeat: e.repeat });

          if (!before || kind === "delete") return;
          const h = after.h || 16;
          const dy = after.y + scrollTop() - (before.y + beforeScroll);
          const dx = after.x - before.x;
          const movedDown = dy > C.lineDone.minDropRatio * h;
          const now = performance.now();

          if (C.debug && !loggedTiming) {
            loggedTiming = true;
            SPK.log("timing check (before should differ from after for a char):", { before, after });
          }

          if (kind === "enter") {
            const emptyLine = Math.abs(dx) <= C.lineDone.emptyLineXTolerancePx;
            const ok = movedDown && !emptyLine && !e.repeat && now - lastEnterAt > C.lineDone.enterCooldownMs;
            SPK.log("enter", { dx: Math.round(dx), dy: Math.round(dy), h: Math.round(h), movedDown, emptyLine, repeat: e.repeat, celebrate: ok });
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
    }

    // --- Attach to the hidden text-event iframe -------------------------------
    let attachedIframe = null;

    function attach(iframe) {
      let doc;
      try {
        doc = iframe.contentDocument;
      } catch (err) {
        SPK.log("cannot access text-event iframe:", err.message);
        return false;
      }
      if (!doc) return false;
      doc.addEventListener("keydown", onKeydown, true);
      attachedIframe = iframe;
      SPK.log("attached to text-event iframe");
      // If Docs swaps the iframe's document, attach to the new one.
      iframe.addEventListener("load", () => {
        if (iframe.contentDocument) iframe.contentDocument.addEventListener("keydown", onKeydown, true);
      });
      return true;
    }

    let observer = null;
    function scan() {
      const iframe = document.querySelector(IFRAME_SELECTOR);
      if (iframe && iframe !== attachedIframe && attach(iframe) && observer) {
        observer.disconnect();
        observer = null;
      }
    }
    function watch() {
      scan();
      if (attachedIframe) return;
      observer = new MutationObserver(scan);
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }

    watch();
    // Cheap safety net in case Docs replaces the iframe element itself.
    setInterval(() => {
      if (attachedIframe && !attachedIframe.isConnected) {
        SPK.log("text-event iframe was replaced; re-attaching");
        attachedIframe = null;
        watch();
      }
    }, 5000);
  }

  SPK.attachGDocs = attachGDocs;
})();

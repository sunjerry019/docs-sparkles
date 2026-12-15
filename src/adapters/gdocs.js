// Google Docs adapter: the only file that knows about Docs' DOM.
//
// Verified in Firefox (spike, 2026-12-14):
//  - Keys go to a hidden same-origin iframe `.docs-texteventtarget-iframe`
//    (src="javascript:undefined"); its key events do NOT reach the top document.
//  - The caret is a real DOM element `.kix-cursor-caret` in the top document.
//
// Supplies key capture, the caret and the scroll container; line detection lives in
// line-detector.js. Never reads or stores typed text.
(() => {
  const SPK = globalThis.SPK;
  SPK.adapters = SPK.adapters || {};
  if (SPK.adapters.gdocs) return;

  const IFRAME_SELECTOR = ".docs-texteventtarget-iframe";
  const CARET_SELECTOR = ".kix-cursor-caret";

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

  // Docs scrolls an inner container, not the window.
  const scrollTop = SPK.trackScroll(() => document.querySelector(".kix-appview-editor"));

  function attachGDocs(handlers) {
    const onKeydown = SPK.createLineDetector({ readCaret, scrollTop, handlers });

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

  SPK.adapters.gdocs = attachGDocs;
})();

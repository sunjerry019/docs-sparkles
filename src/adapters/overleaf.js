// Overleaf adapter (CodeMirror 6 editor), for overleaf.com and self-hosted Overleaf.
//
// From Overleaf's source (services/web/frontend/js/features/source-editor, checked
// 2026-12-15), not yet confirmed in a live editor:
//  - The editor is CodeMirror 6: a contenteditable `.cm-content` in the top document,
//    so key events reach a normal document listener. No iframe.
//  - Overleaf draws its own caret (extensions/draw-selection.ts) as
//    `.cm-cursor.cm-cursor-primary` inside `.cm-cursorLayer`; the native caret is hidden.
//  - Collaborators' cursors are separate `.ol-cm-cursorHighlight` elements, never `.cm-cursor-primary`.
//  - The scroll container is `.cm-scroller`.
//  - Autocomplete uses CodeMirror's `.cm-tooltip-autocomplete`; Enter there accepts a
//    suggestion instead of finishing a line.
//
// If the drawn caret is missing (e.g. vim normal mode draws its own block cursor), it
// falls back to the selection's position. Never reads or stores typed text.
(() => {
  const SPK = globalThis.SPK;
  SPK.adapters = SPK.adapters || {};
  if (SPK.adapters.overleaf) return;

  const C = SPK.config;
  const CONTENT = ".cm-content";
  const PRIMARY_CARET = ".cm-cursor-primary";

  let lastCaret = null;
  let lastSource = null;

  function rectFromCaretEl() {
    // Usually one element; take the last piece if CodeMirror split it.
    const els = document.querySelectorAll(PRIMARY_CARET);
    for (let i = els.length - 1; i >= 0; i--) {
      const r = els[i].getBoundingClientRect();
      if (r.height > 0) return r;
    }
    return null;
  }

  // Position only: the selection's bounding box, never its text.
  function rectFromSelection() {
    const sel = document.getSelection();
    if (!sel || !sel.rangeCount || !sel.focusNode) return null;
    const host = sel.focusNode.nodeType === 1 ? sel.focusNode : sel.focusNode.parentElement;
    if (!host || !host.closest(CONTENT)) return null;
    const range = document.createRange();
    range.setStart(sel.focusNode, sel.focusOffset);
    range.collapse(true);
    const rects = range.getClientRects();
    if (rects.length && rects[0].height > 0) return rects[0];
    // A collapsed range can have no rects (e.g. on an empty line): use the line itself.
    const line = host.closest(".cm-line");
    const r = line && line.getBoundingClientRect();
    return r && r.height > 0 ? { left: r.left, top: r.top, height: r.height } : null;
  }

  function readCaret() {
    let r = rectFromCaretEl();
    let source = "cursor element";
    if (!r) {
      r = rectFromSelection();
      source = "selection";
    }
    if (source !== lastSource && r) {
      lastSource = source;
      SPK.log("caret source:", source);
    }
    if (!r) return lastCaret;
    lastCaret = { x: r.left, y: r.top, h: r.height };
    return lastCaret;
  }

  const scrollTop = SPK.trackScroll(() => document.querySelector(".cm-scroller"));

  const autocompleteOpen = () => !!document.querySelector(".cm-tooltip-autocomplete");

  // One line in the debug log saying which editor this page runs. Self-hosted Overleaf
  // can be older; if it shows Ace instead of CodeMirror, it needs a different adapter.
  function logInventory() {
    if (!C.debug) return;
    const has = (sel) => !!document.querySelector(sel);
    SPK.log("inventory:", {
      codemirror6: has(".cm-editor"),
      content: has(CONTENT),
      caretLayer: has(".cm-cursorLayer"),
      primaryCaret: has(PRIMARY_CARET),
      ace: has(".ace_editor"),
      vimOrEmacs: has(".cm-vimMode, .cm-fat-cursor") ? "vim-like cursor seen" : "no",
    });
  }

  function attachOverleaf(handlers) {
    const onKeydown = SPK.createLineDetector({
      readCaret,
      scrollTop,
      handlers,
      isEnterAllowed: () => !autocompleteOpen(),
    });

    // The editor is in the top document, so one capturing listener is enough. Only keys
    // aimed at the editor count: search, chat, comments and file renames are skipped.
    document.addEventListener(
      "keydown",
      (e) => {
        const t = e.target;
        if (t && t.closest && t.closest(CONTENT)) onKeydown(e);
      },
      true
    );

    SPK.log("listening for Overleaf editor keys");
    setTimeout(logInventory, 4000);
  }

  SPK.adapters.overleaf = attachOverleaf;
})();

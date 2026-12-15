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
//  - Compiling (features/pdf-preview): the Recompile button in `.compile-button-group` gets
//    `data-ol-loading="true"` / `.button-loading` while a compile runs. Afterwards the logs
//    button `.log-btn` shows a `.badge.bg-danger` when there are errors, and is disabled
//    when the compile failed outright.
//
// If the drawn caret is missing (e.g. vim normal mode draws its own block cursor), it
// falls back to the selection's position. Never reads or stores typed text.
(() => {
  const SPK = globalThis.SPK;
  SPK.adapters = SPK.adapters || {};
  if (SPK.adapters.overleaf) return;

  const C = SPK.config;
  const CONTENT = ".cm-content";
  // Read-only views (history, no edit rights) are still focusable but not editable.
  const EDITABLE = '.cm-content[contenteditable="true"]';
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

  // Always the scroller of the editor the key went to. A project page has other scrolling
  // panes (PDF preview, file tree, review panel), so "whichever scrolled last" can be wrong.
  const scrollTop = (e) => {
    const editor = e && e.target && e.target.closest && e.target.closest(".cm-editor");
    const scroller = (editor && editor.querySelector(".cm-scroller")) || document.querySelector(".cm-scroller");
    return scroller ? scroller.scrollTop : 0;
  };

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
      compileButton: has(".compile-button-group"),
      logsButton: has(".log-btn"),
    });
  }

  // --- Compile celebrations ----------------------------------------------------
  // Only compiles the user asked for: Ctrl/Cmd+S, Ctrl/Cmd+Enter, or a click in the compile
  // button group shortly before the compile starts. The compile on opening a project and
  // auto-compile have no such action, so they stay quiet. Reads only element states.
  const isCompiling = () =>
    !!document.querySelector('.compile-button-group [data-ol-loading="true"], .compile-button-group .button-loading');

  function compileResult() {
    const logBtn = document.querySelector(".log-btn");
    if (document.querySelector(".log-btn .badge.bg-danger, .toolbar-pdf .badge.bg-danger")) return "errors";
    if (logBtn && logBtn.disabled) return "failed";
    // With the logs view open the log button is swapped out; error entries are listed instead.
    if (!logBtn && document.querySelector(".log-entry-header-text-error")) return "errors";
    return "ok";
  }

  // Where to celebrate: over the PDF if it's visible, else at the Recompile button.
  function compileSpot() {
    for (const sel of [".pdf-viewer", ".pdfjs-viewer-outer", ".compile-button-group"]) {
      const el = document.querySelector(sel);
      const r = el && el.getBoundingClientRect();
      if (r && r.width > 40 && r.height > 20) {
        return { x: r.left + r.width / 2, y: r.top + Math.min(r.height * 0.3, 220) + (sel === ".compile-button-group" ? r.height : 0) };
      }
    }
    return null;
  }

  function watchCompiles(onCompiled) {
    const cfg = () => C.sites.overleaf.compile;
    let userAt = -Infinity;
    let compiling = false;
    let byUser = false;

    document.addEventListener(
      "keydown",
      (e) => {
        if ((e.metaKey || e.ctrlKey) && (e.key === "Enter" || e.key === "s" || e.key === "S")) userAt = performance.now();
      },
      true
    );
    document.addEventListener(
      "click",
      (e) => {
        if (e.target && e.target.closest && e.target.closest(".compile-button-group")) userAt = performance.now();
      },
      true
    );

    setInterval(() => {
      if (document.hidden) return;
      const now = isCompiling();
      if (now && !compiling) {
        byUser = performance.now() - userAt < cfg().userWindowMs;
        SPK.log("compile started", { byUser });
      } else if (!now && compiling) {
        // Give the logs badge a moment to update.
        setTimeout(() => {
          const result = compileResult();
          SPK.log("compile finished", { result, byUser, celebrate: byUser && result === "ok" });
          if (byUser && result === "ok") {
            const at = compileSpot();
            if (at) onCompiled(at, SPK.random.pick(cfg().words));
          }
          byUser = false;
        }, 400);
      }
      compiling = now;
    }, C.sites.overleaf.compile.pollMs);
  }

  function attachOverleaf(handlers) {
    const onKeydown = SPK.createLineDetector({
      readCaret,
      scrollTop,
      handlers,
      isEnterAllowed: () => !autocompleteOpen(),
      site: C.sites.overleaf,
    });
    if (handlers.onCompiled) watchCompiles(handlers.onCompiled);

    // The editor is in the top document, so one capturing listener is enough. Only keys
    // aimed at an editable editor count: search, chat, comments, file renames and
    // read-only views are skipped.
    document.addEventListener(
      "keydown",
      (e) => {
        const t = e.target;
        if (t && t.closest && t.closest(EDITABLE)) onKeydown(e);
      },
      true
    );

    SPK.log("listening for Overleaf editor keys");
    setTimeout(logInventory, 4000);
  }

  SPK.adapters.overleaf = attachOverleaf;
})();

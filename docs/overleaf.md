# How the Overleaf adapter works

All Overleaf-specific code is in [`src/adapters/overleaf.js`](../src/adapters/overleaf.js). Deciding whether a line is finished is shared with Google Docs and is described in [google-docs.md](google-docs.md#line-detection). Custom servers are handled by [`src/sites.js`](../src/sites.js), [`src/background.js`](../src/background.js) and [`options/sites-ui.js`](../options/sites-ui.js).

## What the adapter relies on

Overleaf's editor is CodeMirror 6. The facts below come from Overleaf's open-source code (`services/web/frontend/js/features/source-editor`, checked 2026-12-15). The e2e test runs the adapter against a real CodeMirror 6 editor, but **not yet against a live Overleaf project**.

| What | Where | Used for |
|---|---|---|
| Editable area | `.cm-content[contenteditable="true"]` (in the top document, no iframe) | Only keys whose target is inside it count, so search, chat, comments, file renames and read-only views don't sparkle. |
| Our caret | `.cm-cursor.cm-cursor-primary` inside `.cm-cursorLayer` (Overleaf's `extensions/draw-selection.ts`; the native caret is hidden) | `readCaret()` |
| Collaborators' cursors | `.ol-cm-cursorHighlight` (never `.cm-cursor-primary`) | Nothing: they can't be confused with ours. |
| Scroll container | `.cm-scroller` of the editor the key went to | Scroll correction. Read directly, not "whichever scrolled last", because the PDF preview, file tree and review panel scroll too. |
| Autocomplete list | `.cm-tooltip-autocomplete` | While it's open, Enter accepts a suggestion (which may be a multi-line `\begin{…}` snippet), so that Enter doesn't celebrate. |

**Caret fallback:** if no `.cm-cursor-primary` is visible (for example, vim normal mode draws its own block cursor), the adapter uses the selection's on-screen position instead: the rectangle of a collapsed range, or of the current `.cm-line` when the range has none. It reads positions only, never text. The debug log says which source is in use (`caret source: cursor element` or `caret source: selection`).

Both Overleaf's code editor and its Visual Editor are CodeMirror 6, so both should work. Line wrapping is on by default in Overleaf, so long lines produce the small "wrap" celebration.

## Calmer Enter celebrations

LaTeX is written like code, so Enter is pressed far more often than in a Doc. On Overleaf only (`config.sites.overleaf`, see [tuning.md](tuning.md#per-site-changes-overleaf)):

- **Cooldown:** 4 s between Enter celebrations instead of 1.5 s.
- **Short lines** (less than about 20 characters, not counting indentation) get the **small** celebration.
- **After a quiet minute** with no celebration, any finished line gets the **big** one again.

## Compile celebrations

A successful compile **that the user started** gets a big celebration over the PDF with a word like "compiled!".

- **Started by the user** means the compile began within 15 s of Ctrl/Cmd+S, Ctrl/Cmd+Enter, or a click in the Recompile button group. The compile Overleaf runs on opening a project, and auto-compile, have no such action, so they stay quiet.
- **Compiling** is read from the Recompile button: `.compile-button-group [data-ol-loading="true"]` (or `.button-loading`), checked every 300 ms while the tab is visible.
- **Success** is read when it finishes: no red badge (`.log-btn .badge.bg-danger`) on the logs button, the logs button not disabled (that means the compile failed outright), and, with the logs view open, no error entries (`.log-entry-header-text-error`). Warnings still count as success.
- It reads element states only, never the log text or the PDF.

The debug log shows `compile started { byUser }` and `compile finished { result, byUser, celebrate }`. The `inventory` line also says whether the compile and logs buttons were found (`compileButton`, `logsButton`).

## Reading the debug log

With debug logging on (Settings → Advanced), open a project, open the console (Cmd+Opt+K in Firefox) and filter `[sparkles`:

```
[sparkles] listening for Overleaf editor keys
[sparkles] inventory: { codemirror6: true, content: true, caretLayer: true, primaryCaret: true, ace: false, vimOrEmacs: "no" }
[sparkles] caret source: cursor element
[sparkles] enter { dx: -96, dy: 22, h: 18, movedDown: true, emptyLine: false, repeat: false, enterAllowed: true, celebrate: true }
```

The `inventory` line appears about 4 seconds after load. It tells you which editor the server runs; this matters for self-hosted servers, which may be older. The `enter` and `wrap?` lines read the same way as on Google Docs ([google-docs.md](google-docs.md#reading-the-debug-log)). `enterAllowed: false` means an autocomplete list was open.

## When it breaks

| Symptom | Likely cause | Fix |
|---|---|---|
| No `[sparkles` lines at all | URL or permission | The editor URL must match `/project/*`. In Firefox, check the add-on is allowed on the site (puzzle-piece menu). For a custom server, check it's listed in Settings. |
| `inventory` shows `ace: true`, `codemirror6: false` | An old self-hosted Overleaf using the Ace editor | Not supported. It would need its own adapter (Ace uses a hidden `textarea.ace_text-input` for keys and `.ace_cursor` for the caret). |
| `listening…` appears but typing does nothing | Keys no longer target `.cm-content` | Inspect `document.activeElement` while typing and update `CONTENT`. |
| `caret source: selection` all the time | The drawn caret's class changed | Find the blinking cursor in the inspector and update `PRIMARY_CARET`. The fallback keeps things working meanwhile. |
| Enter in autocomplete celebrates | The autocomplete tooltip class changed | Update the selector in `autocompleteOpen()`. |
| Compiles never celebrate; `inventory` shows `compileButton: false` | The compile button changed | Find the Recompile button in the inspector and update `isCompiling()` (it needs a marker that is only present while compiling). |
| Compiles with errors celebrate | The error badge changed | Update `compileResult()`. |
| No `compile started` lines at all | Same as above, or the compile ran in a detached PDF window | Detached PDF windows aren't watched. |
| Wrong celebrations after scrolling | Scroll container changed | Update the `.cm-editor` / `.cm-scroller` lookup in `scrollTop()` in `overleaf.js`. |

## Your own Overleaf server

Self-hosted Overleaf (e.g. a university's ShareLaTeX/Overleaf) runs on domains the manifest can't know about. The user adds them under **Settings → Your own Overleaf server**.

**How it works:**

1. The manifest declares `optional_host_permissions` for `https://*/*` and `http://*/*`, so the add-on can *ask* for any single site but holds none of them by default.
2. **Add** parses the address (`sites.parse()`: a bare host, a full URL or a project link all work; a port is dropped, because match patterns can't contain one and without it they match every port), then calls `permissions.request()` for `https://that.host/*`. This must happen directly in the click handler, before any `await`, or the browser refuses to show the prompt.
3. Once granted, `sites.sync()` registers a content script with ID `site:<origin>`. It matches `<origin>/project/*` and loads the same files as the manifest's Overleaf entry (`sites.JS`).
4. **There is no stored list of sites.** The browser's granted permissions *are* the list (`sites.list()` reads `permissions.getAll()`). Wildcard grants (e.g. "all sites" toggled on in the browser's add-on page) and the built-in sites are ignored.
5. `background.js` calls `sites.sync()` on install and update (re-registering everything, since an update may change the file list), on browser start, and whenever permissions are added or removed, including from the browser's own add-on permissions page.
6. **Remove** calls `permissions.remove()`, then syncs, which unregisters the script.

Already-open project tabs need a reload after adding a server.

**Keep `sites.JS` identical to the Overleaf entry in `manifest.json`, but with a leading `/` on every path.** `npm test` checks both. Firefox resolves registered script paths against the page that calls `registerContentScripts`: from the settings page (`options/`), `src/config.js` becomes `options/src/config.js` and nothing loads, with no error. Found on sharelatex.tum.de, 2026-12-15.

**Not yet verified on a real server:**
- the permission prompt and registration in Firefox
- that registrations survive a Firefox restart and an add-on update
- `sharelatex.tum.de` itself, including which editor it runs (the `inventory` line)

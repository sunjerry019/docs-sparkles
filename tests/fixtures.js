// Fake Google Docs and Overleaf pages, shared by e2e.js and userscript.js.
const path = require("path");

const ROOT = path.join(__dirname, "..");

// Mimics the two things the adapter relies on: the hidden text-event iframe and the caret element.
const FAKE_DOC = `<!DOCTYPE html><html><body style="margin:0;font:16px Arial">
<div class="kix-appview-editor" style="position:absolute;inset:0;overflow:auto"><div style="height:3000px;position:relative">
  <div style="position:absolute;left:100px;top:100px">Fake Google Doc</div>
  <div class="kix-cursor"><div class="kix-cursor-caret" style="position:absolute;left:240px;top:100px;width:2px;height:19px;background:#000"></div></div>
</div></div>
<iframe class="docs-texteventtarget-iframe" src="javascript:undefined" style="position:absolute;top:-200px;width:1px;height:1px"></iframe>
<script>
  const f = document.querySelector("iframe");
  f.contentDocument.body.innerHTML = '<div contenteditable="true" id="t"></div>';
  f.contentDocument.addEventListener("keydown", (e) => {
    const c = document.querySelector(".kix-cursor-caret");
    if (e.key === "Enter") { c.style.left = "100px"; c.style.top = parseInt(c.style.top) + 22 + "px"; }
    else if (e.key.length === 1) c.style.left = parseInt(c.style.left) + 8 + "px";
  });
</script></body></html>`;

// A real CodeMirror 6 editor, like Overleaf's: basicSetup draws its own caret
// (.cm-cursor-primary), lines wrap, and a multi-line completion stands in for LaTeX snippets.
function codemirrorBundle() {
  const entry = `
    import { EditorView, basicSetup } from "codemirror";
    import { autocompletion, completeFromList } from "@codemirror/autocomplete";
    new EditorView({
      doc: "",
      extensions: [
        basicSetup,
        EditorView.lineWrapping,
        // Like Overleaf's \\begin{…} snippets, accepting this inserts a line break.
        autocompletion({ override: [completeFromList([{ label: "sparkleenv", apply: "sparkleenv\\n  inside" }])] }),
      ],
      parent: document.getElementById("editor"),
    });`;
  return require("esbuild").buildSync({ stdin: { contents: entry, resolveDir: ROOT }, bundle: true, write: false, format: "iife" })
    .outputFiles[0].text;
}
const FAKE_OVERLEAF = `<!DOCTYPE html><html><body style="margin:0;font:16px Arial">
<input id="search" placeholder="Search" style="margin:8px">
<div style="display:flex;gap:20px;margin:40px 100px">
  <div id="editor" style="width:420px;height:600px;border:1px solid #ccc"></div>
  <div style="width:300px">
    <div class="toolbar toolbar-pdf">
      <div class="compile-button-group"><button id="recompile" class="btn btn-primary">Recompile</button></div>
      <button class="log-btn" id="logs">Logs</button>
    </div>
    <div class="pdf-viewer" style="height:500px;background:#eee"></div>
  </div>
</div>
<style>#editor .cm-editor { height: 100%; }</style>
<script>
  // Mimics Overleaf's compile UI states (features/pdf-preview): the Recompile button is
  // marked loading while compiling; errors show as a red badge on the logs button.
  const btn = document.getElementById("recompile");
  function fakeCompile(after, ms = 900) {
    setTimeout(() => { btn.dataset.olLoading = "true"; btn.classList.add("button-loading"); btn.disabled = true; }, after);
    setTimeout(() => { btn.dataset.olLoading = "false"; btn.classList.remove("button-loading"); btn.disabled = false; }, after + ms);
  }
  window.setCompileErrors = (on) => {
    document.querySelector("#logs .badge")?.remove();
    if (on) document.getElementById("logs").insertAdjacentHTML("beforeend", '<span class="badge bg-danger">2</span>');
  };
  fakeCompile(1200); // the compile Overleaf runs when a project opens
  btn.addEventListener("click", () => fakeCompile(150));
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); fakeCompile(150); }
  });
</script>
<script src="/cm-bundle.js"></script></body></html>`;

module.exports = { FAKE_DOC, FAKE_OVERLEAF, codemirrorBundle };

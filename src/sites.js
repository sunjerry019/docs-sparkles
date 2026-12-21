// The user's own Overleaf servers (e.g. a university's self-hosted ShareLaTeX/Overleaf).
//
// There is no stored list: a site is "added" when the user has granted Sparkles access to
// it. The browser keeps those grants, so the list is read back from permissions.getAll().
// The background script keeps one registered content script per granted site in step
// with those grants (on install, update, browser start, and whenever a grant changes).
//
// Used by src/background.js and the settings page. Plain functions, no DOM.
(() => {
  const root = globalThis;
  const SPK = (root.SPK = root.SPK || {});
  if (SPK.sites) return;

  const api = root.browser ?? root.chrome;

  // Built into the manifest; never handled here.
  const BUILT_IN_HOSTS = ["docs.google.com", "www.overleaf.com", "overleaf.com"];
  const ID_PREFIX = "site:";

  // Same files, same order, as the Overleaf entry in manifest.json. The leading "/" matters:
  // Firefox resolves these paths against the page that registers them, so from the settings
  // page (options/) "src/x.js" would become "options/src/x.js" and silently load nothing.
  const JS = [
    "/src/config.js",
    "/src/settings.js",
    "/src/engine/random.js",
    "/src/engine/particles.js",
    "/src/engine/effects.js",
    "/src/adapters/line-detector.js",
    "/src/adapters/overleaf.js",
    "/src/content.js",
  ];

  // "sharelatex.tum.de", "https://sharelatex.tum.de/project/abc" -> { origin, pattern, host }
  // Any port is dropped: the pattern matches all ports.
  // Returns { error } for anything that isn't one plain http(s) host.
  function parse(input) {
    let text = String(input || "").trim();
    if (!text) return { error: "Enter the address of your Overleaf server." };
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = "https://" + text;
    let url;
    try {
      url = new URL(text);
    } catch {
      return { error: "That doesn't look like a web address." };
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return { error: "Only http:// and https:// addresses work." };
    const host = url.hostname.toLowerCase();
    if (!host || host.includes("*") || !host.includes(".") && host !== "localhost") return { error: "Enter one specific server, like sharelatex.example.org." };
    if (BUILT_IN_HOSTS.includes(host)) return { error: `${host} already works without adding it.` };
    // Match patterns can't contain a port (Firefox rejects them); without one they match
    // every port, so "host:8080" is covered by "host".
    const origin = `${url.protocol}//${host}`;
    return { origin, host, pattern: `${origin}/*` };
  }

  // Granted origin patterns that are one concrete custom host ("https://x.org/*").
  // Skips wildcards (e.g. if the user granted "all sites" in the browser's add-on page) and
  // the built-in sites.
  function customOrigins(origins) {
    const out = [];
    for (const p of origins || []) {
      const m = /^(https?):\/\/([^/*]+)\/\*$/.exec(p);
      if (!m) continue;
      const hostname = m[2].replace(/:\d+$/, "").toLowerCase();
      if (BUILT_IN_HOSTS.includes(hostname)) continue;
      out.push(`${m[1]}://${m[2]}`);
    }
    return [...new Set(out)].sort();
  }

  const idFor = (origin) => ID_PREFIX + origin;

  // Sparkles runs on project pages only, as on overleaf.com.
  const scriptFor = (origin) => ({
    id: idFor(origin),
    matches: [`${origin}/project/*`],
    js: JS,
    runAt: "document_idle",
    persistAcrossSessions: true,
  });

  async function list() {
    const { origins } = await api.permissions.getAll();
    return customOrigins(origins);
  }

  // Make the registered scripts match the granted sites. `fresh` re-registers all of them,
  // e.g. after an update that changed the file list.
  async function sync({ fresh = false, origins } = {}) {
    const want = origins ? customOrigins(origins.map((o) => (o.endsWith("/*") ? o : o + "/*"))) : await list();
    const have = (await api.scripting.getRegisteredContentScripts()).filter((s) => s.id.startsWith(ID_PREFIX));
    const wantIds = new Set(want.map(idFor));
    const drop = have.filter((s) => fresh || !wantIds.has(s.id)).map((s) => s.id);
    // One at a time, tolerating "already gone": the settings page and the background script
    // can both sync after the same change. Browsers word that error differently (Safari:
    // "no script with ID ..."), so check whether the script is still registered instead of
    // matching the message.
    for (const id of drop) {
      try {
        await api.scripting.unregisterContentScripts({ ids: [id] });
      } catch (err) {
        // No id filter here: asking for an id that doesn't exist may itself throw.
        const now = await api.scripting.getRegisteredContentScripts();
        if (now.some((s) => s.id === id)) throw err;
      }
    }
    const kept = new Set(have.map((s) => s.id).filter((id) => !drop.includes(id)));
    const add = want.filter((o) => !kept.has(idFor(o))).map(scriptFor);
    for (const script of add) {
      try {
        await api.scripting.registerContentScripts([script]);
      } catch (err) {
        // Another context may have registered it a moment earlier. As above, check the
        // state rather than the wording of the error.
        const now = await api.scripting.getRegisteredContentScripts();
        if (!now.some((s) => s.id === script.id)) throw err;
      }
    }
    return want;
  }

  // Must be called straight from a click handler, before any await: browsers only show the
  // permission prompt for a direct user action.
  function request(parsed) {
    return api.permissions.request({ origins: [parsed.pattern] });
  }

  async function remove(origin) {
    await api.permissions.remove({ origins: [`${origin}/*`] });
    await sync();
  }

  SPK.sites = { parse, customOrigins, list, sync, request, remove, JS, available: !!(api && api.permissions && api.scripting) };
})();

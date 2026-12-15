// Keeps the content scripts for the user's own Overleaf servers registered.
// Firefox runs this as an event page (background.scripts); Chrome as a service worker
// (background.service_worker), where importScripts loads sites.js.
if (typeof importScripts === "function" && !globalThis.SPK?.sites) importScripts("sites.js");

(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const { sites } = globalThis.SPK;
  const sync = (opts) => sites.sync(opts).catch((err) => console.error("[sparkles] site sync failed:", err));

  // An update may change the content-script file list, so re-register everything then.
  api.runtime.onInstalled.addListener(() => sync({ fresh: true }));
  api.runtime.onStartup.addListener(() => sync());
  // Covers the settings page and the browser's own add-on permissions page.
  api.permissions.onAdded.addListener(() => sync());
  api.permissions.onRemoved.addListener(() => sync());
})();

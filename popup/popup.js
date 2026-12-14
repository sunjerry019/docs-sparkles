(async () => {
  const SPK = globalThis.SPK;
  const api = globalThis.browser ?? globalThis.chrome;
  await SPK.bindSettings(document.getElementById("form"));
  document.getElementById("more").addEventListener("click", () => {
    api.runtime.openOptionsPage();
    window.close();
  });
})();

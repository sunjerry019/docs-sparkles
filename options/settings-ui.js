// Binds form controls marked with data-setting="<key>" to SPK.settings.
// Shared by the settings page and the toolbar popup.
(() => {
  const SPK = globalThis.SPK;
  const S = SPK.settings;

  const INTENSITY_WORDS = { 0.25: "Very few", 0.5: "Fewer", 0.75: "A bit fewer", 1: "Normal", 1.25: "A bit more", 1.5: "More", 1.75: "Lots", 2: "Lots and lots" };
  const intensityText = (v) => `${INTENSITY_WORDS[v] ?? "Custom"} (×${v})`;

  function readControl(el) {
    if (el.type === "checkbox") return el.checked;
    if (el.type === "range") return Number(el.value);
    return el.value;
  }

  // onChange(settings) runs after every save and on changes made elsewhere.
  async function bindSettings(root, { onChange = () => {} } = {}) {
    let current = await S.load();
    S.apply(current);

    const status = document.getElementById("status");
    let statusTimer = null;
    const flash = (text) => {
      if (!status) return;
      status.textContent = text;
      status.classList.add("show");
      clearTimeout(statusTimer);
      statusTimer = setTimeout(() => status.classList.remove("show"), 1200);
    };

    function render(s) {
      for (const el of root.querySelectorAll("[data-setting]")) {
        const value = s[el.dataset.setting];
        if (el.type === "checkbox") el.checked = value;
        else if (el.type === "radio") el.checked = el.value === value;
        else el.value = String(value);
      }
      const label = root.querySelector("#intensityValue");
      if (label) label.textContent = intensityText(s.intensity);
      const onLabel = root.querySelector(".switch-label");
      if (onLabel) onLabel.textContent = s.enabled ? "On" : "Off";
      document.body.classList.toggle("is-off", !s.enabled);
    }

    // Sliders fire continuously; storage.sync has write quotas, so debounce saves.
    let pending = {};
    let saveTimer = null;
    async function save() {
      const partial = pending;
      pending = {};
      current = await S.save(partial);
      S.apply(current);
      flash("Saved");
      onChange(current);
    }

    root.addEventListener("input", (e) => {
      const el = e.target.closest("[data-setting]");
      if (!el) return;
      const key = el.dataset.setting;
      pending[key] = readControl(el);
      // Reflect immediately in this page, even before the save lands.
      current = S.normalize({ ...current, ...pending });
      S.apply(current);
      render(current);
      onChange(current);
      clearTimeout(saveTimer);
      saveTimer = setTimeout(save, el.type === "range" ? 300 : 0);
    });

    S.onChange((s) => {
      if (Object.keys(pending).length) return; // our own save is in flight
      current = s;
      S.apply(s);
      render(s);
      onChange(s);
    });

    render(current);
    return {
      get current() {
        return current;
      },
      async reset() {
        current = await S.reset();
        S.apply(current);
        render(current);
        flash("Settings reset");
        onChange(current);
      },
    };
  }

  SPK.bindSettings = bindSettings;
})();

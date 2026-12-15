// Settings page: "Your own Overleaf server". Adding asks the browser for access to that
// site; the background script then registers Sparkles there (see src/sites.js).
(() => {
  const { sites } = globalThis.SPK;
  const section = document.getElementById("sites");
  if (!sites.available) {
    section.hidden = true;
    return;
  }

  const input = document.getElementById("siteInput");
  const msg = document.getElementById("siteMsg");
  const listEl = document.getElementById("siteList");
  const hint = document.getElementById("siteHint");

  const say = (text, isError = false) => {
    msg.textContent = text;
    msg.classList.toggle("error", isError);
  };

  async function render() {
    const origins = await sites.list();
    listEl.replaceChildren(
      ...origins.map((origin) => {
        const li = document.createElement("li");
        const name = document.createElement("span");
        name.textContent = origin.replace(/^https:\/\//, "");
        const del = document.createElement("button");
        del.type = "button";
        del.textContent = "Remove";
        del.setAttribute("aria-label", `Remove ${name.textContent}`);
        del.addEventListener("click", () =>
          sites.remove(origin).then(
            () => say(`Removed ${name.textContent}.`),
            (err) => say(`Couldn't remove ${name.textContent}: ${err.message}`, true)
          ).finally(render)
        );
        li.append(name, del);
        return li;
      })
    );
  }

  function add() {
    const parsed = sites.parse(input.value);
    if (parsed.error) return say(parsed.error, true);
    // The permission prompt only appears for a direct user action, so ask before any await.
    sites.request(parsed).then(
      async (granted) => {
        if (!granted) return say(`Sparkles wasn't allowed on ${parsed.host}.`, true);
        input.value = "";
        try {
          await sites.sync(); // the background script does this too; doing it here makes it immediate
          say(`Added ${parsed.host}.`);
          hint.hidden = false;
        } catch (err) {
          say(`Added ${parsed.host}, but couldn't set it up: ${err.message}`, true);
        }
        render();
      },
      (err) => say(`Couldn't add ${parsed.host}: ${err.message}`, true)
    );
  }

  document.getElementById("siteAdd").addEventListener("click", add);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault(); // don't submit the settings form
      add();
    }
  });

  render();
})();

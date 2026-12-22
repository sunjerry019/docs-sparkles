# Chrome Web Store listing

Text for the Chrome Web Store developer dashboard, one section per form field. The Firefox listing is in [amo-listing.md](amo-listing.md); keep the two in step when something user-visible changes. This file is not part of the packaged add-on.

**Package:** `npm run build:chrome` → `web-ext-artifacts/sparkles-chrome-<version>.zip`. It contains the same files as the Firefox package, with a Chrome-only manifest: no `browser_specific_settings`, and `background` reduced to the service worker. The unpacked copy is left in `web-ext-artifacts/chrome/` so you can load the exact upload with **Load unpacked**. To run the end-to-end tests against it: `SPARKLES_EXT_DIR=web-ext-artifacts/chrome npm run test:e2e`.

---

## Store listing tab

### Name and summary

Both come from `manifest.json`. Chrome caps the summary at 132 characters (this one has about 100).

### Description

Plain text: the Chrome Web Store doesn't render Markdown. The first paragraph is what shows in search results and previews, so it stands on its own.

```
Sparkles adds a little joy to writing in Google Docs and Overleaf: small sparkles rise from your cursor as you type, and finishing a line sets off a silent celebration, different every time. It never reads what you type and collects no data.

SPARKLES WHILE YOU TYPE
A few small sparkles rise from your cursor with each key you press. They float up and away from the line, so they don't cover what you just wrote.

A SILENT "BING, YAY!" WHEN YOU FINISH A LINE
Press Enter at the end of a line, or let a line wrap on its own, and you get a small celebration: a ring, a star burst, confetti, fireworks or a word like "nice!". There is no sound.

NEVER QUITE THE SAME TWICE
Effects, colours and words are picked at random. Colour palettes change every few hundred characters, typing fast builds a streak that makes sparkles bigger and brighter, and about 1 in 50 big celebrations is a rare jackpot.

MADE FOR LATEX TOO
LaTeX has lots of short lines, so Overleaf gets calmer rules: at most one Enter celebration every few seconds, and short lines get a smaller celebration. A compile you start yourself (Ctrl/Cmd+S, Ctrl/Cmd+Enter or the Recompile button) celebrates over the PDF when it succeeds. The compile when you open a project doesn't.

YOUR OWN OVERLEAF SERVER
Many universities run their own Overleaf. Add its address in the settings (for example sharelatex.tum.de) and Chrome asks you to allow that one site. Sparkles then runs on its project pages too.

SETTINGS
Pin Sparkles from the puzzle-piece menu, then click its icon to switch it on or off and choose how many sparkles you get. The settings page lets you:
- choose what celebrates: Enter, line wraps, successful compiles
- turn off the popup words, the typing streak, the jackpot or the crumbs that fall when you delete
- make sparkles fall below the line instead of rising above it
- pick one colour palette
- preview every effect
If your system is set to reduce motion, Sparkles shows far fewer particles and skips the biggest effects.

PRIVACY
Sparkles never reads, stores or sends what you type. It only notices that a key was pressed (a character, Enter or Backspace) and where your cursor is on screen. In Overleaf it also checks whether the Recompile button is busy and whether the logs show an error count; it never reads the log or the PDF. It collects no data and makes no network requests.

UNOFFICIAL
Sparkles is not made by or affiliated with Google or Overleaf. It depends on how their editors build their pages, so if either changes, it may stop working until it's updated.

Open source under the MIT licence: https://github.com/sunjerry019/docs-sparkles
Also for Firefox: https://addons.mozilla.org/firefox/addon/sparkles-typing-confetti/
```

### Other fields

| Field | Value |
| --- | --- |
| Category | Pick on the form. Candidate: **Lifestyle → Just for Fun** (or **Productivity → Tools**). |
| Language | English |
| Store icon | `icons/icon-128.png` |
| Screenshots | Up to 5, 1280×800. From [screenshots/](screenshots/), in this order: `1-typing.png`, `2-line-done.png`, `6-it_builds.png`, `4-jackpot.png`, `5-settings.png` (retake `5-settings.png` first if the settings page has changed). |
| Small promo tile (440×280, required) | `screenshots/chrome-promo-tile.png`. Rendered with the real effects engine by [asset-generators/promo-tile.js](asset-generators/README.md): the logo, "Sparkles", "typing confetti", and a sparkle puff rising from a cursor. |
| Marquee promo tile (1400×560) | Optional; skip. |
| Homepage URL | `https://github.com/sunjerry019/docs-sparkles` |
| Support URL | `https://github.com/sunjerry019/docs-sparkles/issues` |

## Privacy tab

### Single purpose

```
Shows decorative sparkle and celebration animations while the user types in Google Docs and Overleaf (including self-hosted Overleaf servers the user adds).
```

### Permission justifications

**storage**
```
Saves the user's settings (on/off, amount of sparkles, which celebrations are enabled, colour palette).
```

**scripting**
```
Registers the extension's own content scripts for self-hosted Overleaf servers that the user adds on the settings page (scripting.registerContentScripts, matching only <server>/project/*). No code is injected from anywhere else.
```

**Host permissions**
```
docs.google.com/document/* and www.overleaf.com/project/*: the content scripts draw the animations on these editor pages. They listen only for which kind of key was pressed and read the caret's on-screen position; they never read document text.

Optional https://*/* and http://*/*: never requested as a whole. Many universities self-host Overleaf (for example sharelatex.tum.de). When the user types one server address on the settings page, the extension calls permissions.request for that single origin only, and runs only on its /project/* pages.
```

### Remote code

**No, I am not using remote code.** All JavaScript is in the package; nothing is loaded or evaluated from the network.

### Data usage

- Tick **none** of the data types. Sparkles collects nothing.
- Tick all three certifications: no selling or transferring data to third parties, no use unrelated to the single purpose, and no use for creditworthiness or lending.

### Privacy policy URL

Not needed when no data is collected. If the form insists, use `https://github.com/sunjerry019/docs-sparkles#privacy`.

## Test instructions tab (for reviewers)

The form allows at most **500 characters**. The text below is 413 characters; with the test Doc link pasted in place of `<TEST DOC LINK>` it comes to 494. Paste the link on the form only, not in this file. If the link changes length, recount before submitting.

```
No account needed to see the effects: options page > preview buttons.

Google Docs: open any doc, e.g. this test doc (anyone can edit): <TEST DOC LINK>. Type, press Enter at the end of a line.
Overleaf: open a project (free account), type, press Ctrl/Cmd+S; a successful compile celebrates over the PDF.
Self-hosted Overleaf: options page > "Your own Overleaf server" > add an address > allow the one-site prompt.
```

## Account and distribution

- Developer registration: one-time US$5. When asked about trader status (EU), a free hobby project is normally **non-trader**.
- Visibility: **Public**. Regions: all.
- Expect a manual review that takes longer than usual: Chrome flags the optional any-site host permissions as "broad host permissions". The justification above is written for that.

## Before uploading

- [x] Tested in real Chrome (Canary): Google Docs, Overleaf, and a self-hosted server (sharelatex.tum.de), 2026-12-18.
- [x] `npm test && npm run build:chrome`; optionally `SPARKLES_EXT_DIR=web-ext-artifacts/chrome npm run test:e2e`.
- [x] Upload `web-ext-artifacts/sparkles-chrome-<version>.zip`. Submitted 0.1.1 for review on 2026-12-21.
- [x] Fill in the tabs above. Replace `<TEST DOC LINK>` in the test instructions (500-character limit).
- [x] After approval: add the Chrome Web Store link to the README next to the Firefox button. Published 2026-12-22: https://chromewebstore.google.com/detail/iejeiagmjipbbkbjhibbkmbgepefmojf (badge from Google's [branding guidelines](https://developer.chrome.com/docs/webstore/branding), medium PNG with border, in `docs/images/available-in-chrome-web-store.png`).

# Mozilla Add-ons (AMO) listing

Live at https://addons.mozilla.org/en-US/firefox/addon/sparkles-typing-confetti/ (0.1.0, approved 2026-12-18).

Text to paste into the AMO submission form for **Sparkles – typing confetti**, one section per form field. Kept here so the listing and the code can be updated together. This file is not part of the packaged add-on (`docs/` is excluded from `npm run build`).

When something user-visible changes, update the description and the privacy text here and in the [README](../README.md) together, so they never disagree.

---

## Name

```
Sparkles – typing confetti
```

Comes from `manifest.json`.

## Summary

Prefilled from the manifest `description`. Keep the two identical; if you change one, change the other and rebuild the zip. AMO caps the summary at 250 characters (this one has about 100).

```
Sparkles while you type in Google Docs and Overleaf, and a little celebration when you finish a line.
```

## Description

AMO's description field supports a subset of Markdown: bold, italic, links, blockquotes, code and lists (no headings or images). AMO recommends about 250 characters and says the first 250 should hold the most important points, so the opening paragraph is a self-contained summary (about 250 characters) and the rest is detail.

```
Sparkles adds a little joy to writing in Google Docs and Overleaf: small sparkles rise from your cursor as you type, and finishing a line sets off a silent celebration, different every time. It never reads what you type and collects no data.

**Sparkles while you type**
A few small sparkles rise from your cursor with each key you press. They float up and away from the line, so they don't cover what you just wrote.

**A silent "bing, yay!" when you finish a line**
Press Enter at the end of a line, or let a line wrap on its own, and you get a small celebration: a ring, a star burst, confetti, fireworks or a word like "nice!". There is no sound.

**Never quite the same twice**
Effects, colours and words are picked at random. Colour palettes change every few hundred characters, typing fast builds a streak that makes sparkles bigger and brighter, and about 1 in 50 big celebrations is a rare jackpot.

**Made for LaTeX too**
LaTeX has lots of short lines, so Overleaf gets calmer rules: at most one Enter celebration every few seconds, and short lines get a smaller celebration. A compile you start yourself (Ctrl/Cmd+S, Ctrl/Cmd+Enter or the Recompile button) celebrates over the PDF when it succeeds. The compile when you open a project doesn't.

**Your own Overleaf server**
Many universities run their own Overleaf. Add its address in the settings (for example sharelatex.tum.de) and Firefox asks you to allow that one site. Sparkles then runs on its project pages too.

**Settings**
Click the toolbar icon to switch Sparkles on or off and choose how many sparkles you get. The settings page lets you:

- choose what celebrates: Enter, line wraps, successful compiles
- turn off the popup words, the typing streak, the jackpot or the crumbs that fall when you delete
- make sparkles fall below the line instead of rising above it
- pick one colour palette
- preview every effect

If your system is set to reduce motion, Sparkles shows far fewer particles and skips the biggest effects.

**Privacy**
Sparkles never reads, stores or sends what you type. It only notices that a key was pressed (a character, Enter or Backspace) and where your cursor is on screen. In Overleaf it also checks whether the Recompile button is busy and whether the logs show an error count; it never reads the log or the PDF. It collects no data and makes no network requests.

**Unofficial**
Sparkles is not made by or affiliated with Google or Overleaf. It depends on how their editors build their pages, so if either changes, it may stop working until it's updated.

Open source under the MIT licence: [github.com/sunjerry019/docs-sparkles](https://github.com/sunjerry019/docs-sparkles)
```

## Release notes (version 0.1.2, not uploaded yet)

Add to this list until the next upload. Firefox skips 0.1.1, which only went to the Chrome Web Store.

```
Clearer wording for the "Rare jackpot" setting.
Adding or removing your own Overleaf server no longer risks a false error in some browsers.
Sharper toolbar icon on high-resolution screens.
```

The GitHub release workflow (`.github/workflows/release.yml`) copies the block above into the release notes, so keep the heading in the form `## Release notes (version X.Y.Z…`.

## Release notes (version 0.1.0)

```
First release: typing sparkles and line celebrations in Google Docs and Overleaf, compile celebrations in Overleaf, self-hosted Overleaf servers, and a settings page.
```

## Other form fields

| Field | Value |
| --- | --- |
| Categories | Pick from AMO's list on the form. Candidates: **Appearance** and **Games & Entertainment** (or **Other** if those don't fit). |
| Tags | `google docs`, `overleaf`, `latex`, `typing`, `fun` (AMO may only allow tags from its own list) |
| Licence | MIT |
| Homepage | `https://github.com/sunjerry019/docs-sparkles` |
| Support site | `https://github.com/sunjerry019/docs-sparkles/issues` |
| Support email | Leave empty; the issues page is the support channel. |
| Privacy policy | Not required: the add-on collects no data (`data_collection_permissions: none`). If AMO asks anyway, use the Privacy paragraph above. |
| Platforms | **Firefox only.** Untick Firefox for Android: it has never been tested there. |
| Test document | Replace `<TEST DOC LINK>` in the reviewer notes with the link to the shared test Doc when pasting. The link is kept out of this file on purpose: the repo is public, and an edit link there would invite vandalism. |
| Source code upload | Not needed: the zip is the plain, unminified source with no build step. |
| Screenshots | See [Screenshots](#screenshots) below. |

## Screenshots

In [screenshots/](screenshots/), 1280×800. `6-it_builds.png` is from live Overleaf; the others are rendered from the playground by [asset-generators/store-screenshots.js](asset-generators/README.md). Upload in this order, with these captions:

| File | Caption |
| --- | --- |
| `1-typing.png` | Sparkles rise from your cursor as you type, away from the words you just wrote. |
| `2-line-done.png` | Finish a line and get a silent "bing, yay!". |
| `6-it_builds.png` | In Overleaf, a compile you start celebrates over the PDF when it succeeds. |
| `3-starburst.png` | Every celebration is a little different. |
| `4-jackpot.png` | Once in a while: the jackpot. |
| `5-settings.png` | Choose how many sparkles you get and what celebrates. |

## Notes to reviewer

```
Sparkles is plain, unminified JavaScript with no dependencies and no build step; the uploaded zip is the source (also at https://github.com/sunjerry019/docs-sparkles). It makes no network requests, collects no data, and never reads document text: content scripts only listen for which kind of key was pressed (character, Enter, Backspace) and read the on-screen caret position to draw particles on an overlay canvas.

Permissions:
- storage: saves the user's settings.
- host permissions for https://docs.google.com/document/* and https://www.overleaf.com/project/*: the two built-in sites.
- optional_host_permissions https://*/* and http://*/*: never requested as a whole. Many universities self-host Overleaf (for example sharelatex.tum.de). On the settings page the user types one server address, and the add-on calls permissions.request for that single origin only (e.g. https://sharelatex.tum.de/*).
- scripting: registers the Overleaf content scripts for those user-added origins with scripting.registerContentScripts, matching only <origin>/project/*.
- background script (src/background.js, src/sites.js): keeps those registrations in sync with the granted permissions on install, startup and permission changes. It does nothing else.

The manifest also lists background.service_worker for Chrome; Firefox ignores it, which is the one expected lint warning (BACKGROUND_SERVICE_WORKER_IGNORED).

How to test:
No test account is included: Google Docs and Overleaf are both free to sign up for, and any account works. The add-on doesn't touch account data.
- Without an account: open the add-on's settings page (toolbar icon → All settings…) and use the preview buttons.
- Google Docs: open this test document (anyone with the link can edit, no sign-in needed): <TEST DOC LINK>. Type, and press Enter at the end of a line for a celebration. Any other document works too.
- Overleaf: open any project on overleaf.com (free account), type in the editor, and press Ctrl/Cmd+S to recompile; a successful compile celebrates over the PDF.
- Self-hosted Overleaf: settings page → "Your own Overleaf server" → enter a server address → allow the single-site permission prompt.
```

## Before uploading

- [ ] Quick live check on the newest code: a few lines typed in a Google Doc (Enter and a wrap), and one Cmd+S compile on Overleaf or TUM.
- [ ] Make the GitHub repo public, so the homepage, support and source links work.
- [ ] `npm test && npm run lint && npm run build`; upload `web-ext-artifacts/sparkles_typing_confetti-<version>.zip`.
- [ ] On the form: listed, Firefox only (untick Android), paste the sections above.
- [ ] Screenshots.
- [ ] After approval: put the AMO link and a screenshot in the README (step 7).

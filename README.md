# Sparkles ✨

*Sparkles – typing confetti*. An unofficial add-on, not made by or affiliated with Google or Overleaf.

[<img src="docs/images/get-the-addon-firefox.svg" alt="Get the add-on for Firefox" height="60">](https://addons.mozilla.org/firefox/addon/sparkles-typing-confetti/)
[<img src="docs/images/available-in-chrome-web-store.png" alt="Available in the Chrome Web Store" height="60">](https://chromewebstore.google.com/detail/iejeiagmjipbbkbjhibbkmbgepefmojf)

A browser extension that adds a little joy to writing in Google Docs and Overleaf:

- **Sparkles while you type.** A few small sparkles rise from your cursor with each key you press. They float up and away from the line, so they don't cover what you just wrote.
- **A silent "bing, yay!" when you finish a line.** Press Enter at the end of a line, or let a line wrap on its own, and you get a small celebration: a ring, a star burst, confetti, fireworks or a word like "nice!". In Overleaf, a compile you start that succeeds celebrates too, and short LaTeX lines get a smaller celebration so it doesn't get too busy.
- **Never quite the same twice.** Effects, colours and words are picked at random. Colour palettes change every few hundred characters, typing fast builds a streak that makes sparkles bigger and brighter, and about 1 in 50 big celebrations is a rare jackpot.

There is no sound.

![Sparkles celebrating a successful compile in Overleaf](docs/screenshots/6-it_builds.png)

## Privacy

Sparkles never reads, stores or sends what you type. It only notices *that* a key was pressed (a character, Enter or Backspace) and where your cursor is on screen. In Overleaf it also checks whether the Recompile button is busy and whether the logs show an error count, to celebrate successful compiles; it never reads the log or the PDF. It collects no data and makes no network requests. Your settings are saved in your browser, and synced if you use browser sync.

It only runs on Google Docs documents (`https://docs.google.com/document/*`), Overleaf projects (`https://www.overleaf.com/project/*`), and the project pages of any Overleaf server you add yourself in the settings.

## Install

### Firefox

Install it from [Mozilla Add-ons](https://addons.mozilla.org/firefox/addon/sparkles-typing-confetti/). It updates automatically. Then open a Google Doc or an Overleaf project and start typing. If nothing happens, click the puzzle-piece icon and allow Sparkles on that site.

Requires Firefox 140 or later.

#### From source

To try changes before they're released:

1. Download or clone this repository.
2. Go to `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and pick `manifest.json`.
3. Open a Google Doc or an Overleaf project and start typing. If nothing happens, click the puzzle-piece icon and allow Sparkles on that site.

A temporary add-on is removed when Firefox restarts. To keep it installed in Firefox Developer Edition or Nightly, see [docs/development.md](docs/development.md#install-permanently-developer-edition).

### Chrome

Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/iejeiagmjipbbkbjhibbkmbgepefmojf). It updates automatically. Then open a Google Doc or an Overleaf project and start typing. If nothing happens, click the puzzle-piece icon and allow Sparkles on that site.

Other Chromium browsers such as Edge and Brave can install it from the Chrome Web Store too; they should work the same way but haven't been tried.

#### From source

1. Download or clone this repository.
2. Go to `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the repository folder.

Chrome may show a warning about `browser_specific_settings`. That entry is for Firefox and can be ignored (`npm run build:chrome` makes a copy without it).

### Safari (userscript)

In Safari, Sparkles runs as a userscript in the free [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) app:

1. Install **Userscripts** from the App Store, open it once, and turn it on in Safari → Settings → Extensions.
2. Open [sparkles.user.js](https://github.com/sunjerry019/docs-sparkles/releases/latest/download/sparkles.user.js) in Safari, click the Userscripts button in the toolbar and choose **Install**. You can also save the file into the app's scripts folder.
3. On Google Docs and Overleaf, allow Userscripts on the site when Safari asks (click its toolbar button if nothing happens).

The userscript version has no toolbar popup or settings page: it always uses the default settings. For your own Overleaf server, open the script in the Userscripts app and copy the `@match` line for `www.overleaf.com`, putting your server's address in its place. It works in Safari on macOS; iPhone and iPad haven't been tried.

## Settings

Click the Sparkles icon in the toolbar to switch it on or off and change the amount of sparkles. **All settings…** opens the full settings page, where you can:

- choose whether Enter, line wraps and (in Overleaf) successful compiles celebrate
- add your own Overleaf server (for example a university's, like `sharelatex.tum.de`). Your browser asks you to allow that one site; reload any project already open there.
- turn off the popup words, the typing streak, the jackpot or the crumbs that fall when you delete
- make sparkles fall below the line instead of rising above it
- pick one colour palette instead of changing now and then
- preview the effects

Changes apply straight away in open tabs. If your system is set to reduce motion, Sparkles automatically shows far fewer particles and skips the biggest effects.

## Overleaf

LaTeX is written like code, with lots of short lines, so Overleaf gets calmer rules than Google Docs:

- at most one Enter celebration every 4 seconds
- short lines (under about 20 characters) get the smaller celebration, unless nothing has celebrated for a minute
- a compile you start yourself (Ctrl/Cmd+S, Ctrl/Cmd+Enter or the Recompile button) celebrates over the PDF when it succeeds. The compile when you open a project and auto-compile don't.

## Known limitations

- Google Docs and Overleaf only, for now.
- Compile celebrations only watch the PDF preview inside the project tab, not a PDF opened in a separate window.
- Sparkles depends on how Google Docs and Overleaf build their pages. If either changes, it may stop working until it's updated.
- Very old self-hosted Overleaf servers that still use the Ace editor aren't supported.

## Development

The extension is plain JavaScript with no dependencies and no build step. The docs explain how it works and where to change things:

- [docs/README.md](docs/README.md): how it fits together, and where to change what
- [docs/tuning.md](docs/tuning.md): every setting in `src/config.js`
- [docs/google-docs.md](docs/google-docs.md): how keystrokes and the cursor are read from Google Docs, how a finished line is detected, and what to do when it breaks
- [docs/overleaf.md](docs/overleaf.md): the Overleaf adapter and custom Overleaf servers
- [docs/development.md](docs/development.md): loading, testing, the effects playground and packaging

Quick commands (after `npm install`, which installs the dev tools only):

```sh
npm test           # smoke test of the effects engine and settings (Node)
npm run test:e2e   # loads the extension in headless Chromium
npm run lint       # Mozilla's add-on linter
npm run build      # Firefox add-on zip in web-ext-artifacts/
npm run build:chrome  # Chrome Web Store zip in web-ext-artifacts/
```

To preview every effect without Google Docs or Overleaf, open `playground/index.html` in a browser.

## License

[MIT](LICENSE)


## Acknowledgements
Vibe-coded with Claude Opus 5.5. Ideas are human.
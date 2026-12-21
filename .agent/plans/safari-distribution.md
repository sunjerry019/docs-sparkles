# Plan: Sparkles in Safari, without the Apple Developer Program

Goal: a free way to use Sparkles in Safari that lasts, i.e. survives Safari restarts. Paying the US$99/year for the Apple Developer Program is the fallback, decided at the end (step 5), not the default.

Background research (15 December 2026), with sources: [safari-distribution.md](../research/safari-distribution.md). In short:
- A free temporary extension is removed after 24 hours or when Safari quits.
- An unsigned app needs "Allow unsigned extensions" re-ticked at every Safari start.
- A lasting install for other people needs Developer ID signing plus notarization (paid).
- The two free routes that last are a **userscript** run by a free userscript-manager extension (step 3), and **each user building and signing their own copy** with a free Apple ID (step 4).

Do the steps in order: each one gates the next. Commit at each step boundary.

## Steps

### 1. Smoke test as a temporary extension (gates everything)
`npm run build:safari` makes a clean folder to load: `web-ext-artifacts/safari/`.
**Done 2026-12-21, Safari 27.2 (temporary extension, logs in `logs/2026-12-21_*_Safari.txt`):** loads fine.
- Google Docs: typing, Enter, wraps and streaks all work, so the hidden iframe and WebKit's Docs quirks are no problem.
- Overleaf: typing, Enter tiers, and the compile celebration (Cmd+S) work.
- Site access: Docs and Overleaf each prompt with "Allow for One Day" or "Always Allow on This Website" (chose always).
- sharelatex.tum.de: adding it prompts the same way (chose one day); it works.
- One-day expiry: not testable this way, since the temporary extension itself is removed after 24 hours or on quit, so it can't outlive the grant. Only matters for a packaged app (steps 4-5); retest there.
- The toolbar icon was blurry: the manifest only had 16 and 32 px. Added 19 and 38 px PNGs (all browsers), and `build:safari` uses `icons/sparkles.svg` as the toolbar icon. Recheck.
Free, no Xcode; this Mac has Safari 27.2.
- Safari → Settings → Advanced → "Show features for web developers". Then Settings → Developer → Add Temporary Extension… and choose the repo folder.
- Check:
  - It loads without manifest errors. Safari should run `background.scripts` and ignore `service_worker`.
  - Google Docs: sparkles while typing, so reading the hidden iframe's `contentDocument` works in Safari.
  - Overleaf: typing, Enter, compile.
  - Site access: the user has to grant Google Docs and Overleaf from the toolbar button. Note what the prompt offers.
  - A custom Overleaf server (e.g. sharelatex.tum.de): adding asks for access; the scripts register and run; removing it shows no error (see step 2).
  - One-day access: grant a custom server "for one day". Does it vanish from the settings list when the grant expires?
  - Grants after Safari quits and the extension is loaded again: probably lost with a temporary install, so note it rather than worry about it.
- Write the results into this plan. If Docs or Overleaf doesn't work in Safari at all, stop here.

### 2. Fix the "not found" check in `src/sites.js`
**Done 2026-12-21 (0.1.2):** instead of adding Safari's wording to the pattern, a failed unregister now checks `getRegisteredContentScripts()` and only throws if the script is still there; a failed register likewise only throws if the script isn't there. `tests/e2e.js` fakes both errors (the old code fails it with Safari's wording) and removes a site from two syncs at once. Untested in real Safari.

- [src/sites.js:99-102](../../src/sites.js#L99-L102) tolerates a "not found" error when two contexts unregister the same script at once.
- WebKit's message is `no script with ID '…'`, which the current pattern does not match. Seen in WebKit's `main` branch source, not yet in Safari itself.
- Add `no script with id` to the pattern. Retest removing a custom server in Safari, Firefox and Chrome.
- Optional: add `"safari": { "strict_min_version": "18.4" }` to `browser_specific_settings` if a packaged Safari build is ever made.

### 3. Userscript route (recommended free route)
**Built 2026-12-21, ahead of step 1, not yet tried in Safari:** `npm run build:userscript`, and `npm run test:userscript` runs it on the fake pages in Playwright WebKit and Chromium (all pass). `@inject-into content`; the bundle shadows `globalThis`, so a userscript manager's API is never used as storage. `npm run build:userscript -- --debug` makes `sparkles.debug.user.js`, which logs `typeof browser/chrome/GM` and every decision. Left: the checks below in real Safari with Userscripts, then the README section.
**Tried 2026-12-21 in Safari 27.2 with Userscripts (installed by dropping the file into its scripts folder; logs `logs/2026-12-21_*_userscript.txt`):** Docs (typing, Enter, wraps) and Overleaf (typing, Enter, compile on Cmd+S) work. In the content scope `browser`, `chrome` and `GM` are all objects, so shadowing `globalThis` is needed and works. README section added; it links to `releases/latest/download/sparkles.user.js`, which the userscript also uses as `@updateURL`/`@downloadURL`, so it needs a GitHub release with that file attached. Released in GitHub release v0.1.2 (2026-12-21). Not yet tried: installing from that URL, an update through `@updateURL`, a custom server `@match`, iPhone/iPad.
- Userscripts README (read 2026-12-21): supports `@match`, `@run-at document-idle`, `@inject-into auto|content|page` (default auto), `@noframes`, `@grant none` (the default). GM APIs only with `content` and `@grant`. `@version` only matters with `@updateURL` (could point at a GitHub release later). No `@homepageURL`. Install: open a URL ending in `.user.js` and use the popup, or New Javascript in the app, or drop the file into the scripts folder.
- Playwright WebKit applies Google Docs quirks (`InputMethodMustUseCompositionEvents`, `InputMethodUsesCorrectKeyEventOrder`, ...). Real Safari likely does too, so check typing in Docs carefully.

[Userscripts](https://github.com/quoid/userscripts) is an open-source (GPL-3.0) Safari extension, free on the App Store, that runs user-supplied scripts.
- Status 19 December 2026: app 1.8.6 from January 2026, commits this month, about 5,000 stars.
- It runs on macOS 12+ with Safari 14.1+, and on iOS/iPadOS 15.1+.
- Users install it once, enable it, allow it on the sites, and add `sparkles.user.js`. Nothing resets and nothing expires.

**Build**
- Add `npm run build:userscript` (`scripts/build-userscript.js`, same style as `build-chrome.js`).
- It writes `web-ext-artifacts/sparkles.user.js`, to attach to GitHub releases.
- The repo itself stays build-free; the script is only a packaging step.
- Contents:
  - A metadata block: `@name`, `@version` from `manifest.json`, `@match` for `https://docs.google.com/document/*` and `https://www.overleaf.com/project/*`, `@run-at document-idle`, `@noframes`, `@inject-into` (see below).
  - The content-script files **read from `manifest.json`** in its order, so the userscript can't drift from the extension. Include both adapters once each: `config, settings, random, particles, effects, line-detector, gdocs, overleaf, content`.
  - One file works for both sites: [src/content.js:31](../../src/content.js#L31) picks the adapter by hostname, and each adapter only registers itself.

**Check before relying on it**
- **Which `browser` the script sees.** `src/settings.js` uses `globalThis.browser ?? globalThis.chrome`.
  - If Userscripts injects into its own content-script scope, that may be Userscripts' storage. Sparkles would then read and write a `settings` key there.
  - Log `typeof browser` / `typeof chrome` from the userscript, then pin `@inject-into` explicitly.
  - If an extension API is visible, make the build hide it from Sparkles, so settings fall back to the defaults (`settings.js` already handles "no storage").
- **The Google Docs iframe:** reading `contentDocument` must work from wherever the script is injected.
- **Overleaf compile celebrations**, and a custom server added via an extra `@match` line.
- **iPhone and iPad: untested.** Docs and Overleaf editing on mobile Safari may not behave like desktop. Label it untested in any user-facing text until tried.

**What users lose compared with the extension**
- No toolbar popup or settings page: defaults only.
- Custom Overleaf servers are added by editing the script's `@match` lines.
- Later, optional: store settings with Userscripts' `GM.getValue`/`GM.setValue` and add a small in-page settings panel. Not part of this step.

**Docs**
- A README section "Safari": install Userscripts, add the script, allow the sites, and how to add a custom server.
- Say plainly that this is the userscript version and what it lacks.

### 4. Self-build instructions for technical users (unverified here)
For people who want the full extension (settings page, popup, custom servers) in Safari without paying.
- Requirements: full Xcode (the packager is not in the Command Line Tools) and a free Apple ID.
- Steps:
  - Package with `xcrun safari-web-extension-packager --copy-resources <repo>`.
  - In both targets, choose the free Personal Team and build the macOS app.
  - Run it once, then enable it in Safari → Settings → Extensions.
- **Unverified** (community READMEs from 2026 only, nothing official):
  - That a Personal Team signature makes Safari load it without "Allow unsigned extensions" and keep it after restarts.
  - How long it lasts: Apple says free provisioning profiles expire after 7 days, while one report saw a one-year certificate and no profile on macOS. When it expires, rebuild.
- Can't be verified on this Mac until Xcode is installed. Ship as "advanced, may need rebuilding" in `docs/`, not in the main README.

### 5. Decision: pay for Developer ID?
Decide after step 3 has been used for a while. Pay (US$99/year) only if people actually ask for the full extension in Safari. That would give:
- Developer ID signing plus notarization (Safari 18.4+), shipped as a zipped app on GitHub releases.
- Users then only confirm the first-open prompt, enable it and grant sites.
- If the membership later lapses, existing releases keep working; updates need it again.
- With a notarized build, an official Homebrew cask becomes possible too.
- The App Store, including the web-based packager in App Store Connect, needs the same membership and adds iPhone and iPad.

## Ruled out (19 December 2026)
- **A friend with a developer account signs it.** The [Apple Developer Program License Agreement](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/) says members "will not use Your Apple Certificates to sign any third party's application … [or] extension", and bars giving the certificate to anyone else. Allowed variants:
  - The friend genuinely co-develops it and publishes it as their own.
  - An enrolled organization the user belongs to publishes it. Individual memberships can't add team members.
- **Official Homebrew cask.** [Acceptable Casks](https://docs.brew.sh/Acceptable-Casks) requires passing Gatekeeper without bypasses, which means Developer ID signing plus notarization anyway. Failing casks are deprecated and removed. Homebrew 7.0.21 has no `--no-quarantine` option.
- **Official Homebrew formula.** [Acceptable Formulae](https://docs.brew.sh/Acceptable-Formulae): a formula whose main output is a native `.app` is not eligible.
- **Own Homebrew tap or a MacPorts port.** They could build the app on the user's Mac, but:
  - Each user would need full Xcode.
  - The result is ad-hoc signed, which Safari reportedly treats as unsigned (the setting resets every start).
  - Unverified: that a local build avoids quarantine, and how MacPorts signs app bundles.
  - No better than step 4.
- **iOS/iPadOS outside the App Store.**
  - EU alternative marketplaces need program membership and notarization.
  - EU Web Distribution adds organization-level eligibility criteria.
  - Whether Safari extensions work through either is unknown.
- **Unsigned app plus the "Allow unsigned extensions" toggle.** Not lasting: the toggle resets at every Safari start and asks for a password. Fine for testing only.

# Safari version of Sparkles: can it ship free from GitHub?

Researched 15 December 2026, against Safari 27.2 (installed) and 27.3 (released 14 December 2026).
Question: [../prompts/safari-ext.md](../prompts/safari-ext.md). The extension has not been run in Safari yet.

## 1. Bottom line

**Partly.** A free Safari build can go on GitHub, but not one that stays installed for ordinary users. The best free option is a zip that people load with Safari's "Add Temporary Extension…". It needs no Xcode, signing or Apple account, but Safari removes it after 24 hours or on quit. A free Apple ID probably gives a lasting install on the developer's own Mac, but there is no official confirmation.

The cheapest option that works properly for other people is **one year of the Apple Developer Program (US$99)**: sign with a Developer ID, notarize, and release on GitHub. Safari has accepted this since 18.4 (March 2025); older advice saying "App Store only" is out of date. If the membership later lapses, users can still download and run what was already released, but updates would need a membership again.

**Next step:** load the repo folder as a temporary extension. Safari 18.4+ is enough; Xcode is not needed.

## 2. Distribution options

| Option | Cost | What the developer does | What each user does | Limits | Sources |
|---|---|---|---|---|---|
| **Temporary extension** (zip on GitHub) | Free, no Xcode | Publish the zip | Turn on web developer features → Settings → Developer → Add Temporary Extension… → authenticate → grant sites | macOS only, Safari 18.4+. Removed after 24 hours or on quit | [A], [B] |
| **Unsigned or ad-hoc app** | Free, needs Xcode | Package, build, zip the app | Get past Gatekeeper, open the app, turn on "Allow unsigned extensions", enable, grant sites | The setting resets every time Safari quits | [A], [C], [D] |
| **Free Apple ID (Personal Team)** | Free, needs Xcode | Build and sign it | Meant for the developer's own devices; others would have to build their own | Expiry unclear (see Q2). Unknown on other people's Macs | [E], [F] |
| **Developer ID + notarization** (GitHub) | $99/year, needs Xcode | Package, sign, notarize, upload | Confirm the first-open prompt, enable, grant sites | macOS only, Safari 18.4+. No resets | [B], [C], [G] |
| **App Store** | $99/year, Xcode optional | Upload to App Store Connect, pass review | Install, enable, grant sites | App Review. Also covers iPhone and iPad | [H] |
| **EU alternative distribution** (iOS/iPadOS) | $99/year or more | Notarize, then use a marketplace or qualify for Web Distribution | Install from the marketplace or website | EU rules; see Q5 | [I], [J] |

Fee waivers are only for nonprofits, accredited educational institutions and government entities, [not individuals](https://developer.apple.com/help/account/membership/fee-waivers).

## 3. Answers

### Q1. Outside the App Store: confirmed (official source)

- Yes, on macOS. The extension must sit inside a Mac app that is signed with a Developer ID **and** notarized [B, C].
- Both need the paid program. Apple's membership table gives free accounts neither certificate management nor notarization [E].

### Q2. Self-signing

- **Unsigned: confirmed.** Safari ignores these extensions unless "Allow unsigned extensions" is on [A].
- **Ad-hoc: likely (unofficial).** Developers report that Safari treats it the same as unsigned [D].
- **Free Apple ID, own Mac: likely (unofficial).** Several small 2026 projects say it loads without the setting and survives restarts [F]. Apple's docs don't say.
- **Free Apple ID, other people's Macs: unknown.** It isn't notarized, so Gatekeeper would still object. Apple describes these certificates as being for development.
- **Expiry: unknown, sources conflict.**
  - Apple says Personal Team provisioning profiles last 7 days [E].
  - Apple also says macOS [doesn't require a profile](https://developer.apple.com/documentation/technotes/tn3125-inside-code-signing-provisioning-profiles) to run third-party code (2024).
  - One project reports a one-year certificate with no profile [F].
- **Does the setting still reset? Confirmed.** Apple's current page says it resets when Safari quits, though the page doesn't name a Safari version. No supported way to make it persist was found. Scripts that re-enable it exist, but they are unofficial.

### Q3. What users must do

- **Gatekeeper: confirmed.**
  - A notarized app shows a normal "are you sure?" prompt on first open.
  - For anything else, right-click → Open [stopped working in macOS Sequoia](https://developer.apple.com/news/?id=saqachfa) (August 2024).
  - Users now try to open the app, then go to System Settings → Privacy & Security → [Open Anyway](https://support.apple.com/en-us/102445) (May 2026).
- **Removing quarantine: likely (unofficial).** Projects suggest `xattr -dr com.apple.quarantine <app>`. It skips a security check, so it shouldn't be the main instructions.
- **Enabling: confirmed.** Safari → Settings → Extensions, then tick the box. Packaged apps must be run first.
- **Site access: confirmed.** Safari doesn't grant `host_permissions` automatically. Users click the toolbar button on Google Docs and Overleaf and choose [one use, a day or always](https://developer.apple.com/documentation/safariservices/managing-safari-web-extension-permissions).

### Q4. Recent changes: confirmed (official source)

- **March 2025, Safari 18.4:** temporary extensions and Developer ID support arrived [B].
- **June 2025:** Apple announced a [web-based packager](https://webkit.org/blog/16993/news-from-wwdc25-web-technology-coming-this-fall-in-safari-26-beta/) in App Store Connect. It needs neither a Mac nor Xcode. It requires the paid program, and Apple documents it only for TestFlight and the App Store [H].
- **Command-line tool:** `safari-web-extension-converter` is now called [`safari-web-extension-packager`](https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari). It is still the standard local route. Neither name exists in the Command Line Tools on the Mac used for this research, so it needs full Xcode.

### Q5. iOS and iPadOS

- **No free public route: confirmed.**
- **EU marketplaces:** these need program membership and notarization [I]. Marketplaces also exist in [Japan and Brazil](https://support.apple.com/en-us/118110) (October 2026).
- **EU Web Distribution:** the developer must also meet one of several criteria written for organizations, such as a fee waiver, a stock listing, a financial audit or a US$1M letter of credit [J]. Rules changed on 1 October 2026: an EU legal entity is no longer required.
- **Do Safari extensions work when installed this way? Unknown.** No official statement found.
- **Own iPhone with a free account:** Apple contradicts itself. One page says device testing needs membership [A]; another lists it as free with 7-day expiry [E].

### Q6. Compatibility: confirmed on paper, untested in Safari

Versions are from MDN's compatibility data (version 8.1.13, 10 December 2026).

| Feature | Safari | Note |
|---|---|---|
| `registerContentScripts` + `persistAcrossSessions` | 16.4 | Survives restarts but [not extension updates](https://developer.apple.com/videos/play/wwdc2026/216/). The `onInstalled` handler already covers that |
| `optional_host_permissions` + `permissions.request` | 15.5 / 14 | Apple demonstrates this pattern in the same WWDC 2026 session |
| `permissions.remove`, `onAdded`, `onRemoved` | 14 | Supported |
| Both `background.scripts` and `service_worker` | Supported | Safari [uses `scripts`](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background) by default, which suits the current code |
| `storage.local` | 14 | Supported |
| `storage.sync` | 14, partial | Works, but **does not sync between devices** |
| `options_ui`, `action` popup | 14 / 15.4 | Options always open in a tab |
| Same-origin iframe `contentDocument` | Unknown | Standard DOM, but test it in Google Docs |

## 4. Changes needed

**No manifest change is strictly required.** To make or check:

1. **Fix an error check** in [src/sites.js:99-102](../../src/sites.js#L99-L102). WebKit's current source says `no script with ID '…'`, which the "not found" pattern doesn't match. When the settings page and background script both clean up, removing a server could show a false error. Add `no script with id` to the pattern.
2. **Add a minimum version:** `"safari": { "strict_min_version": "18.4" }` under `browser_specific_settings`, if using either 18.4 route.
3. **Adjust the wording:** don't promise synced settings in Safari, and explain the site-access step.
4. **Test one-day access.** The server list comes from `permissions.getAll()`, so a custom server may disappear when a temporary grant expires.
5. **Add an app wrapper** for every route except the temporary one. The packager generates it.

## Sources and gaps

Apple's documentation pages are undated; they were read on 15 December 2026.

- **[A]** [Running your Safari web extension](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension)
- **[B]** [WebKit: Safari 18.4](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/), 31 March 2025
- **[C]** [Distributing your Safari web extension](https://developer.apple.com/documentation/safariservices/distributing-your-safari-web-extension)
- **[D]** Unofficial: [stil-safari](https://github.com/ersarue/stil-safari), October 2026; [archive-ph](https://github.com/ebowman/archive-ph-safari-plugin), September 2026
- **[E]** [About your developer account](https://developer.apple.com/help/account/basics/about-your-developer-account)
- **[F]** Unofficial: [safari-start-page](https://github.com/marchexe/safari-start-page), December 2026 (the one-year certificate report); [dark-safari](https://github.com/jblik/dark-safari), September 2026; archive-ph, as above
- **[G]** [Developer ID certificates](https://developer.apple.com/help/account/certificates/create-developer-id-certificates/)
- **[H]** [Packaging with App Store Connect](https://developer.apple.com/documentation/safariservices/packaging-and-distributing-safari-web-extensions-with-app-store-connect)
- **[I]** [Apps in the EU](https://developer.apple.com/support/apps-in-the-eu/), terms effective 1 October 2026
- **[J]** [Web Distribution in the EU](https://developer.apple.com/support/web-distribution-eu/)

**Gaps**

- Apple's Developer Forums blocked automated reading, so nothing here relies on staff answers there.
- The WebKit source consulted is the development version (`main`), which may differ from Safari 27.2.
- The web extension section of the Safari 27.3 release notes doesn't change any of this.

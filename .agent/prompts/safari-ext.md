I'm building a small, free, open-source browser extension and want to know whether I can offer a Safari version without paying for the Apple Developer Program (US$99/year), ideally by distributing it from GitHub and signing it myself. Please research this and report back. Don't build anything.

## The extension
- A WebExtension with Manifest V3, in plain JavaScript with no dependencies and no build step. It already runs in Firefox and Chromium.
- It draws a canvas overlay of sparkles while the user types in Google Docs (docs.google.com/document/*) and Overleaf (www.overleaf.com/project/*).
- Users can also add their own self-hosted Overleaf server at runtime.
- APIs and manifest keys it uses:
  - `storage` (sync and local)
  - `scripting.registerContentScripts` with `persistAcrossSessions: true`
  - `permissions.request` / `permissions.remove` / `permissions.onAdded` and `onRemoved`
  - `optional_host_permissions: ["https://*/*", "http://*/*"]`, where only one origin at a time is requested
  - `background: { scripts: [...], service_worker: "..." }`
  - an options page (`options_ui`) and a toolbar popup (`action`)
  - content scripts that read a same-origin iframe's `contentDocument`
- I'm on macOS. Assume I may or may not have Xcode installed, and say whenever an option needs it.

## Questions
1. Outside the App Store: can a Safari Web Extension (on macOS) be distributed as a download, for example a GitHub release? What signing and notarization does that require (Developer ID, notarization), and do those need the paid program?
2. Self-signing without the paid program:
   - Can I sign with a free Apple ID ("Personal Team") or ad-hoc, or not sign at all?
   - Will Safari load an extension signed that way, for me and for other people who download it?
   - How long does such a signature last?
   - Does Safari's "Allow Unsigned Extensions" setting still reset every time Safari quits, in the current Safari version? Is there a supported way to make it persist?
3. What end users must do for each option: Gatekeeper prompts, right-click → Open, removing the quarantine attribute, enabling the extension in Safari settings, granting per-site access.
4. Recent changes (2024 to now):
   - Did Apple add a way to package or submit a web extension without an Xcode project (for example a "Safari Web Extension Packager" in App Store Connect)?
   - If so, is it App Store only, and does it still need the paid program?
   - Is `xcrun safari-web-extension-converter` still the standard route?
5. iOS/iPadOS: is there any non-App-Store route (for example EU alternative distribution under the Digital Markets Act, or web distribution), and what does it require?
6. Compatibility: does current Safari support each API and key listed above? Pay particular attention to:
   - `registerContentScripts` with `persistAcrossSessions`
   - `optional_host_permissions` with `permissions.request`
   - a manifest that has both `background.scripts` and `background.service_worker`

   List anything I'd need to change.

## How to research
- Prefer primary sources: Apple Developer documentation, the WebKit blog and Safari release notes, Apple Developer Forums answers from Apple staff, and MDN's browser-compatibility data.
- Use blog posts and Stack Overflow only to fill gaps, and say when you do.
- Note the date of every source. Treat anything before 2024 as possibly outdated, and say if newer information contradicts it.
- If you can't confirm something, say so. Don't fill gaps with guesses.

## What to send back
1. A one-paragraph bottom line: can I ship a Safari version for free from GitHub, yes, no or partly, and what's the cheapest workable option?
2. A table of distribution options with these columns:
   - option
   - cost
   - what I (the developer) must do
   - what each user must do
   - limits (expiry, resets, warnings)
   - sources
3. The answer to each of questions 1–6, each marked "confirmed (official source)", "likely (unofficial source)" or "unknown".
4. A list of the code or manifest changes needed for Safari, if any.
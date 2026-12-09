# Kiel Christmas Arcade

A cozy pixel-art Christmas game site for Kiel Institute colleagues, with three short browser games:

- **Sleighing Kiel** — pull a Christmas tree through snowy Kiel and collect presents on the way to the Institute.
- **Santa’s Supply Chain** — choose how Santa splits orders across suppliers and see whether a snowstorm disrupts the plan.
- **Santa’s Snowstorm Sprint** — endless three-lane winter runner that keeps getting harder.

## Play locally

Serve the folder locally with any simple static web server, then open its `index.html` address in a modern browser. For example, from this folder run `python3 -m http.server 8000` and open `http://localhost:8000`. Don't open the HTML file directly from Dropbox (`file://`): the browser blocks the JavaScript modules the games use. No app install or build step is required. Shared leaderboards need a Firebase project and an internet connection; the games remain playable without it.

## Music and sound

Sound is generated in the browser (Web Audio): short effects plus 8-bit arrangements of public-domain carols (Jingle Bells, O Tannenbaum, Deck the Halls) in `shared/chiptune.js`. No audio files. Confirming the name pop-up on the first visit turns sound on; the ♪ button toggles it.

## Languages

Every page has an EN | DE toggle. All text lives in `shared/strings.js` (English and German, same keys); `shared/i18n.js` picks the saved choice or the browser language and translates elements marked `data-i18n` / `data-i18n-attr`. To change or add text, edit both languages in `shared/strings.js`; `npm test` checks they match.

## Tests

Pure game logic (song data, translations, Snowstorm Sprint difficulty and obstacle patterns) is tested with Node's built-in runner. From this folder run `npm test` (Node 20+; no dependencies to install).

## Configure shared leaderboards

1. Create a Firebase project, then add a **Web app** to it.
2. In Firebase Authentication, open **Sign-in method** and enable **Anonymous**.
3. Create a Cloud Firestore database in a Europe location, using **Production mode**.
4. In **Project settings → General → Your apps**, open the Web app's **Config** view. Copy `apiKey`, `authDomain`, `projectId`, and `appId` into the matching fields in `shared/firebase-config.js`. Do not paste the SDK imports or a service-account key.
5. From this folder, run `firebase login`, then `firebase use --add` and select the project, then run `firebase deploy --only firestore` to publish the included rules and indexes. If `firebase` is not recognized, install the Firebase CLI first (`npm install -g firebase-tools`).
6. Add the GitHub Pages host (`yourname.github.io`) to Authentication's **Settings → Authorized domains**. Add `localhost` only if Firebase reports an unauthorized-domain error during local play.

The browser configuration is public. Firestore rules limit record writes to each anonymous browser identity and expose only nicknames and scores. These casual game scores are not verified or cheat-proof.

## Publish with GitHub Pages

The intended host is a separate public GitHub repository and Pages project site; it will not replace an existing personal Pages site. On GitHub, enable Pages from **Settings → Pages** and select the branch containing the site files at its root. A project site uses an address like `https://yourname.github.io/kiel-christmas-arcade/`. The repository and published site are public on the free plan. Ask before creating the remote repository or publishing.

## Project notes

See the design specs in `docs/superpowers/specs/` (latest: `2026-12-09-arcade-refresh-design.md`) and the plans in `docs/superpowers/plans/`.

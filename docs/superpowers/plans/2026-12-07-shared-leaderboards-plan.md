# Shared Leaderboards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a shared nickname and Firebase-backed personal bests, with top-five leaderboards on the home page and a score submission from Santa's Supply Chain.

**Architecture:** Keep the site static on GitHub Pages and add a small browser ES module around Firebase anonymous authentication and Cloud Firestore. Each anonymous browser identity owns one best record per game; homepage boards query and display the top five. Empty or failed Firebase configuration must not block gameplay.

**Tech Stack:** Existing HTML/CSS/vanilla JavaScript, Firebase Web SDK (ES modules), Firebase Authentication, Cloud Firestore.

**Spec:** `docs/superpowers/specs/2026-12-07-three-games-shared-leaderboards-design.md`

## Global Constraints

- Ask for a public nickname on the home page and remember it on that browser/device.
- Store only a player's best record per anonymous browser identity per game; display the top five records per game.
- Keep records informal and unverified; do not store contact or identity information.
- Keep the games playable if Firebase is unavailable.
- Do not add or run automated tests unless the user asks for testing or verification.

## Review Focus

- Firebase is unconfigured or unavailable: games still start and finish, and boards explain records are unavailable.
- Nickname is blank, whitespace-only, too long, or contains markup: accept only a trimmed, bounded plain-text nickname.
- A player submits a worse personal score: retain their previous best.
- Same-time or same-points records: use a consistent submission-time tie-break.
- Mobile width: all three compact boards remain readable without overflowing their cards.

---

### Task 1: Firebase score service and rules

**Files:**
- Create: `shared/leaderboards.js`
- Create: `shared/firebase-config.js` with empty configuration fields and setup comments
- Create: `firestore.rules`
- Create: `firestore.indexes.json` only if the final queries need composite indexes
- Modify: `.gitignore` only if a local private config file is used

**Interfaces:**
- Produces `getNickname() -> string`, `setNickname(name: string) -> string`, `loadTopScores(gameId: string) -> Promise<Array<{nickname: string, score: number, submittedAt: number}>>`, and `saveBestScore(gameId: string, score: number) -> Promise<'saved' | 'unchanged' | 'unavailable'>`.
- Game IDs are `sleighing-kiel`, `snowstorm-sprint`, and `santas-supply-chain`.
- Sleighing Kiel scores are lower-is-better; the other two are higher-is-better.

- [x] Create Firebase initialization with anonymous sign-in, persistent browser identity, and graceful handling when configuration is absent.
- [x] Store records in a `scores` collection with document ID `<gameId>_<uid>` and fields `gameId`, `ownerUid`, `nickname`, `score`, and server submission time.
- [x] Add Firestore rules that allow public score reads, require an authenticated matching owner for create/update, validate the fixed game IDs and bounded values/nickname, and reject updates that worsen the owner's best score.
- [x] Implement the four exported functions above; load each board ordered by its game-specific score direction and a stable submission-time tie-break, limited to five records.
- [x] Add concise Firebase setup notes to README: enable anonymous sign-in, create Firestore, publish the rules, and copy the web app configuration into `shared/firebase-config.js`.

### Task 2: Home-page nickname and leaderboard cards

**Files:**
- Modify: `index.html`
- Modify: `styles.css`
- Create: `shared/home-leaderboards.js`

**Interfaces:**
- Consumes the exported functions from Task 1.
- Produces a homepage nickname control plus `renderLeaderboard(container, gameId, formatter)` behavior for loading, empty, loaded, and unavailable states.

- [x] Add an editable nickname field near the game selection and state that nicknames and records are public.
- [x] Add a compact board region to each existing game card, with rank, nickname, and formatted record.
- [x] Load and render the two existing boards on page load; ensure score text is inserted as text, not HTML.
- [x] Style the controls and boards for the existing pixel Christmas visual system and narrow screens.

### Task 3: Santa's Supply Chain score submission

**Files:**
- Modify: `santas-supply-chain/index.html`
- Modify: `santas-supply-chain/game.js`

**Interfaces:**
- Consumes `saveBestScore('santas-supply-chain', score)` from Task 1 and the shared nickname saved on the home page.

- [x] Load the shared score module on the game page.
- [x] When a round finishes, submit the existing `delivered * 4 - cost` score and show whether a personal best was saved, unchanged, or unavailable without blocking replay.

### Task 4: Add score formatting and setup documentation

**Files:**
- Modify: `shared/home-leaderboards.js`
- Modify: `README.md`

- [x] Format Supply Chain points as signed integer points and runner values as elapsed seconds with one decimal place.
- [x] Document that local file previews can play games but shared boards need a configured Firebase web app and an internet connection.


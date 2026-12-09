# Arcade Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Snowy Institute art, a minimal gallery-style hub with a name pop-up, public-domain chiptune music, an endless Snowstorm Sprint, and clearly readable Sleighing Kiel obstacles.

**Architecture:** Static site, no build step. Pure logic (song data, difficulty curve, obstacle patterns) lives in small ES modules tested with Node's built-in test runner; everything visual is verified in the browser against a local server. `shared/audio.js` becomes an ES module exposing `window.ArcadeAudio`; a new `shared/welcome.js` module injects the name pop-up and header name on every page.

**Tech Stack:** HTML, CSS, vanilla JS (ES modules), Canvas 2D, Web Audio API, Firebase (existing), `node --test` (Node 24, no dependencies).

**Spec:** `docs/superpowers/specs/2026-12-09-arcade-refresh-design.md`

## Global Constraints

- As little text as possible on every page. No eyebrows, descriptions, play times, footer slogans, explanatory sentences.
- Sound toggle is icon-only `♪` (no "Sound on/off" text), dimmed/struck through when off, on every page.
- Music only starts after a user click/tap/key: the pop-up's confirm click, or (returning visitor with sound saved on) the first interaction on the page.
- Only public-domain melodies: Jingle Bells, O Tannenbaum, Deck the Halls. No audio files.
- Snowstorm Sprint score cap: **1800** seconds, identical in `firestore.rules` and `shared/leaderboards.js`.
- Default nickname when the pop-up is confirmed empty: `Santa's helper`.
- Palette unchanged (CSS variables in `styles.css`); pixel look (`image-rendering: pixelated`, stepped shapes).
- Bump every changed `?v=` cache-busting query to `20261209-1`.
- Do not deploy Firebase, push, or publish.
- Local preview: `python3 -m http.server 8000` from project root → `http://localhost:8000`. Verify at 1280×800 and 390×844, console free of errors.

## Review Focus

1. **Visitor opens a game link directly (no saved name):** the pop-up must appear there too, so scores can be saved → `welcome.js` is included on all four pages (Task 3, step 4).
2. **Sound saved "on", new page:** no audio before a gesture, then music starts on the first click/tap/key, including a game control → Task 2, step 6.
3. **Tab hidden / phone locked:** music pauses and resumes on return → Task 2, step 6.
4. **Pattern that cannot be survived** (three crates in one row, two hazards in one lane at the same moment, jump→duck too close to complete) → invariant tests in Task 5.
5. **Pop-up keyboard use:** Enter submits, focus lands in the field, Escape does not leave a nameless visitor stuck (Escape = confirm with default name) → Task 3, step 4.

---

### Task 1: Snow on the Institute

**Files:**
- Modify: `assets/kiel-christmas-hero.svg` (roof groups commented "Main long white facade, red tiled roof…" and "Round right corner tower…")

- [ ] **Step 1:** Add pixel-stepped snow caps (`#f4f8f6` with `#cfe1e8` shading) on the main roof ridge, the central gables and the tower roof, plus 2–3 px snow lines on window ledges and the entrance canopy. Red roof must remain visible below the caps.
- [ ] **Step 2: Verify** — open `http://localhost:8000/` and `http://localhost:8000/sleighing-kiel/` (finish building at the end of the route uses the same SVG). Expected: snow visible on roof/tower/ledges in both; building still recognisable.
- [ ] **Step 3: Commit** — `git add assets/kiel-christmas-hero.svg && git commit -m "art: snow on the Institute"`

### Task 2: Chiptune music and icon-only sound toggle

**Files:**
- Create: `package.json` (`{"private":true,"type":"module","scripts":{"test":"node --test tests/"}}`)
- Create: `shared/chiptune.js` (pure, no DOM)
- Create: `tests/chiptune.test.js`
- Modify: `shared/audio.js` (convert to ES module, add music)
- Modify: `index.html`, `sleighing-kiel/index.html`, `santas-snowstorm-sprint/index.html`, `santas-supply-chain/index.html` (`<script type="module" src=".../shared/audio.js?v=20261209-1">`, toggle markup `<button class="sound-toggle" type="button" aria-pressed="false" aria-label="Sound" data-sound-toggle>♪</button>`)
- Modify: `styles.css` (`.sound-toggle` icon-only round button; `[aria-pressed="false"]` dimmed with a diagonal strike)

**Interfaces:**
- Produces (`shared/chiptune.js`):
  - `noteToFrequency(note: string): number` — `'A4'` → 440, equal temperament, sharps only (`'C#5'`); throws on invalid input.
  - `SONGS: Array<{ name: string, bpm: number, melody: Array<[string, number]>, bass: Array<[string, number]> }>` — entries are `[note | 'R', beats]`.
- Produces (`window.ArcadeAudio`, set by `shared/audio.js`):
  - `play(name: 'bell'|'pickup'|'storm'|'thump'): void` (unchanged behaviour)
  - `setEnabled(on: boolean): void` — persists to `localStorage['kiel-christmas-arcade-sound']`, repaints toggles, starts/stops music. Must be called from inside a user-gesture handler to start audio.
  - `isEnabled(): boolean`

- [ ] **Step 1: Write the failing tests** in `tests/chiptune.test.js`:
```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { noteToFrequency, SONGS } from '../shared/chiptune.js';

test('A4 is 440 Hz and C5 is ~523.25 Hz', () => {
  assert.equal(noteToFrequency('A4'), 440);
  assert.ok(Math.abs(noteToFrequency('C5') - 523.25) < 0.01);
  assert.ok(Math.abs(noteToFrequency('F#3') - 185.0) < 0.01);
});
test('invalid notes throw', () => { assert.throws(() => noteToFrequency('H2')); });
test('songs are the three public-domain carols', () => {
  assert.deepEqual(SONGS.map(s => s.name), ['Jingle Bells', 'O Tannenbaum', 'Deck the Halls']);
});
test('every song has valid, non-trivial note data', () => {
  for (const song of SONGS) {
    assert.ok(song.bpm >= 80 && song.bpm <= 180);
    assert.ok(song.melody.length >= 16);
    for (const [note, beats] of [...song.melody, ...song.bass]) {
      assert.ok(beats > 0);
      if (note !== 'R') assert.ok(noteToFrequency(note) > 0);
    }
  }
});
```
- [ ] **Step 2:** `npm test` → Expected: FAIL (cannot find `shared/chiptune.js`).
- [ ] **Step 3:** Implement `shared/chiptune.js`: `noteToFrequency` and `SONGS` with the traditional melodies (Jingle Bells chorus, O Tannenbaum first verse, Deck the Halls verse) plus a simple root-note bass line per song; total melody beats should equal total bass beats per song.
- [ ] **Step 4:** `npm test` → Expected: all 4 tests PASS.
- [ ] **Step 5:** Convert `shared/audio.js` to an ES module importing `./chiptune.js`, keep `tone()` effects, keep the storage key. Music engine: one `AudioContext`, a master music `GainNode` at ~0.05, melody on `square`, bass on `triangle`, short attack/release per note; lookahead scheduler (`setInterval` ~100 ms scheduling ~0.3 s ahead) looping through `SONGS` in order with a 1-beat rest between songs. Toggle click calls `setEnabled(!isEnabled())`.
- [ ] **Step 6:** Gesture + visibility handling in `audio.js`: if sound is saved on, add one-time `pointerdown` and `keydown` listeners (capture phase) on `document` that resume the context and start music; on `visibilitychange` suspend the context when `document.hidden` and resume when visible (only if enabled).
- [ ] **Step 7:** Update the four pages' script tag and toggle markup; restyle `.sound-toggle` in `styles.css`.
- [ ] **Step 8: Verify in browser** — with `localStorage` cleared: no sound on load; click ♪ → music plays, icon un-dimmed; reload → silent until first click anywhere, then music; switch tab away and back → pauses/resumes; on Snowstorm Sprint, game effects still play over music. Console clean.
- [ ] **Step 9: Commit** — `git add package.json shared/chiptune.js shared/audio.js tests/chiptune.test.js styles.css index.html */index.html && git commit -m "feat: public-domain chiptune music and icon-only sound toggle"`

### Task 3: Welcome pop-up and header name

**Files:**
- Create: `shared/welcome.js` (ES module)
- Modify: `shared/leaderboards.js` (export `DEFAULT_NICKNAME = "Santa's helper"`; use it in `loadTopScores`)
- Modify: `styles.css` (`.welcome-dialog`, `.player-name`)
- Modify: the four `index.html` pages (`<script type="module" src=".../shared/welcome.js?v=20261209-1">`; empty `<button class="player-name" type="button" data-player-name hidden></button>` placed before the ♪ toggle in each header)

**Interfaces:**
- Consumes: `getNickname()`, `setNickname(name)`, `DEFAULT_NICKNAME` from `shared/leaderboards.js`; `window.ArcadeAudio.setEnabled(true)` from Task 2.
- Produces: `openWelcome(): void` (exported, used by the header name button).

- [ ] **Step 1:** In `welcome.js`, inject a `<dialog class="welcome-dialog">` containing only a `<form method="dialog">` with `<input name="nickname" maxlength="18" placeholder="Your name" autocomplete="nickname">` and a submit `<button aria-label="Start">→</button>`. No other text.
- [ ] **Step 2:** On submit: `setNickname(value.trim() || DEFAULT_NICKNAME)`, call `window.ArcadeAudio?.setEnabled(true)` synchronously inside the submit handler (gesture), close dialog, render header name. Escape (`cancel` event) behaves like submit with whatever is typed (default if empty).
- [ ] **Step 3:** On load: if `getNickname()` is empty → `dialog.showModal()` with focus in the field; else fill `[data-player-name]` with the name and unhide it. Clicking it calls `openWelcome()` prefilled with the current name; that re-confirm does **not** change the sound setting (only the first-ever confirm turns sound on).
- [ ] **Step 4: Verify in browser** — cleared storage on `http://localhost:8000/santas-snowstorm-sprint/` (direct game link): pop-up appears, Enter with empty field → header shows "Santa's helper", music starts; reload → no pop-up; click name → pop-up prefilled, change name → header updates; Escape on first visit → default name saved, no stuck dialog. Phone width: dialog fits, keyboard does not hide the field. Play one Sleighing Kiel run → status line shows saved/unavailable, not "Add a public nickname".
- [ ] **Step 5: Commit** — `git add shared/welcome.js shared/leaderboards.js styles.css index.html */index.html && git commit -m "feat: name pop-up and header name"`

### Task 4: Gallery-style homepage and trimmed game pages

**Files:**
- Modify: `index.html`, `styles.css`, `shared/home-leaderboards.js`
- Modify: `sleighing-kiel/index.html`, `santas-snowstorm-sprint/index.html`, `santas-supply-chain/index.html`

**Interfaces:**
- Consumes: header slots from Tasks 2–3 (`[data-sound-toggle]`, `[data-player-name]`).
- `home-leaderboards.js`: remove all nickname-form code; `renderLeaderboard(list)` shows top **3** (slice) with the same formatters.

- [ ] **Step 1: Homepage markup** — header: brand "Kiel Christmas Arcade" (left), player name + ♪ (right). Hero: full-width framed hero SVG with headline "Choose your Christmas mission" and one "Play ↓" button overlaid. Gallery: three `<article class="exhibit">` each = framed art (reuse existing `card-art-*` scenes) + placard: number (`01`–`03`), game title, verb line (`Run · Jump`, `Switch · Duck`, `Plan · Source`), compact top-3 `<ol data-leaderboard>`. The whole exhibit links to the game. Delete: eyebrows, hero paragraph, "What will Santa do?" heading + note, nickname panel, game descriptions, play times, footer text (footer may keep only the pixel sparkle images, or be removed).
- [ ] **Step 2: Gallery styles** — dark matte wall background, thin cream/pixel frame around each artwork, soft radial "spotlight" glow above each exhibit, generous whitespace, large display type for the headline, monospace small caps for placards; hover/focus: artwork lifts 4 px and spotlight brightens. ≤620 px: single column. Remove now-unused CSS rules (`.nickname-*`, `.section-note`, `.play-time`, `.site-footer` text rules, `.card-content>p` etc.).
- [ ] **Step 3: Game pages** — keep header (back link "←" + title, name, ♪), canvas, HUD, touch controls, one short controls line (e.g. `← → · Space`), the `aria-live` message element and result card. Remove eyebrow and description paragraphs from `.game-heading`. Footer: replace the "Computer: … / Phone: …" hint spans with one compact keys line (Sleighing: `← → · Space`; Sprint: `← → · ↑ · ↓`; Supply Chain: none); keep the `aria-live` message span.
- [ ] **Step 4: Verify in browser** at 1280×800 and 390×844 — homepage: hero, three framed exhibits with placards and top-3 boards; no leftover sentences; each exhibit opens its game; game pages show no description text; layout not broken; screenshot both widths for the user.
- [ ] **Step 5: Commit** — `git commit -am "design: gallery-style hub and trimmed game pages"`

### Task 5: Endless Snowstorm Sprint

**Files:**
- Create: `santas-snowstorm-sprint/difficulty.js` (pure)
- Create: `tests/difficulty.test.js`
- Modify: `santas-snowstorm-sprint/game.js`, `santas-snowstorm-sprint/index.html` (script `?v=20261209-1`)
- Modify: `shared/leaderboards.js` (`"snowstorm-sprint"` max `1800`), `firestore.rules` (line 22: `<= 1800`)

**Interfaces:**
- Produces (`difficulty.js`):
  - `speedAt(t: number): number` = `220 + 1.6*t + 0.006*t*t` (px/s)
  - `spawnGapAt(t: number): number` = `Math.max(0.55, 1.5 - 0.006*t)` (s between patterns, before jitter)
  - `travelTime(t: number): number` = `(374 - 105) / speedAt(t)` (s from spawn to Santa)
  - `pickPattern(t: number, rng: () => number): Array<{ lane: 0|1|2, kind: 'crate'|'bauble'|'snowball'|'garland', delay: number }>` — unlocks: `t < 45` single hazard; `t ≥ 45` adds *double* (two different lanes, same delay); `t ≥ 90` adds *sequence* (same lane: bauble or snowball at delay 0, garland at delay 0.85); `t ≥ 150` adds *wall* (all three lanes, delay 0, at most two crates).
  - `DUCK_AFTER_JUMP = 0.85`

- [ ] **Step 1: Write the failing tests** in `tests/difficulty.test.js` (seeded rng, e.g. mulberry32, so results are reproducible):
```js
test('speed rises monotonically', ...)                  // speedAt(t+1) > speedAt(t) for t in 0..600
test('early game is reactable, ~4 min is not', ...)     // travelTime(0) > 1.1; travelTime(180) < 0.4; travelTime(240) < 0.3
test('spawn gap shrinks to a floor of 0.55', ...)       // spawnGapAt(0) === 1.5; spawnGapAt(1000) === 0.55
test('only single hazards before 45 s', ...)            // 500 seeds at t=30 → length === 1
test('combinations appear later', ...)                   // over 2000 draws at t=200: some length 2, some sequence, some length 3
test('every pattern is survivable', ...)                 // 5000 draws at t in [0,600]: per delay group lanes are distinct,
                                                         // never 3 crates in one group, every follow-up delay >= DUCK_AFTER_JUMP,
                                                         // sequences are jumpable(kind bauble|snowball) then garland in the same lane
```
- [ ] **Step 2:** `npm test` → Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `difficulty.js` to the interface above.
- [ ] **Step 4:** `npm test` → Expected: all tests PASS (chiptune tests still pass).
- [ ] **Step 5:** Wire into `game.js`: remove `MAX_SECONDS` and the `capped` branch of `endRun`; `elapsed = (now - startedAt)/1000`; use `speedAt(elapsed)`; when `spawnIn <= 0`, take `pickPattern(elapsed, Math.random)`, push delay-0 hazards immediately and delayed ones into a `pending` queue released `delay` seconds later; next `spawnIn = spawnGapAt(elapsed) + maxDelay(pattern) + Math.random()*0.15`. Remove the old "never same lane twice" rule only for multi-hazard patterns. Ready-screen copy → `Keep Santa moving!` + one controls line; result copy → `Snowy wipeout!` + `${elapsed.toFixed(1)} s`. Remove "Institute party"/"three minutes" copy everywhere (game.js and index.html).
- [ ] **Step 6:** Raise caps: `shared/leaderboards.js` `max: 1800`; `firestore.rules` `data.score <= 1800`.
- [ ] **Step 7: Verify in browser** — temporarily set `startedAt` 170 s in the past from the console (or a `?t=170` debug param that is removed before commit): run continues past 180 s, doubles/sequences/walls appear, speed visibly very high by ~240 s; normal run from 0 still starts gently. Console clean.
- [ ] **Step 8: Commit** — `git add santas-snowstorm-sprint tests/difficulty.test.js shared/leaderboards.js firestore.rules && git commit -m "feat: endless Snowstorm Sprint with escalating patterns"`

### Task 6: Readable Sleighing Kiel obstacles

**Files:**
- Modify: `sleighing-kiel/game.js` (`drawObstacle` ~line 170, `drawSnowball` ~line 180, background pines ~line 159), `sleighing-kiel/index.html` (script `?v=20261209-1`)

- [ ] **Step 1:** `snowbank` → red-and-white striped barrier filling the same `x, w, h` box: two posts, two striped boards (`#d7444d` / `#fff5df`), 2 px dark outline (`#1a2238`), small orange warning lamp on top.
- [ ] **Step 2:** `snowman` → same circles with 2 px dark outline, angry slanted brows, cranberry scarf (`#ae4248`) with a flapping end; keep hat.
- [ ] **Step 3:** Snowballs: dark outline + 2–3 short speed streaks behind them.
- [ ] **Step 4:** Background ground-level pines (parallax loop ~line 159): darker, desaturated colours (e.g. `#1d4740` / `#21503f`) so they sit behind the play layer. Hitboxes, positions and scoring unchanged.
- [ ] **Step 5: Verify in browser** — screenshot at the start, mid-route (~x 2300) and near the finish: every obstacle reads as a hazard against snow and trees; collisions behave as before (hit costs a life).
- [ ] **Step 6: Commit** — `git commit -am "art: make Sleighing Kiel obstacles clearly readable"`

### Task 7: Docs and final check

**Files:**
- Modify: `README.md` (add "Run tests: `npm test`"; Snowstorm Sprint described as endless; mention music is generated public-domain carols), `PROJECT_CONTEXT.md` (Game C endless, cap 1800, music, pop-up; drop "Optional original sound cues start off")

- [ ] **Step 1:** Update both files as listed.
- [ ] **Step 2: Verify** — `npm test` all PASS; click through all four pages at both widths with cleared storage; `git status` clean except intended files.
- [ ] **Step 3: Commit** — `git commit -am "docs: describe refreshed arcade"`
- [ ] **Step 4:** Remind the user: `firebase deploy --only firestore`, then delete `snowstorm-sprint_*` documents in Firestore → `scores` (steps in conversation).

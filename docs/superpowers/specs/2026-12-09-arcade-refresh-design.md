# Kiel Christmas Arcade — Refresh Design (2026-12-09)

## Intent

The site works, but feedback from the user's saved comments is that it looks "AI-made" (too much text, too many boxes), lacks music, and the runner games need polish. This refresh makes the hub feel like a designed object — a modern gallery/museum page crossed with a pixel arcade and Christmas warmth — and improves two games. Audience unchanged: Kiel Institute colleagues on phones and laptops, via a public GitHub Pages site.

## Goals

1. **Snow on the Institute.** Add snow to the roofs, corner tower and window ledges of `assets/kiel-christmas-hero.svg`. Sleighing Kiel crops this image for its finish building, so it inherits the change.
2. **Homepage redesign** ("gallery meets pixel arcade meets Christmas").
3. **Copyright-safe music and sound.**
4. **Santa's Snowstorm Sprint becomes endless** and ramps until it is practically impossible.
5. **Sleighing Kiel obstacles become clearly readable** as obstacles.

## Non-goals

- No new games, no Rudolph protagonist (Santa stays, for simplicity).
- No changes to Santa's Supply Chain gameplay (it only picks up shared visual/audio changes).
- No changes to Sleighing Kiel scoring, route length or obstacle positions.
- No publishing, repo-visibility change, or Firebase deploy by the assistant.

## Anti-goals (failure even if it works)

- Any copyrighted music or recordings (e.g. the supplied "Last Christmas" MP3 must not be used or committed).
- Text-heavy, boxy, template-looking layout coming back.
- Sound that plays without the user's choice (the welcome pop-up's start button is that choice; a "without sound" option must be offered).
- A heavy page that loads slowly on phones (no large audio files).

## Constraints

- Static site (plain HTML/CSS/JS, no build step), GitHub Pages, Firebase leaderboards already wired.
- Keyboard on laptops, touch on phones; existing accessibility (alt text, aria labels, `aria-live` messages) must keep working.
- Existing palette: winter-night blues, evergreen, cranberry, cream, golden window light, Kiel Institute orange/blue accents.
- The Firestore rule caps `snowstorm-sprint` scores at 180; it must be raised and redeployed (user runs `firebase deploy --only firestore`).

## Approaches considered

**Music**
- **A — chosen by the user:** public-domain carols (Jingle Bells, O Tannenbaum, Deck the Halls) arranged as 8-bit/chiptune and synthesized live with the Web Audio API. No audio file, zero licensing risk, matches pixel style.
- B — free-licensed recording from a music library: more "real" sound, but per-track license checks, multi-MB downloads, style mismatch. Rejected.

**Sleighing Kiel obstacle clarity**
- Chosen: keep obstacles, restyle them with strong outlines and warning colors; push the background trees back visually. Dropping obstacles was the alternative; rejected because it would remove gameplay and change the route.

## Design

### 1. Snow on the Institute (`assets/kiel-christmas-hero.svg`)
- Pixel-stepped white/pale-blue snow caps on the main roof ridge, the central gables and the corner tower roof; thin snow lines on window ledges and the entrance canopy.
- Keep the existing red roof visible beneath (snow as caps/drifts, not full cover) so the building stays recognisable.

### 2. Homepage (`index.html`, `styles.css`)
Feel: a gallery wall. Large dark "museum" space, generous whitespace, few words, each game shown like an exhibited pixel artwork with a small museum-style placard.

```
 Kiel Christmas Arcade                                ♪
 ┌──────────── snowy Kiel artwork, full width ─────────────┐
 │  Choose your                                            │
 │  Christmas mission                         [ Play ↓ ]   │
 └─────────────────────────────────────────────────────────┘

   ┌────────────┐      ┌────────────┐      ┌────────────┐
   │ game art   │      │ game art   │      │ game art   │   ← "framed" pieces,
   │ (framed)   │      │ (framed)   │      │ (framed)   │     soft spotlight glow
   └────────────┘      └────────────┘      └────────────┘
   01 Sleighing Kiel   02 Snowstorm Sprint 03 Supply Chain   ← placard: number,
   Run · Jump          Switch · Duck       Plan · Source        title, 2–3 word verb
   🏆 top 3            🏆 top 3            🏆 top 3            line, tiny top-3
```
- *(Assistant's call)* The framed "artworks" reuse and restyle the existing layered card scenes (pines, road, suppliers, Santa, gifts); no new illustration assets.
- **Remove:** eyebrow lines ("A little festive fun from Kiel", "Three games · one festive challenge"), the "What will Santa do?" heading and its side note, hero paragraph, game description paragraphs, play-time labels, the "Made for a merry Christmas in Kiel" footer text, the nickname explanation sentence.
- **Keep:** site name, one hero headline, one Play button, sound toggle, game names, short verb line, leaderboards (shown compact: top 3 visible; full top 5 still available on hover/tap or on the game page — builder's call), falling snow, pixel assets.
- **Welcome pop-up (first thing a visitor sees):** if no nickname is saved, a small pixel-framed dialog opens over the hub: one name field, a primary button "Let's go ♪" (saves the name, switches sound on, starts the music — the click satisfies browser autoplay rules) and a small secondary "Play without sound" link (saves the name, sound stays off). Short privacy hint inside the dialog: name and scores are public, no real name needed. Empty name is allowed (falls back to a default like "Santa's helper") so nobody is blocked. Returning visitors with a saved nickname don't see it; the name stays editable via the compact field below.
- **Nickname:** a single compact inline field (e.g. near the header or above the gallery) with placeholder text only; the "public to colleagues" privacy note stays reachable in short form (e.g. as the input's helper on focus or a title attribute) since it is a real disclosure.
- **Look:** dark matte background, thin cream frame lines or pixel-border frames around artworks, subtle spotlight gradients above each piece, large confident type (pixel display face for headings, clean sans for the little text that remains), warm gold/cranberry accents, small numbered placards. Hover/tap: artwork lifts slightly, spotlight brightens.
- Mobile: gallery becomes a single column, same placards.
- Game pages get the same header and visual language; trim their extra copy in the same spirit (keep only controls hints and result text needed to play).

### 3. Music and sound (`shared/audio.js`)
- Extend the existing `ArcadeAudio` module with a small chiptune sequencer (square/triangle oscillators, a simple bass + melody, short note envelopes) playing a loop of public-domain carols: Jingle Bells, O Tannenbaum, Deck the Halls.
- Sound stays **off by default**; the existing toggle (persisted in `localStorage`) switches music and effects together. Music starts only after the user turns sound on (also satisfies browser autoplay rules).
- Music plays on the homepage and in all games; low volume, ducks/continues under existing effects (bell, pickup, storm). Each page load restarts the loop (no cross-page continuity needed).
- Pause music when the tab is hidden.
- *(Assistant's call)* When sound is already saved as "on", browsers still block audio until a user gesture: music starts on the first click/tap/key press anywhere on the new page (the user already opted in). The toggle shows "Sound on" throughout.
- `18_last_christmas.mp3` is not used, not referenced, and must not be committed (add to `.gitignore`).

### 4. Santa's Snowstorm Sprint endless (`santas-snowstorm-sprint/game.js`)
- Remove the 180-second end (`MAX_SECONDS`); the run ends only on the existing death condition.
- Difficulty keeps ramping: speed continues to rise; spawn interval shrinks; from roughly 60 s on, obstacle **combinations** appear (e.g. garland directly after a bauble, two lanes blocked so only one escape lane, jump-then-duck sequences). Must remain always technically survivable per pattern (never all three lanes blocked with the same unavoidable action) but by ~3–4 minutes the speed makes it practically impossible.
- Old Snowstorm Sprint scores (capped at 180) are **cleared**: the user deletes the `snowstorm-sprint_*` documents in the Firestore `scores` collection after deploying the new rules.
- Score unchanged: seconds survived. Copy that mentions "180 seconds" / "survive to the end" is updated.
- `firestore.rules` **and** the client-side check in `shared/leaderboards.js`: raise the snowstorm-sprint cap from 180 to the same generous ceiling (e.g. 1,800 s). User redeploys; until then, scores above 180 are rejected by the server.
- Homepage/game copy refers to it as endless (only where text remains).

### 5. Sleighing Kiel obstacle clarity (`sleighing-kiel/game.js`)
- **Snowbank → red-and-white striped barrier** (same hitbox), dark outline.
- **Snowman → "grumpy" snowman**: dark outline, angry brows, cranberry scarf, so it reads as a hazard rather than decoration.
- **Snowballs:** add a dark outline / motion streak so they stand out against snow.
- **Background:** darken/desaturate the parallax ground-level pine trees so they sit visually behind the play layer.
- Hitboxes, positions and scoring unchanged.

## Left to the builder
- Exact pixel-art drawing of snow caps, barrier and snowman.
- Choice of pixel display font (self-hosted or system fallback; no external tracking).
- Exact difficulty curve numbers for Snowstorm Sprint, tuned so ~3–4 minutes is the practical ceiling.
- How the full top-5 leaderboard is revealed on the homepage.
- Chiptune arrangements (must be from the public-domain melodies; no copying of modern arrangements).

## Verification
- Load the hub and each game locally (`python3 -m http.server 8000`) on desktop and a narrow mobile viewport; check no console errors.
- Sound off by default; toggle on starts music; toggle persists across pages.
- Snowstorm Sprint runs past 180 s in a test (e.g. temporarily invulnerable) and difficulty visibly escalates.
- Sleighing Kiel: obstacles distinct from background in screenshots.
- `git status` shows the MP3 ignored.

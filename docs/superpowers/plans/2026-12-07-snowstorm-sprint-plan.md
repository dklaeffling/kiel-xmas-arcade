# Santa's Snowstorm Sprint Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a short, mobile-friendly three-lane auto-runner and show its survival-time leaderboard on the homepage.

**Architecture:** Create a separate canvas game page that reuses the site's pixel-art assets and visual styles. Santa runs automatically through three lanes; keyboard and touch controls change lanes and jump. A run ends on collision or at 180 seconds, then submits survival time through the shared score service.

**Tech Stack:** Existing HTML/CSS/vanilla JavaScript and canvas 2D; shared `shared/leaderboards.js` module from `2026-12-07-shared-leaderboards-plan.md`.

**Spec:** `docs/superpowers/specs/2026-12-07-three-games-shared-leaderboards-design.md`

## Global Constraints

- Working title: **Santa's Snowstorm Sprint**.
- Three lanes, automatic forward motion, lane switching, and jumping; obstacle or snowball collision ends a run.
- End each run at collision or 180 seconds; higher survival time ranks higher.
- Support keyboard, touch, and narrow phone screens; use pixel art and no emoji game art.
- Do not add or run automated tests unless the user asks for testing or verification.

## Review Focus

- Repeated or simultaneous key/touch inputs: one input produces one predictable lane/jump action.
- Lane boundaries: Santa cannot move beyond the left or right lane.
- Jump collision timing: jumping avoids ground hazards only while airborne and cannot bypass a lane-blocking obstacle.
- 180-second cap: it ends exactly once and submits the maximum eligible score.
- Small screens and reduced motion: controls remain reachable and effects do not make play unusable.

---

### Task 1: Add the game page and homepage entry

**Files:**
- Create: `santas-snowstorm-sprint/index.html`
- Create: `santas-snowstorm-sprint/game.js`
- Modify: `index.html`
- Modify: `styles.css`

- [x] Add a third homepage game card with a brief description, approximately 1–3 minute play time, play link, and top-five board container for `snowstorm-sprint`.
- [x] Add a game page with canvas, short controls, result/replay state, back link, and touch controls consistent with the two current game pages.
- [x] Add route and card artwork in the existing pixel Christmas style using existing assets or hand-authored canvas shapes; no emoji.

### Task 2: Implement three-lane running and hazards

**Files:**
- Modify: `santas-snowstorm-sprint/game.js`
- Modify: `santas-snowstorm-sprint/index.html`

- [x] Implement automatic forward movement and three discrete lanes.
- [x] Map left/right and A/D to lane changes; map up/space and the jump touch control to jumping.
- [x] Spawn readable lane hazards and snowballs with enough warning for one simple dodge or jump decision.
- [x] End on collision or the 180-second cap, displaying survival time and replay.

### Task 3: Submit and display the survival record

**Files:**
- Modify: `santas-snowstorm-sprint/index.html`
- Modify: `santas-snowstorm-sprint/game.js`
- Modify: `shared/home-leaderboards.js`

**Interfaces:**
- Consumes `saveBestScore('snowstorm-sprint', elapsedSeconds)` from the shared leaderboard plan.
- Homepage board formats the value as elapsed seconds; higher values sort first.

- [x] Load the shared score module on the game page and submit the final survival time once per run.
- [x] Show saved/unchanged/unavailable feedback without blocking play or replay.
- [x] Load and render the new board on the homepage with longest-survival-first ordering.


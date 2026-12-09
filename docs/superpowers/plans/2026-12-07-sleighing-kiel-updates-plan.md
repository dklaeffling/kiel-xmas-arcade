# Sleighing Kiel Updates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Sleighing Kiel longer and more lively, with jumpable incoming snowballs and a sleigh/tree that follows Santa's jumps with a short delay.

**Architecture:** Keep the existing canvas renderer and controls. Extend the world and scenery, add deterministic snowball hazards to the existing obstacle loop, and animate the sleigh/tree vertical position with a damped follow state. Submit the completion time through the shared leaderboard module.

**Tech Stack:** Existing canvas 2D and vanilla JavaScript; shared `shared/leaderboards.js` module from `2026-12-07-shared-leaderboards-plan.md`.

**Spec:** `docs/superpowers/specs/2026-12-07-three-games-shared-leaderboards-design.md`

## Global Constraints

- Extend the current 3,350-unit route by roughly one third to about 4,400 units.
- Snowballs approach from ahead and can be avoided by jumping; collision causes a brief setback.
- The sleigh/tree rise and land shortly after Santa.
- Only a completed delivery is eligible for the fastest-time leaderboard.
- Do not add or run automated tests unless the user asks for testing or verification.

## Review Focus

- Long route on narrow viewports: camera never exposes the world edge before the finish.
- Snowball collision while jumping: a clear jump-over path is possible and a collision does not soft-lock the player.
- Repeated collisions: hit cooldown prevents frame-by-frame penalty stacking.
- Finish timing: timer starts on the first actual input and stops once at the Institute.
- Missing Firebase configuration: the completion screen and replay still work.

---

### Task 1: Extend route and scenery

**Files:**
- Modify: `sleighing-kiel/game.js`

- [x] Increase `WORLD` from `3350` to approximately `4400` and revise the finishing trigger/building position to match.
- [x] Extend the existing scene composition with additional snowy Kiel landmarks and intermediate scenery so the extra distance feels intentional rather than empty.

### Task 2: Add incoming snowballs and delayed sleigh motion

**Files:**
- Modify: `sleighing-kiel/game.js`

- [x] Add a fixed, spaced set of snowball hazards with clear pixel-art silhouettes and approach motion from ahead of the player.
- [x] Add snowball collision handling using the existing hit cooldown and setback behavior; a successful jump over a ball causes no penalty.
- [x] Track sleigh/tree vertical position and velocity separately from Santa; ease toward Santa's vertical position with a short lag on takeoff and landing.
- [x] Preserve the existing tree/sleigh art, controls, present pickups, obstacle behavior, and Institute finish.

### Task 3: Record fastest completion time

**Files:**
- Modify: `sleighing-kiel/game.js`
- Modify: `sleighing-kiel/index.html`

**Interfaces:**
- Consumes `saveBestScore('sleighing-kiel', elapsedSeconds)` from the shared leaderboard plan.

- [x] Start an elapsed-time clock on first player input, stop it on the single successful finish, and show the formatted time on the result screen.
- [x] Submit the completion time and show saved/unchanged/unavailable feedback without blocking restart.
- [x] Load the shared module as an ES module while preserving the existing canvas start and replay interactions.


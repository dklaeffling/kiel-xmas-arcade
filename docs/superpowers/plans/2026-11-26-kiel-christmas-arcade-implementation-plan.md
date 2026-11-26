# Kiel Christmas Arcade Implementation Plan

> **For agentic workers:** Use the execution approach selected by the human partner, then request a focused review before publication.

**Goal:** Build a festive, responsive website with two short browser games, **Sleighing Kiel** and **Santa's Supply Chain**, ready for a separate public GitHub Pages project site.

**Architecture:** Use a static site with separate pages for the hub and each game. Shared CSS and original lightweight illustrations establish one cozy pixel-art Christmas arcade style; each game has its own small JavaScript module and uses no back-end service.

**Tech Stack:** HTML, CSS, JavaScript, Canvas for the jump-and-run, DOM controls for the supplier strategy game; no runtime dependencies.

**Spec:** [Kiel Christmas Arcade design](kiel-christmas-arcade-design.md)

## Global Constraints

- The landing page describes both games and lets players choose one.
- The games are playable on computers and phones, and each playthrough stays under 10 minutes.
- Publish as a separate public GitHub Pages project site; do not overwrite the user's existing site.
- The site does not need sign-in, accounts, a leaderboard, or a back end.
- Use original visuals; do not assume access to official Institute artwork or logos.
- Use short original sound cues only; keep sound optional and muted until enabled.
- Keep the cost, storm risk, and diversification trade-off visible in **Santa's Supply Chain**.

## Review Focus

- Narrow phone screens and touch input should not hide **Sleighing Kiel** controls or its play area.
- Keyboard input should not trigger page scrolling while playing.
- A storm event should affect only the supplier route described by the game rules; unaffected supplier shipments should still resolve.
- The landing page and game pages should keep text and controls readable over the festive background.
- A restart should reset score, orders, and event state so a new round starts cleanly.

---

### Task 1: Create the shared website shell and visual system

**Files:**
- Create: `index.html` — hub page and navigation to both games.
- Create: `styles.css` — shared layout, colors, responsive rules, and pixel-art treatment.
- Create: `assets/` — original lightweight SVG illustrations and icons.
- Create: `README.md` — project overview and GitHub Pages publishing steps.

- [ ] Build a hub titled **Kiel Christmas Arcade**, with two cards, short game descriptions, and clear play buttons.
- [ ] Establish the common palette: snowy midnight blue, evergreen, cranberry red, warm cream, and golden window-light accents.
- [ ] Add restrained snow and twinkle decoration; preserve strong contrast and keep animation away from key text and controls.
- [ ] Add an optional sound toggle for a few short original cues; keep the page silent until the player enables sound.
- [ ] Make the layout and buttons usable with mouse, keyboard navigation, and phone touch.
- [ ] Write simple publishing instructions for a project site so it can be enabled without changing the user's existing GitHub Pages site.

### Task 2: Build **Sleighing Kiel**

**Files:**
- Create: `sleighing-kiel/index.html` — game screen and instructions.
- Create: `sleighing-kiel/game.js` — player movement, collisions, collectibles, and win/restart state.
- Modify: `styles.css` — game HUD and responsive control styling.
- Create: `assets/kiel/` — original player, tree, presents, and Kiel/Institute scene art.

- [ ] Build one short side-scrolling level with snow, festive lights, and recognizable Kiel/Institute visual cues.
- [ ] Make delivering the oversized tree to the Institute main hall the goal; presents are optional bonus collectibles.
- [ ] Provide keyboard controls on computers and large touch controls on phones.
- [ ] Show a brief finish state with score, a playful Christmas message, and a replay button.

### Task 3: Build **Santa's Supply Chain**

**Files:**
- Create: `santas-supply-chain/index.html` — rules, supplier choices, and results screen.
- Create: `santas-supply-chain/game.js` — order allocation, supplier costs, disruption draw, scoring, and restart.
- Modify: `styles.css` — supplier cards, storm status, and score layout.
- Create: `assets/supply-chain/` — supplier/location icons, parcels, and storm art.

- [ ] Present reshoring, friendshoring, and distant low-cost supplier options with visible cost, capacity, and storm risk.
- [ ] Let players split a fixed batch of presents across suppliers; show the premium paid for safer or diversified sourcing.
- [ ] Resolve a visible random snowstorm/route disruption after sourcing. Concentrated orders can yield the highest score if clear; diversified orders limit exposure if a route is hit.
- [ ] Calculate points from delivered presents and sourcing costs; show a humorous debrief and replay option.

### Task 4: Connect the games for GitHub Pages

**Files:**
- Modify: `index.html` — confirm both game cards link to their game pages.
- Modify: `README.md` — final publish instructions and expected public project URL pattern.

- [ ] Ensure all links and asset paths work from a repository subpath, as used by a GitHub Pages project site.
- [ ] Keep publication steps separate from local development so the finished site can be reviewed before it is made public.
- [ ] Stop before creating or publishing a GitHub repository; publication is a separate final action.

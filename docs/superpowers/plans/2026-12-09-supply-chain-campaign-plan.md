# Supply Chain 4-Week Campaign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the one-shot Supply Chain game with a balanced 4-week campaign: an animated canvas map, a storm forecast, geoeconomics events, an intro screen and EN/DE text.

**Architecture:**
- A pure rules module, `santas-supply-chain/supply-sim.js`, has no DOM and is tested in Node, including a balance simulation.
- A canvas module, `santas-supply-chain/map.js`, draws the map and plays the week animation.
- `santas-supply-chain/game.js` wires the HTML panel (layout B), the intro, the round flow, the leaderboard and the first-game flag.

**Tech Stack:** static HTML/CSS, vanilla ES modules, Canvas 2D, `node --test` (Node 24), Firebase (existing `shared/leaderboards.js`).

**Spec:** `docs/superpowers/specs/2026-12-09-supply-chain-campaign-design.md`

## Global Constraints
- No build step, no dependencies, no new npm packages.
- Minimal text everywhere. German uses informal "du". The game name "Santa's Supply Chain" stays English.
- All visible text goes through `shared/strings.js` (EN and DE have identical keys and placeholders, enforced by `tests/i18n.test.js`). Use `t()`, `setText()` and `data-i18n`, and re-render on `arcade:langchange`.
- Cache busting: whenever `shared/strings.js` changes, bump its `?v=` inside `shared/i18n.js` **and** bump `i18n.js?v=` identically in all 10 importers. New value: `20261209-8` for both. Bump `styles.css?v=` in every page that links it, and `game.js?v=` in the Supply page.
- Original pixel art only. Copy fixed by the spec (intro, headlines, end titles) is used verbatim in English.
- Never deploy Firebase rules (the user does that). Never `git add` `HANDOFF.md`, `PROJECT_CONTEXT.md`, `CLAUDE.md`, `AGENTS.md` or `.superpowers/`. Never push without the user's approval.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Respect `prefers-reduced-motion` (the watch animation jumps to its end state).

## Review Focus
1. **Double click or tap on Send** while a week is resolving must not resolve twice or skip a week. A test in Task 1 pins this: the result of `resolveWeek` is a new state and the input is never mutated. Task 7's UI disables Send during the watch phase.
2. **Switching language mid-game** (during the intro, the decide phase, the watch animation and the end screen) must re-render all panel text and the canvas labels without losing state. Checked in the browser in Task 8.
3. **Storage disabled or throwing** (private mode): the first-game flag must fail open, giving the fixed scenario and no crash. Pinned by a test in Task 2 (`firstGameFlag` with a throwing storage).
4. **Firebase rules not yet deployed:** saving the new game id is rejected. The game shows "Not saved" and the end screen still works. Checked in the browser in Task 8.
5. **Phone width (about 375 px):** the panel stacks under the map, all supplier rows fit, and +/− buttons are at least 34 px. Checked in Task 8.

---

### Task 1: Rules engine (`supply-sim.js`)

**Files:**
- Create: `santas-supply-chain/supply-sim.js`
- Test: `tests/supply-sim.test.js`

**Interfaces:**
- Produces:
  - `CONFIG`:
    ```js
    { weeks:4, demand:[3,4,5,6], startCoins:10, weeklyIncome:8, presentValue:5, storageFee:0.5,
      suppliers:{
        home:{price:3,lead:0,capacity:3},
        friend:{price:2,lead:0,capacity:4},
        distant:{price:1,lead:2,capacity:8}
      } }
    ```
    Lead 0 means the parcels arrive in the same week and serve that week's demand.
  - `SUPPLIERS = ['home','friend','distant']`.
  - `EVENTS = ['canal','tariff','exportControls','energy','balticDeal','iceberg','boom','calm']`.
  - A scenario week has the shape `{ risk:{friend:number, distant:number}, storm:'friend'|'distant'|null, event:string, outlook:'calm'|'snowy'|'stormy' }`. The scenario is `{ id:string, weeks:[4 of those] }`. Task 2 creates scenarios; tests here build them by hand.
  - `newGame(scenario) → state`:
    ```js
    { scenario, week:0, coins:startCoins+weeklyIncome, stock:0,
      pipeline:[], served:0, spent:0,
      ordered:{home:0,friend:0,distant:0}, reports:[] }
    ```
    `week` is a 0-based index. Each pipeline item is `{supplier, qty, arriveWeek, delayed:boolean}`.
  - `orderLimits(state) → { home|friend|distant: {price:number, capacity:number, available:boolean} }`, after this week's event.
  - `orderCost(state, orders) → number`.
  - `resolveWeek(state, orders) → { state, report }`. It is pure and never mutates its input. It throws `RangeError` when an order is negative, a non-integer, over capacity, for an unavailable supplier, over the coins, or the game is over.
  - `report` has the shape:
    ```js
    { week, event, storm, orders, cost,
      arrived:{home,friend,distant}, delayed:{home,friend,distant}, melted,
      demand, served, stored, fee }
    ```
  - `isOver(state) → boolean`, `finalScore(state) → integer` (`presentValue*served − spent`).
  - `endTitle(state) → string`. It returns one of the keys:
    - `supply.title.comparative`
    - `supply.title.interdependence`
    - `supply.title.derisking`
    - `supply.title.autonomy`
    - `supply.title.justInCase`
    - `supply.title.bullwhip`
  - `SCORE_BOUNDS = {min:-60, max:100}`, `theoreticalBounds(config=CONFIG) → {min, max}`.

**Resolution order for week `w`** (this is the algorithm the tests pin):
1. Validate the orders and pay their cost (`coins -= cost`, `spent += cost`, `ordered += orders`).
2. Push the shipments to the pipeline with `arriveWeek = w + lead`, plus 1 for `distant` when `event==='canal'`.
3. Arrivals are the pipeline items with `arriveWeek === w`.
4. If `storm` is set, the not-yet-delayed arrivals from that supplier become `delayed:true` with `arriveWeek = w+1`. Home is never hit.
5. If `event==='iceberg'`, `melted = floor(remaining distant arrivals / 2)`, removed from the arrivals.
6. `available = stock + arrived`, `served += min(demand[w], available)`, `stock = available − servedThisWeek`.
7. `fee = min(coins, ceil(stock * storageFee))`; `coins -= fee`; `spent += fee`.
8. `week += 1`. If the game isn't over, `coins += weeklyIncome`.

**Event effects in `orderLimits`:**

| Event | Effect |
|---|---|
| `tariff` | distant price +1 |
| `exportControls` | distant not available |
| `energy` | home price +1 |
| `balticDeal` | friend price −1 |
| `boom` | every price −1, minimum 1 |

- [ ] **Step 1: Write failing tests** in `tests/supply-sim.test.js`. Use a helper `scenario(weeks)` that fills calm weeks (`{risk:{friend:0,distant:0},storm:null,event:'calm',outlook:'calm'}`) with overrides. Tests:
  - `'new game starts in week 1 with 18 coins and no stock'`
  - `'same-week suppliers serve this week; Faraway arrives two weeks later'`: order distant 3 in week 0; then `report.arrived.distant` is 0 in weeks 0 and 1 and 3 in week 2.
  - `'unmet demand is lost, surplus is stored and charged half a coin each, rounded up'`: home 3 + friend 4 in week 0 gives served 3, stock 4, fee 2.
  - `'storm delays that route by one week and the delayed parcels arrive safely'`: storm `friend` in weeks 0 and 1 gives arrived.friend 0 in week 0 and 4 in week 1.
  - `'parcels delayed past week 4 miss Christmas'`: storm on friend in week 3, so served excludes them.
  - `'canal event adds one week to Faraway orders placed that week, which then face the storm of their new week'`.
  - `'each event changes prices or availability as specified'`: one assert per event.
  - `'iceberg melts half (rounded down) of arriving Faraway parcels'`.
  - `'fee never pushes coins below zero and an unpaid fee is not counted as spent'`.
  - `'invalid orders throw RangeError'`: over capacity, over coins, unavailable, negative, 1.5, after week 4.
  - `'resolveWeek never mutates its input state'`: `structuredClone` before, `deepEqual` after.
  - `'score is 5 × on-time presents − coins spent and always an integer'`.
  - `'theoretical bounds fit inside SCORE_BOUNDS'`: `theoreticalBounds()` is −42…90, which lies within −60…100.
  - `'end title follows how the game went'`: one hand-built game per title.
- [ ] **Step 2: Run** `node --test tests/supply-sim.test.js`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `supply-sim.js`** per the interfaces and algorithm above. End-title thresholds are the builder's call. Document them in a comment, and make the tests use clear-cut games.
- [ ] **Step 4: Run** `node --test tests/supply-sim.test.js`, then `npm test`. Expected: all PASS.
- [ ] **Step 5: Commit** `feat(supply): pure rules engine for 4-week campaign`.

### Task 2: Scenarios, seeded RNG and the first-game flag

**Files:**
- Modify: `santas-supply-chain/supply-sim.js`
- Test: `tests/supply-sim.test.js`

**Interfaces:**
- Consumes: the scenario week shape from Task 1.
- Produces:
  - `mulberry32(seed) → () => number`.
  - `createScenario(seed:number) → scenario` (id `'r' + seed`).
  - `FIRST_SCENARIO` (id `'first'`).
  - `outlookFor(risk) → 'calm'|'snowy'|'stormy'`.
  - `FIRST_GAME_KEY = 'kiel-christmas-arcade-supply-played'`.
  - `firstGameFlag(storage) → { isFirst():boolean, markPlayed():void }`. It fails open: any throw means `isFirst()` is true and `markPlayed()` is a no-op.
  - `pickScenario(flag, randomSeed) → scenario` (`FIRST_SCENARIO` if first, otherwise `createScenario(randomSeed)`).

**How `createScenario` draws each week:**
- `friend` risk and `distant` risk come from ranges the builder tunes. Start with `friend ∈ [0.1, 0.35]` and `distant ∈ [0.2, 0.5]`.
- The storm uses one draw `u`: `u < friend → 'friend'`, `u < friend+distant → 'distant'`, otherwise `null`.
- The event comes from the deck, at most once per scenario except `calm`.
- The outlook is `outlookFor(risk)`.

**`FIRST_SCENARIO`** is hand-made and contains `canal` and `exportControls`, plus one early week where friendshoring pays off (for example `balticDeal` in week 1 with no friend storm).

- [ ] **Step 1: Write failing tests:**
  - `'same seed gives the same scenario; different seeds differ'`
  - `'storm draw matches the shown probabilities'`: over 20,000 seeds, the share of week-0 friend storms is within ±0.02 of the mean friend risk.
  - `'events never repeat within a scenario (except calm)'`
  - `'first scenario contains the canal blockage and export controls and is identical every call'`
  - `'first-game flag: first until marked; fails open when storage throws'`: one storage object with a Map, and one whose methods throw.
  - `'pickScenario uses the fixed scenario only for the first game'`
- [ ] **Step 2: Run** `node --test tests/supply-sim.test.js`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(supply): seeded scenarios, fixed first scenario, first-game flag`.

### Task 3: Balance simulation and tuning

**Files:**
- Create: `tests/supply-balance.test.js`
- Modify: `santas-supply-chain/supply-sim.js` (tuned numbers only)
- Modify: `docs/superpowers/specs/2026-12-09-supply-chain-campaign-design.md` (a "Final numbers" line)

**Interfaces:**
- Consumes: `newGame`, `orderLimits`, `resolveWeek`, `finalScore`, `createScenario`, `FIRST_SCENARIO`, `CONFIG`.

**Strategies** (test-local functions `(state) → orders`). Each one buys only what is still needed: remaining demand plus the arrivals already in its pipeline, capped by capacity and coins.

| Strategy | What it buys |
|---|---|
| `allFaraway` | distant early, as much as needed for weeks w+2 onwards |
| `allNorthPole` | home only |
| `allBaltic` | friend only |
| `evenSpread` | about a third from each, where possible |
| `adaptive` | Reads `orderLimits`, this week's `risk` and future outlooks, stock and remaining demand. It fills the coming weeks with distant when the outlook is calm and Faraway is available, covers this week's gap with the cheapest same-week supplier whose risk is below 0.3, and uses home otherwise. |

When a fixed strategy can't buy from its supplier, it falls back to the next-cheapest available one (spec).

- [ ] **Step 1: Write the test** `'balance: reacting to forecast and events beats every fixed strategy'` over seeds 1…2000. Assert:
  - The mean of `adaptive` is greater than the mean of every other strategy.
  - For each fixed strategy, the share of seeds where it scores more than `adaptive` is at most 0.40.
  - The 90th minus the 10th percentile of `adaptive` is at most 35.
  - The `adaptive` score on `FIRST_SCENARIO` lies between the 25th and 75th percentile of the random scores.

  On failure, print the means and shares (`t.diagnostic`).
- [ ] **Step 2: Run** `node --test tests/supply-balance.test.js`. Expected: probably FAIL with the starting numbers. Read the printed means and shares.
- [ ] **Step 3: Tune** `CONFIG`, the risk ranges, the event effects and `FIRST_SCENARIO` until the test passes. Keep the rules' shape as the spec describes it. Re-run the Task 1 and Task 2 tests after each change, and update hard-coded numbers in them only where they test a tuned value.
- [ ] **Step 4: Run** `npm test`. Expected: all PASS. Write the final numbers into the spec under "Final numbers".
- [ ] **Step 5: Commit** `test(supply): balance simulation; tuned campaign numbers`.

### Task 4: Leaderboard v2 id and Firebase rules (rules file only)

**Files:**
- Modify: `shared/leaderboards.js:9`
- Modify: `shared/home-leaderboards.js:9`
- Modify: `index.html:65` (`data-leaderboard`)
- Modify: `firestore.rules`
- Test: `tests/supply-sim.test.js`

**Interfaces:**
- Produces: game id `'santas-supply-chain-v2'`, used by Task 7's `saveBestScore`.

- [ ] **Step 1: Write the failing test** `'leaderboard config and Firestore rules allow exactly SCORE_BOUNDS for the v2 id'`. It reads `shared/leaderboards.js` and `firestore.rules` as text (`fs.readFileSync`) and regex-checks that:
  - `santas-supply-chain-v2` appears with min −60 and max 100 in both files;
  - the id is in the rules' `gameId in [...]` list.
- [ ] **Step 2: Run** `node --test tests/supply-sim.test.js`. Expected: FAIL.
- [ ] **Step 3: Make the changes.**
  - Rename the `GAMES` key to `"santas-supply-chain-v2": { direction:"desc", min:-60, max:100 }`.
  - Use the same key in the home formatter and in the homepage `data-leaderboard`.
  - In `firestore.rules`, replace the old id with the new one in the list, and the range clause with `-60 … 100`.
  - Bump the `?v=` of the files you changed wherever they are imported. Check with `grep -rn "leaderboards.js?v"`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(supply): new leaderboard id and score range (rules need deploy by user)`.

### Task 5: Strings (EN/DE)

**Files:**
- Modify: `shared/strings.js`, `shared/i18n.js` (strings `?v=`), and all `i18n.js?v=` importers
- Test: `tests/i18n.test.js`

**Interfaces:**
- Produces the keys used by Tasks 6–7. English text is from the spec, verbatim where it is fixed there; German is the builder's, short and using "du".

| Group | Keys | Content |
|---|---|---|
| Intro | `supply.intro.title`, `.order`, `.forecast`, `.news`, `.plan`, `.goal`, `supply.start` | Intro lines from the spec, plus "Start week 1" |
| HUD and panel | `supply.hud.week` (`WEEK {n}/{total}`), `supply.kiel` (`Kiel needs {need} · stock {stock}`), `supply.send` (`Send week {n}`), `supply.help` (aria-label of the ? button) | |
| Suppliers | `supply.home.name`, `supply.friend.name`, `supply.distant.name` (short: North Pole / Baltic / Faraway), `supply.weeks.now` (`now`), `supply.weeks.later` (`{n} wk`) | |
| Forecast | `supply.outlook.calm`, `.snowy`, `.stormy` (aria text), `supply.resilience` | |
| Events | `supply.event.<id>.title`, `supply.event.<id>.effect` for each id in `EVENTS` | Headlines from the spec |
| Week result | `supply.result.week` (`Week {n}: {served} of {demand} on time`) | |
| End | `supply.end.score` (`On time {served}/{total} · coins {spent} · score {score}`), and the six `supply.title.*` keys from Task 1 | |

Also:
- Keep `supply.fewer` and `supply.more` (the aria labels).
- Delete every other obsolete `supply.*` key, and the old storm-message test in `tests/i18n.test.js`.

- [ ] **Step 1: Write the failing test** `'every Supply Chain key used by the game exists in both languages'`. Import `EVENTS` from `supply-sim.js` and check the event keys, the six title keys and the list above in `STRINGS.en`.
- [ ] **Step 2: Run** `node --test tests/i18n.test.js`. Expected: FAIL.
- [ ] **Step 3: Edit the strings, delete obsolete keys and the old storm test, and bump the versions** (Global Constraints).
- [ ] **Step 4: Run** `npm test`. Expected: PASS. Check that `grep -rn "i18n.js?v=" --include=*.html --include=*.js . | grep -vc 20261209-8` prints `0`.
- [ ] **Step 5: Commit** `feat(supply): EN/DE text for campaign, intro, events and titles`.

### Task 6: Page layout B and the canvas map (`index.html`, `styles.css`, `map.js`)

**Files:**
- Modify: `santas-supply-chain/index.html` (rewrite of `.supply-game`)
- Modify: `styles.css` (replace the old `.supplier-*` / `.storm-reveal` rules that are no longer used; add `.supply-*` layout-B rules)
- Create: `santas-supply-chain/map.js`

**Interfaces:**
- Consumes: the scenario week shape and `report` (Task 1), and `t()`.
- Produces:
  - `createMap(canvas) → { draw(state), play(report, state) → Promise<void>, skip(), resize() }`.
    - `draw` shows the look/decide view: routes, % labels for this week's `risk`, parcels in the pipeline placed by `arriveWeek`, the storm cloud drifting in the forecast zone, and Kiel's stock.
    - `play` animates one week in about 6–8 s:
      - new shipments leave;
      - arrivals travel into Kiel;
      - the storm moves onto its route, and hit parcels stop with a red mark;
      - melting, if the iceberg event fired;
      - the Kiel counter fills.
      - It resolves at the end, or at once if `skip()` is called or reduced motion is on.
  - The DOM ids Task 7 uses:
    - the canvas `#supply-map`, inside `.canvas-wrap`;
    - HUD chips `#hud-week` and `#hud-coins`;
    - `#kiel-line` and `#kiel-bar`;
    - `#forecast` (3 cells);
    - `#event-card` with `#event-title` and `#event-effect`;
    - rows `.supply-row[data-supplier]`, each with `[data-step="-1"]`, `[data-step="1"]`, `[data-count]`, `[data-price]`, `[data-lead]` and `[data-risk]`;
    - `#send-button`, `#help-button`;
    - `#intro` (an overlay over the map, with `[data-i18n]` lines and `#start-button`);
    - `#week-result` (`aria-live="polite"`);
    - `#end-screen` (holds the `.new-best[data-new-best]` banner, `#end-title`, `#end-score` and `#leaderboard-status`), `#replay-button`.
- The canvas has a 640×400 internal size, `image-rendering:pixelated`, and is drawn with `rect` helpers like the other games. Kiel shows the Institute crop from `assets/kiel-christmas-hero.svg`, the same way `drawBuilding` does in `sleighing-kiel/game.js:118-125`. It is scaled down, with a fallback block if the image hasn't loaded.
- Layout: a two-column grid (map about 1.55fr, panel about 1fr). It stacks at `max-width:760px`, map first.

- [ ] **Step 1: Write the HTML and CSS skeleton**, and a temporary `game.js` stub that only calls `createMap(...).draw(newGame(FIRST_SCENARIO))`.
- [ ] **Step 2: Implement `map.js`**: the static draw first, then `play`.
- [ ] **Step 3: Run the site locally:** `python3 -m http.server 8765` from the repo root, in the background. Open `http://localhost:8765/santas-supply-chain/` in Chrome. Screenshot at desktop width and at 375 px. Expected: map left, panel right; stacked on narrow screens; no console errors.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(supply): layout B page and animated pixel map`.

### Task 7: Game flow (`game.js`)

**Files:**
- Modify: `santas-supply-chain/game.js` (full rewrite)

**Interfaces:**
- Consumes:
  - `supply-sim.js`: `newGame`, `orderLimits`, `orderCost`, `resolveWeek`, `isOver`, `finalScore`, `endTitle`, `firstGameFlag`, `pickScenario`, `CONFIG`;
  - `createMap`;
  - `t`, `setText`;
  - `getNickname`, `saveBestScore('santas-supply-chain-v2', score)`.

**Flow:**
1. **Intro** (shown on load; `#help-button` reopens it at any time; Start closes it).
2. **Decide:** +/− change `orders`, clamped by `orderLimits` and coins. Tags show price, lead and this week's risk %. The Kiel line shows demand and stock, the forecast shows this week's risk and the outlook icons for the coming weeks, and the event card is shown. In week 1 of a first game, add a `.hint` pulse on the + buttons and on Send.
3. **Send:** disable all controls, `resolveWeek`, `await map.play(report, newState)` (a click or tap on the map calls `skip()`), write `#week-result`, re-enable for the next week.
4. **After week 4:**
   - mark the flag as played;
   - show the end screen with `t(endTitle)` and the score line;
   - save as the existing games do (`…`, then 'Not saved' or the New best banner; `score.addName` without a name);
   - play `bell` or `storm` via `window.ArcadeAudio` like before.
5. **Replay:** a fresh `newGame(pickScenario(flag, randomSeed))` without reloading the page. Reset all panel state, hide the end screen, skip the intro.
6. **`arcade:langchange`:** re-render the panel and redraw the map (labels) in every phase.

- [ ] **Step 1: Implement the flow.**
- [ ] **Step 2: Browser check** (local server from Task 6). Play a full first game:
  - the intro appears;
  - week 1 hints show;
  - 4 weeks animate;
  - the end title and score show;
  - the leaderboard status shows "Not saved" (rules not deployed). Expected, and acceptable until the user deploys.

  Then play again: a different (random) scenario and no intro. Expected: no console errors.
- [ ] **Step 3: Run** `npm test`. Expected: PASS.
- [ ] **Step 4: Commit** `feat(supply): campaign flow, intro, end titles and replay`.

### Task 8: Verification, docs and handoff

**Files:**
- Modify: `README.md` (rewrite the Supply Chain section: rules in 3 lines; note that `firestore.rules` must be deployed for the v2 board)
- Modify (gitignored, not committed): `HANDOFF.md`, `PROJECT_CONTEXT.md`
- Check: `index.html` homepage card (the "Plan · Source" verbs stay)

- [ ] **Step 1: Browser checks for every Review Focus item:**
  - double-click Send;
  - switch language during the intro, decide, watch and end phases;
  - open the page with `localStorage` blocked (DevTools, or simulate by temporarily throwing in the console);
  - "Not saved" without deployed rules;
  - 375 px width;
  - reduced motion (DevTools rendering emulation).

  Fix anything found with a test first where it is in `supply-sim.js`.
- [ ] **Step 2: Run** `npm test`. Expected: all PASS. Read the total count.
- [ ] **Step 3: Update `README.md`; update `HANDOFF.md`** with the user's to-dos:
  - deploy `firestore.rules`: `firebase deploy --only firestore:rules`, run by the user;
  - test on a phone.
- [ ] **Step 4: Commit** `docs(supply): README for campaign and v2 leaderboard`. Do not push: ask the user first.

# Santa's Supply Chain as a 4-week campaign: design (2026-12-09)

## Intent
The current Supply Chain game is one decision followed by one card draw. "All parcels to Faraway" always has the best expected value, so the game is a coin flip, not a strategy game. It is also visually a form: cards, +/− buttons and a text result. The user wants a game of **2–3 minutes with several real decisions**, an **animated pixel map** with a **storm forecast** and **geoeconomics events**. Audience: Kiel Institute colleagues, many of them trade economists, so the copy should carry light trade and geoeconomics jokes.

## Goals
- Several decisions per game, where no fixed strategy always wins; reacting to the forecast and events should pay.
- A map that comes alive: sleds and ships travel, storms drift, delayed parcels visibly get stuck, and Kiel's stock fills up.
- A short intro screen with the scenario and the rules.
- Trade-economist jokes in the intro, event headlines and end titles.
- EN/DE like the rest of the arcade; best score on the existing leaderboard.

## Non-goals / anti-goals
- Not a spreadsheet: as little text as possible (arcade-wide rule). Numbers sit in small tags, not sentences.
- No dominant strategy. If simulation shows one fixed plan always wins, the design has failed even if it runs.
- No build step and no dependencies: static HTML/CSS and vanilla ES modules, like the other games.
- No copyrighted music, art or game recreation.

## Decisions made with the user
- **Direction:** a 4-round campaign (the Advent weeks), not a single dramatic draw.
- **Randomness:** the first finished game in a browser uses one **fixed scenario**, the same for everyone. Every later game is a **new random scenario**. "First" is remembered in `localStorage`, under the key `kiel-christmas-arcade-supply-played`, set once week 4 resolves. A new device or browser gets the fixed scenario again; that's accepted.
- **Leaderboard:** the **best score across all games** counts, the same as the other games.
- **Layout B:** the map is on the left and the control panel on the right; on phones they stack, map first. The panel holds, in order:
  1. Kiel demand/stock line with bar;
  2. 3-week forecast strip;
  3. this week's event card;
  4. three supplier rows: icon, name, − count +, and tags for price, delivery time and risk %;
  5. the Send button.

  The HUD chips on the map show the week (`WEEK 2/4`) and coins. The mockup is in `.superpowers/brainstorm/` (gitignored).
- **Intro screen** over the map before week 1, with a Start button and a small **?** button to reopen it. Copy (EN; DE equivalent, informal "du"):
  > **Christmas is coming, and Kiel needs presents every Advent week.**
  > 🏔️⚓🚢 **Source** from three workshops: reshoring, friendshoring or offshoring.
  > ⛈️ **Watch the forecast:** storms delay parcels by one week.
  > 📰 **React to the news:** tariffs, blocked canals, export controls.
  > 📦 **Just-in-time or just-in-case?** Faraway takes 2 weeks, and surplus waits in the Kiel warehouse.
  > **Deliver as many presents on time as you can, for as few coins as possible.**

  The final art uses pixel sprites; emoji in the copy are placeholders the builder may replace with small inline sprites. In week 1, a first-time player gets a brief highlight of the + buttons and the Send button.
- **Event headlines:** one card per week, drawn from this deck. Effects are the starting values.

  | Headline | Effect |
  |---|---|
  | 🚧 "Chokepoint blocked! Canal closed." | Faraway orders this week take +1 week. |
  | 💸 "Tariff man strikes again." | Faraway costs +1 this week. |
  | 🛑 "Export controls on toy chips." | Faraway can't be ordered this week. |
  | ⚡ "Energy price shock at the North Pole." | North Pole costs +1 this week. |
  | 🤝 "Baltic free trade deal signed." | Baltic costs −1 this week. |
  | 🧊 "Iceberg trade costs: literally." | Half (rounded down) of the Faraway parcels arriving this week melt away. |
  | 📈 "Kiel Trade Indicator: shipping is booming." | All prices −1 this week, minimum 1. |
  | (quiet week) "Calm seas." | No effect. |

- **End titles** picked from how the game went (the builder sets the thresholds):

  | Title | When |
  |---|---|
  | "Comparative advantage!" | mostly Faraway, good outcome |
  | "Weaponised interdependence." | mostly Faraway, bad outcome |
  | "De-risking." | spread across suppliers |
  | "Strategic autonomy." | mostly North Pole |
  | "Just-in-case champion." | large leftover stock |
  | "Bullwhip effect." | too few presents on time |

- One line in the forecast strip: *"Resilience premium: priceless."* German uses the established loanwords (Friendshoring, Just-in-time, Chokepoint, Entkopplung where needed).

## Rules (starting values; final numbers come from the balance simulation)
- **Weeks:** 4. Demand per week is 3, 4, 5, 6 (18 in total). Unmet demand in a week is lost, so there is no backfilling later.
- **Coins (builder's call):** start with 10, plus +8 at the start of each week (unspent coins carry over; ~42 in total). You can't spend more than you have. Orders are paid when placed; nothing is refunded (melted parcels, parcels that miss Christmas).
- **Score:** `5 × presents on time − coins spent`. Coins spent covers orders and storage actually paid (a fee that can't be paid is waived, not counted). Unspent coins therefore count implicitly. The score is an integer. With these numbers the score lies between −(total coins) and 5 × total demand (−42…90).
- **Suppliers:**

  | Supplier | Price | Arrives | Capacity per week | Storm risk |
  |---|---|---|---|---|
  | North Pole (reshoring) | 3 | same week | 3 | none |
  | Baltic partner (friendshoring) | 2 | same week | 4 | medium |
  | Faraway port (offshoring) | 1 | 2 weeks later | 8 | high |

- **Storm:**
  - Each week, at most one route is hit (or none).
  - The forecast for the current week shows the **true probabilities** per route, as % on the map and in the tags. The draw uses exactly those numbers.
  - Later weeks show only a coarse icon (calm, snowy or stormy) that hints at that week's distribution.
  - Storm risk applies in the week a shipment **arrives** in Kiel. So a Faraway order from week 1 faces the week-3 storm, which was only vaguely known at order time.
  - A hit shipment is delayed by one week and then arrives for sure (it is not hit again). A shipment delayed by the chokepoint event is exposed to the storm in its new arrival week, like any arrival. Parcels delayed past week 4 miss Christmas.
- **Warehouse:**
  - Each week, arrivals plus stock serve the demand.
  - Surplus is stored and costs ½ coin per parcel per week, rounded up per week.
  - The fee is paid at the end of the week. If coins run short, it goes to 0, never negative.
- **Scenario:** a seeded sequence of 4 weeks. Each week has a storm probability per route, the actual storm draw and one event card. Random games get a random seed. The fixed first-game scenario is hand-made and should be interesting. It includes the canal blockage and export controls, and an early week where friendshoring pays off. It must sit inside the normal difficulty band, not be easier or harder.

## Balance requirement (tested)
A Node simulation (part of `npm test`) plays many seeded games with these fixed strategies:
- all Faraway, ordered early;
- all North Pole;
- all Baltic;
- an even spread;
- a simple adaptive heuristic that reads the current forecast, the event and the remaining demand.

When a fixed strategy can't follow its plan (out of coins, capacity, export controls), it buys as much as it can from its supplier and puts the rest on the next-cheapest available supplier.

Pass conditions (builder's call on the exact measures), over at least 2,000 seeded scenarios:
- The adaptive heuristic's mean score beats every fixed strategy's mean.
- No fixed strategy scores higher than the adaptive heuristic in more than 40 % of scenarios.
- The adaptive heuristic's 10th–90th percentile score range is at most 35 points, so no seed is a giveaway.
- The fixed first scenario's adaptive score lies between the 25th and 75th percentile of random scenarios.
- The theoretical score bounds of the final numbers fit inside the leaderboard bounds (a test checks this).

The builder tunes the numbers above until these hold and records the final numbers in the spec or README.

## Approaches considered
1. **Chosen:** the canvas map and the HTML panel are separate, and a pure rules module drives both. The canvas matches the pixel look and smooth animation of the other two games. The HTML panel keeps i18n (`data-i18n`, `setText`, `arcade:langchange`), phone layout and accessibility working as today. The pure module makes rules, scenarios and balance testable in Node.
2. **Map built from page elements (SVG/DOM)**, as in the mockup: quicker to start, but storms, stuck parcels and multi-week animation get fiddly, and it would look different from the other games.
3. **Everything on canvas, panel included:** the most uniform look, but i18n, buttons, phone layout and accessibility would have to be rebuilt by hand.

## Architecture
- `santas-supply-chain/supply-sim.js`: pure, with no DOM.
  - Seeded RNG;
  - scenario generation (random from seed, plus the fixed first scenario);
  - game state;
  - `orderLimits(state)` (prices, capacities and availability after the event);
  - `resolveWeek(state, orders)`, which returns the new state plus a week report: shipments dispatched, hit or delayed, arrived, served, stored and fees;
  - final score and end title.
- `santas-supply-chain/game.js`: panel UI, intro, the round flow (look → decide → watch), the leaderboard save and the first-game flag.
- `santas-supply-chain/map.js` (or inside `game.js` if small): canvas drawing and the "watch" animation.
  - Shows the North Pole, the Baltic harbour, the Faraway port and the canal.
  - Kiel is shown with the Institute building, which the arcade already draws in Sleighing Kiel; reuse its look.
  - Shows the routes with % labels, parcels in transit on their routes, and the drifting storm cloud with its forecast zone.
  - The watch phase lasts about 6–8 s and can be skipped with a click or tap.
  - It respects `prefers-reduced-motion`.
- `index.html` is rewritten for layout B; `styles.css` gets new panel styles; `shared/strings.js` gets all new EN/DE keys and drops obsolete `supply.*` keys.
- `tests/supply-sim.test.js`: rules (lead time, capacity, storm delay, event effects, warehouse fee, score, integer, coin floor), seeded determinism, the fixed first scenario identical every time, and the balance test.
- After a week resolves, the panel announces the result in a short live-region line, for example "Week 2: 5 of 6 on time".

## Leaderboard and Firebase (needs the user)
- The score range changes from −12…12 to the formula's bounds plus a margin: −60…100 in the leaderboard config and `firestore.rules` (a test checks the tuned numbers fit). Old scores were on a different scale and would sit on the same board.
- **Builder's call:** switch to a new game id, `santas-supply-chain-v2`, so old entries are simply ignored and nothing has to be deleted. Update the `GAMES` entry in `shared/leaderboards.js`, the home-board formatter and the board id in `index.html`.
- `firestore.rules` must allow the new id and range. **The user deploys the rules**: the assistant never deploys. The game must show "Not saved" gracefully until the rules are deployed.

## Constraints
- Static site, no dependencies, cache-busting `?v=` strings. Every importer of `i18n.js` uses the identical query string.
- Minimal text, informal German "du", game name stays English.
- Copyright-safe: original pixel art only.

## Left to the builder
- Exact pixel art and map geography; animation timing and easing.
- Exact German wording and the threshold values for end titles.
- The final balanced numbers, within the rules' shape above.
- Whether map drawing lives in its own file.
- The exact layout of the week-result moment, kept minimal.

## Final numbers (after the balance simulation, 2026-12-09)
- **Demand per week:** 2, 4, 6, 8 (20 in total; it builds to a Christmas rush).
- **Coins:** start with 10, plus +6 each week (34 in total). Score range: −34…100.
- **North Pole:** price 3, capacity 2. **Baltic:** price 2, capacity 3. **Faraway:** price 1, capacity 8, arrives 2 weeks later.

  The two same-week suppliers deliver at most 5 parcels per week together. Late weeks therefore need Faraway or stockpiling, and that is where planning pays off.
- **Storm risk ranges:** Baltic 0–50 %, Faraway 20–50 %. The chance of a calm event week is 25 %.
- **Simulation results** (2,000 random scenarios):

  | Strategy | Mean score | Beats the reacting player in |
  |---|---|---|
  | Reacting player | 47.7 | — |
  | All Faraway | 45.4 | 33 % |
  | Even spread | 39.1 | 17 % |
  | All Baltic | 38.8 | 21 % |
  | All North Pole | 32.9 | 11 % |

  The reacting player's 10th–90th percentile range is 31–61. The first scenario scores 55 (the 25th–75th percentile range is 41–56).

## Addendum: clarity pass (2026-12-09, after the user's first play)
User feedback: unclear what to do, unclear whether a storm hits (one cloud sat on Faraway only), and unclear what happened after sending. Decisions made with the user:

**Before deciding**
- A task line each week: "Week n: Kiel needs X presents. Order with +, then send."
- First game, week 1: three pointers shown one after another, each with "Got it":
  1. what Kiel needs;
  2. the supplier rows (price, arrival, storm risk);
  3. the Send button.
- Tags show the arrival week ("arrives W3" or "this week") instead of travel time.
- The Kiel bar shows the plan:
  - green: safe presents (stock, the North Pole, already-delayed parcels);
  - striped: presents at storm risk (Baltic or Faraway parcels arriving this week);
  - empty: the gap.

  A two-item legend sits under the bar.

**The forecast**
- One cloud per sea route, sized and darkened by its chance and labelled "⛈ 30 %". The North Pole route reads "no storms". The old single forecast zone is removed.
- One rule line: "At most one route gets a storm. Parcels on it arrive one week late." The "Resilience premium" joke moves to the end screen.

**After sending**
- The animation shows the storm explicitly:
  - The hit route's cloud moves onto the parcels, darkens and rains, and a lightning bolt flashes.
  - Hit parcels drop into the sea and bob there with a "late" tag. They also show bobbing on next week's map, and arrive that week.
  - In Christmas week, hit parcels sink: "missed Christmas".
  - Without a storm, the clouds drift off and a sun appears.
- A banner on the map states the outcome: "⛈ Storm on the Baltic route! 3 parcels delayed", or "None of your parcels were there", or "☀ No storm this week".
- Afterwards, a week summary sits over the map, with a "Next week →" button ("To Christmas →" after week 4):
  - on time;
  - arrived, per supplier;
  - delayed, and which week they now arrive;
  - missed Christmas;
  - melted;
  - coins spent;
  - in the warehouse.
- A week-by-week row in the panel shows past weeks, for example "W1 2/2 ✓ · W2 1/4 ⛈".

**Rules unchanged**, except that the report adds `missed` (storm-hit parcels in the last week, which are lost).

## Addendum 2: cards that matter in their week (2026-12-09, user feedback)
- Supplier rows show their weekly capacity ("max 3"); the tag lights up when it is reached. The week-history row and the "Resilience premium" line are removed.
- **Week-aware deck.** Weeks 1–2 draw from: canal, tariff, export controls, energy, Baltic deal, boom. Weeks 3–4 draw from: canal, iceberg, port strike, toy craze, energy, Baltic deal, boom. The chance of a calm week stays 25 %, and no card repeats.
- **Canal** now also holds up Faraway ships already at sea by one week (not parcels already knocked into the water).
- **New cards.** Port strike closes the Baltic for the week. Toy craze adds +2 to this week's demand.
- **Re-balanced numbers.**
  - Weekly income is +7.
  - Storm risk is Baltic 0–70 % and Faraway 0–80 % (more informative forecasts).
  - The score range is −38…110, and the leaderboard bounds are now −60…120 (`shared/leaderboards.js`, `firestore.rules`).
  - Simulation, 2,000 scenarios:

    | Strategy | Mean score | Beats the reacting player in |
    |---|---|---|
    | Reacting player | 43.5 | — |
    | All Faraway | 41.5 | 37 % |
    | Even spread | 38.3 | — |
    | All Baltic | 36.1 | — |
    | All North Pole | 33.6 | — |

    The reacting player's 10th–90th percentile range is 24–58.
  - A planning (look-ahead) player reaches about 46.6, which shows the storms keep a large share of luck.
- **First scenario** (score 49, between the 25th and 75th percentiles of 36–52):

  | Week | Card | Storm |
  |---|---|---|
  | 1 | Baltic deal | small Baltic storm (15 %), which shows how delays work |
  | 2 | export controls | — |
  | 3 | canal | Faraway storm |
  | 4 | toy craze | Baltic storm |

## Addendum 3: storms sink parcels (2026-12-09, user feedback "too easy")
- **Storms sink parcels.** A storm now sinks the parcels arriving on its route. There are no more delays: the "late" tag, the "missed Christmas" count and the delayed parcels in the warehouse plan are gone.
- **Sourcing at home is the insurance.** The North Pole is more expensive but never hit, and its capacity rises from 2 to 3 a week. There is no separate insurance mechanic (user decision).
- **Weekly income is 6** (was 7).
- **The "Not saved" status is no longer shown in the end box.**
- **Simulation, 2,000 scenarios.** The reacting player averages 32.8. The best fixed strategy is all Faraway at 30.0, which beats the reacting player in 39.6 % of games. Score percentiles:

  | Percentile | Score |
  |---|---|
  | 10th | 12 |
  | 25th | 21 |
  | 75th | 46 |
  | 90th | 52 |

  The luck-spread limit in the balance test was raised from 35 to 45, because sinking parcels add luck.
- **First scenario:** a Baltic storm every week. The cards are: week 1 Baltic deal, week 2 export controls, week 3 canal, week 4 toy craze. The reacting player scores 36.

## Addendum 4: clear forecast (2026-12-09)
- **One storm front a week.** In 80 % of weeks one sea route lies under a storm front, with a risk of 50–80 %. The other route is calm, with a risk of 0–20 %. Without a front, both routes are calm.
- **Every shown percentage is the true chance.** At most one route is stormy, so the two risks never add up to more than 100 %. Before this change, two high risks could add up to more than 100 %, and the second route's true chance was then lower than shown.
- **Simulation, 2,000 scenarios.**

  | Strategy | Mean score | Beats the reacting player in |
  |---|---|---|
  | Reacting player | 37.3 | — |
  | All Faraway (best fixed) | 32.9 | 27 % |

  Score percentiles of the reacting player:

  | Percentile | Score |
  |---|---|
  | 10th | 16 |
  | 25th | 24 |
  | 75th | 51 |
  | 90th | 57 |

- **First scenario.** Every storm hits a route the forecast showed as stormy. The reacting player scores 47.

  | Week | Card | Forecast | Storm |
  |---|---|---|---|
  | 1 | Baltic deal | Baltic stormy | hits the Baltic |
  | 2 | export controls | Faraway stormy | misses |
  | 3 | canal | Baltic stormy | hits the Baltic |
  | 4 | toy craze | Baltic stormy | hits the Baltic |

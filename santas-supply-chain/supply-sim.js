// Santa's Supply Chain: pure campaign rules (no DOM), shared by the game and the tests.
// A game is 4 Advent weeks. Each week the player orders from three suppliers,
// then the week resolves: shipments travel, a storm may delay one route, and
// arrivals plus stock serve Kiel's demand. Score = 5 × presents on time − coins spent.

export const CONFIG = {
  weeks: 4,
  demand: [2, 4, 6, 8], // the Christmas rush
  startCoins: 10,
  weeklyIncome: 6,
  presentValue: 5,
  storageFee: 0.5, // coins per stored parcel per week, rounded up per week
  suppliers: {
    home: { price: 3, lead: 0, capacity: 3 },    // North Pole: reshoring, never hit by storms
    friend: { price: 2, lead: 0, capacity: 3 },  // Baltic partner: friendshoring
    distant: { price: 1, lead: 2, capacity: 8 }  // Faraway port: offshoring, 2 weeks at sea
  }
};

export const SUPPLIERS = ['home', 'friend', 'distant'];
export const EVENTS = ['canal', 'tariff', 'exportControls', 'energy', 'balticDeal', 'iceberg', 'boom', 'portStrike', 'toyCraze', 'calm'];
// Cards are drawn so that each one matters in its week: Faraway orders only help in weeks 1–2,
// so order-side Faraway cards come early; cards about arrivals, the Baltic and demand come late.
export const EARLY_EVENTS = ['canal', 'tariff', 'exportControls', 'energy', 'balticDeal', 'boom'];
export const LATE_EVENTS = ['canal', 'iceberg', 'portStrike', 'toyCraze', 'energy', 'balticDeal', 'boom'];
const TOY_CRAZE_EXTRA = 2;

// Leaderboard bounds (must match shared/leaderboards.js and firestore.rules).
export const SCORE_BOUNDS = { min: -60, max: 120 };

const zero = () => ({ home: 0, friend: 0, distant: 0 });

export function theoreticalBounds(config = CONFIG) {
  const totalCoins = config.startCoins + config.weeklyIncome * config.weeks;
  const totalDemand = config.demand.reduce((a, b) => a + b, 0);
  return { min: -totalCoins, max: config.presentValue * (totalDemand + TOY_CRAZE_EXTRA) }; // at most one toy craze
}

export function newGame(scenario, config = CONFIG) {
  return {
    scenario, week: 0, coins: config.startCoins + config.weeklyIncome, stock: 0,
    pipeline: [], served: 0, spent: 0, ordered: zero(), reports: []
  };
}

export function isOver(state, config = CONFIG) { return state.week >= config.weeks; }

// Week (0-based) an order placed now from `name` arrives in, including the canal delay.
export function arrivalWeek(state, name, config = CONFIG) {
  const event = state.scenario.weeks[state.week]?.event;
  return state.week + config.suppliers[name].lead + (name === 'distant' && event === 'canal' ? 1 : 0);
}

// Kiel's demand this week (a toy craze adds two presents).
export function demandAt(state, config = CONFIG) {
  const event = state.scenario.weeks[state.week]?.event;
  return config.demand[state.week] + (event === 'toyCraze' ? TOY_CRAZE_EXTRA : 0);
}

// This week's plan for the Kiel bar: safe presents (stock and the North Pole), presents
// at storm risk (Baltic and Faraway parcels arriving this week), and the gap.
export function planCoverage(state, orders, config = CONFIG) {
  const need = demandAt(state, config);
  const canal = state.scenario.weeks[state.week]?.event === 'canal';
  let safe = state.stock + (orders.home || 0), atRisk = orders.friend || 0;
  for (const item of state.pipeline) {
    if (item.arriveWeek !== state.week) continue;
    if (canal && item.supplier === 'distant') continue; // stuck behind the canal
    if (item.supplier === 'home') safe += item.qty; else atRisk += item.qty;
  }
  return { need, safe, atRisk, missing: Math.max(0, need - safe - atRisk) };
}

// Prices, capacities and availability for the current week, after its event.
export function orderLimits(state, config = CONFIG) {
  const event = state.scenario.weeks[state.week]?.event;
  const limits = {};
  for (const name of SUPPLIERS) {
    const s = config.suppliers[name];
    // `late`: parcels ordered now would only arrive after Christmas, so the supplier is closed.
    const late = arrivalWeek(state, name, config) >= config.weeks;
    limits[name] = { price: s.price, capacity: s.capacity, available: !late, late };
  }
  if (event === 'tariff') limits.distant.price += 1;
  if (event === 'exportControls') limits.distant.available = false;
  if (event === 'energy') limits.home.price += 1;
  if (event === 'balticDeal') limits.friend.price = Math.max(1, limits.friend.price - 1);
  if (event === 'portStrike') limits.friend.available = false;
  if (event === 'boom') for (const name of SUPPLIERS) limits[name].price = Math.max(1, limits[name].price - 1);
  return limits;
}

export function orderCost(state, orders, config = CONFIG) {
  const limits = orderLimits(state, config);
  return SUPPLIERS.reduce((sum, name) => sum + (orders[name] || 0) * limits[name].price, 0);
}

function validate(state, orders, config) {
  if (isOver(state, config)) throw new RangeError('The game is over.');
  for (const key of Object.keys(orders)) if (!SUPPLIERS.includes(key)) throw new RangeError(`Unknown supplier ${key}.`);
  const limits = orderLimits(state, config);
  for (const name of SUPPLIERS) {
    const n = orders[name] ?? 0;
    if (!Number.isInteger(n) || n < 0) throw new RangeError(`Bad order for ${name}: ${n}.`);
    if (n > limits[name].capacity) throw new RangeError(`Over capacity at ${name}.`);
    if (n > 0 && !limits[name].available) throw new RangeError(`${name} is not available this week.`);
  }
  if (orderCost(state, orders, config) > state.coins) throw new RangeError('Not enough coins.');
}

// Resolve one week. Pure: returns a new state and a report, never mutates `state`.
export function resolveWeek(state, orders, config = CONFIG) {
  validate(state, orders, config);
  const w = state.week;
  const week = state.scenario.weeks[w];
  const ord = { home: orders.home ?? 0, friend: orders.friend ?? 0, distant: orders.distant ?? 0 };
  const cost = orderCost(state, ord, config);
  let coins = state.coins - cost;
  let spent = state.spent + cost;
  const ordered = { ...state.ordered };
  // A blocked canal also holds up Faraway ships already at sea.
  const pipeline = state.pipeline.map(item => (week.event === 'canal' && item.supplier === 'distant'
    ? { ...item, arriveWeek: item.arriveWeek + 1 } : { ...item }));

  // 1–2. Pay and dispatch.
  for (const name of SUPPLIERS) {
    if (!ord[name]) continue;
    ordered[name] += ord[name];
    const extra = name === 'distant' && week.event === 'canal' ? 1 : 0;
    pipeline.push({ supplier: name, qty: ord[name], arriveWeek: w + config.suppliers[name].lead + extra });
  }

  // 3–4. Arrivals; a storm sinks this week's arrivals on its route (they are lost).
  const arrived = zero(), lost = zero();
  const remaining = [];
  for (const item of pipeline) {
    if (item.arriveWeek !== w) { remaining.push(item); continue; }
    if (week.storm && week.storm !== 'home' && item.supplier === week.storm) {
      lost[item.supplier] += item.qty;
    } else {
      arrived[item.supplier] += item.qty;
    }
  }

  // 5. Iceberg trade costs: half of this week's Faraway arrivals melt.
  let melted = 0;
  if (week.event === 'iceberg') { melted = Math.floor(arrived.distant / 2); arrived.distant -= melted; }

  // 6. Serve demand from stock plus arrivals; unmet demand is lost.
  const available = state.stock + arrived.home + arrived.friend + arrived.distant;
  const demand = demandAt(state, config);
  const servedNow = Math.min(demand, available);
  const stock = available - servedNow;

  // 7. Storage fee, capped by the coins left (an unpaid fee is waived).
  const fee = Math.min(coins, Math.ceil(stock * config.storageFee));
  coins -= fee; spent += fee;

  // 8. Next week (with income), unless Christmas has come.
  const nextWeek = w + 1;
  if (nextWeek < config.weeks) coins += config.weeklyIncome;

  const report = {
    week: w, event: week.event, storm: week.storm, orders: ord, cost,
    arrived, lost, melted, demand, served: servedNow, stored: stock, fee
  };
  const next = {
    ...state, week: nextWeek, coins, stock, pipeline: remaining.filter(item => item.arriveWeek < config.weeks),
    served: state.served + servedNow, spent, ordered, reports: [...state.reports, report]
  };
  return { state: next, report };
}

export function finalScore(state, config = CONFIG) {
  return config.presentValue * state.served - state.spent;
}

// Points earned in one week: 5 per present on time minus the coins spent that week (orders + fee).
export function weekPoints(report, config = CONFIG) {
  return config.presentValue * report.served - report.cost - report.fee;
}

// End title from how the game went. Checked in this order:
//   on time ≤ 60 % of demand          → bullwhip
//   4+ presents left in stock    → just-in-case champion
//   more than half from Faraway  → comparative advantage (≥ 15 on time) or weaponised interdependence
//   more than half North Pole    → strategic autonomy
//   otherwise                    → de-risking
export function endTitle(state, config = CONFIG) {
  const total = config.demand.reduce((a, b) => a + b, 0);
  if (state.served <= Math.floor(total * 0.6)) return 'supply.title.bullwhip';
  if (state.stock >= 4) return 'supply.title.justInCase';
  const all = SUPPLIERS.reduce((sum, name) => sum + state.ordered[name], 0) || 1;
  if (state.ordered.distant / all > 0.5) {
    return state.served >= Math.ceil(total * 0.8) ? 'supply.title.comparative' : 'supply.title.interdependence';
  }
  if (state.ordered.home / all > 0.5) return 'supply.title.autonomy';
  return 'supply.title.derisking';
}

// ---- Scenarios ----

// Small seeded random generator, so a seed always gives the same scenario.
export function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tunable scenario parameters (see the balance test).
export const SCENARIO_PARAMS = {
  // Clear forecast: most weeks one sea route lies under a storm front (clearly stormy),
  // the other route is clearly calm. At most one stormy route, so the shown % is the true chance.
  stormyWeekChance: 0.8,
  calmRisk: [0, 0.2],
  stormyRisk: [0.5, 0.8],
  calmChance: 0.25
};

// Coarse icon for later weeks: the sum of the route risks.
export function outlookFor(risk) {
  const total = risk.friend + risk.distant;
  return total < 0.4 ? 'calm' : total < 0.6 ? 'snowy' : 'stormy';
}

const round2 = x => Math.round(x * 20) / 20; // risks in steps of 5 %

export function createScenario(seed, params = SCENARIO_PARAMS) {
  const rng = mulberry32(seed);
  const between = ([lo, hi]) => round2(lo + rng() * (hi - lo));
  const used = new Set();
  const weeks = [];
  for (let w = 0; w < CONFIG.weeks; w++) {
    const front = rng() < params.stormyWeekChance ? (rng() < 0.5 ? 'friend' : 'distant') : null;
    const risk = {
      friend: between(front === 'friend' ? params.stormyRisk : params.calmRisk),
      distant: between(front === 'distant' ? params.stormyRisk : params.calmRisk)
    };
    const u = rng();
    const storm = u < risk.friend ? 'friend' : u < risk.friend + risk.distant ? 'distant' : null;
    const deck = (w < 2 ? EARLY_EVENTS : LATE_EVENTS).filter(e => !used.has(e));
    const event = rng() < params.calmChance || !deck.length ? 'calm' : deck[Math.floor(rng() * deck.length)];
    used.add(event);
    weeks.push({ risk, storm, event, outlook: outlookFor(risk) });
  }
  return { id: `r${seed}`, weeks };
}

// The hand-made scenario every player gets in their first game.
const fixedWeek = (friend, distant, storm, event) => Object.freeze({
  risk: Object.freeze({ friend, distant }), storm, event, outlook: outlookFor({ friend, distant })
});
export const FIRST_SCENARIO = Object.freeze({
  id: 'first',
  weeks: Object.freeze([
    fixedWeek(0.6, 0.1, 'friend', 'balticDeal'),        // cheap Baltic, but stormy: the storm hits
    fixedWeek(0.1, 0.7, null, 'exportControls'),        // Faraway stormy and closed; the storm misses
    fixedWeek(0.7, 0.15, 'friend', 'canal'),            // chokepoint holds Faraway ships; Baltic storm hits
    fixedWeek(0.65, 0.2, 'friend', 'toyCraze')          // demand shock and a Baltic storm in Christmas week
  ])
});

// ---- First-game memory (fails open: any storage error means "first game") ----
export const FIRST_GAME_KEY = 'kiel-christmas-arcade-supply-played';

export function firstGameFlag(storage) {
  return {
    isFirst() { try { return storage.getItem(FIRST_GAME_KEY) !== '1'; } catch { return true; } },
    markPlayed() { try { storage.setItem(FIRST_GAME_KEY, '1'); } catch { /* storage blocked: stay "first" */ } }
  };
}

export function pickScenario(flag, randomSeed) {
  return flag.isFirst() ? FIRST_SCENARIO : createScenario(randomSeed);
}

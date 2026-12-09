// Santa's Supply Chain: pure campaign rules (no DOM), shared by the game and the tests.
// A game is 4 Advent weeks. Each week the player orders from three suppliers,
// then the week resolves: shipments travel, a storm may delay one route, and
// arrivals plus stock serve Kiel's demand. Score = 5 × presents on time − coins spent.

export const CONFIG = {
  weeks: 4,
  demand: [3, 4, 5, 6],
  startCoins: 10,
  weeklyIncome: 8,
  presentValue: 5,
  storageFee: 0.5, // coins per stored parcel per week, rounded up per week
  suppliers: {
    home: { price: 3, lead: 0, capacity: 3 },    // North Pole: reshoring, never hit by storms
    friend: { price: 2, lead: 0, capacity: 4 },  // Baltic partner: friendshoring
    distant: { price: 1, lead: 2, capacity: 8 }  // Faraway port: offshoring, 2 weeks at sea
  }
};

export const SUPPLIERS = ['home', 'friend', 'distant'];
export const EVENTS = ['canal', 'tariff', 'exportControls', 'energy', 'balticDeal', 'iceberg', 'boom', 'calm'];

// Leaderboard bounds (must match shared/leaderboards.js and firestore.rules).
export const SCORE_BOUNDS = { min: -60, max: 100 };

const zero = () => ({ home: 0, friend: 0, distant: 0 });

export function theoreticalBounds(config = CONFIG) {
  const totalCoins = config.startCoins + config.weeklyIncome * config.weeks;
  const totalDemand = config.demand.reduce((a, b) => a + b, 0);
  return { min: -totalCoins, max: config.presentValue * totalDemand };
}

export function newGame(scenario, config = CONFIG) {
  return {
    scenario, week: 0, coins: config.startCoins + config.weeklyIncome, stock: 0,
    pipeline: [], served: 0, spent: 0, ordered: zero(), reports: []
  };
}

export function isOver(state, config = CONFIG) { return state.week >= config.weeks; }

// Prices, capacities and availability for the current week, after its event.
export function orderLimits(state, config = CONFIG) {
  const event = state.scenario.weeks[state.week]?.event;
  const limits = {};
  for (const name of SUPPLIERS) {
    const s = config.suppliers[name];
    limits[name] = { price: s.price, capacity: s.capacity, available: true };
  }
  if (event === 'tariff') limits.distant.price += 1;
  if (event === 'exportControls') limits.distant.available = false;
  if (event === 'energy') limits.home.price += 1;
  if (event === 'balticDeal') limits.friend.price = Math.max(1, limits.friend.price - 1);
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
  const pipeline = state.pipeline.map(item => ({ ...item }));

  // 1–2. Pay and dispatch.
  for (const name of SUPPLIERS) {
    if (!ord[name]) continue;
    ordered[name] += ord[name];
    const extra = name === 'distant' && week.event === 'canal' ? 1 : 0;
    pipeline.push({ supplier: name, qty: ord[name], arriveWeek: w + config.suppliers[name].lead + extra, delayed: false });
  }

  // 3–4. Arrivals; a storm delays the not-yet-delayed arrivals on its route by one week.
  const arrived = zero(), delayed = zero();
  const remaining = [];
  for (const item of pipeline) {
    if (item.arriveWeek !== w) { remaining.push(item); continue; }
    if (week.storm && week.storm !== 'home' && item.supplier === week.storm && !item.delayed) {
      delayed[item.supplier] += item.qty;
      remaining.push({ ...item, arriveWeek: w + 1, delayed: true });
    } else {
      arrived[item.supplier] += item.qty;
    }
  }

  // 5. Iceberg trade costs: half of this week's Faraway arrivals melt.
  let melted = 0;
  if (week.event === 'iceberg') { melted = Math.floor(arrived.distant / 2); arrived.distant -= melted; }

  // 6. Serve demand from stock plus arrivals; unmet demand is lost.
  const available = state.stock + arrived.home + arrived.friend + arrived.distant;
  const demand = config.demand[w];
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
    arrived, delayed, melted, demand, served: servedNow, stored: stock, fee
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

// End title from how the game went. Checked in this order:
//   on time ≤ 10 of 18           → bullwhip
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

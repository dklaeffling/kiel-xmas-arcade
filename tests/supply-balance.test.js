// Balance simulation for the Supply Chain campaign: a player who reacts to the
// forecast and the events must beat every fixed strategy, and no seed may be a giveaway.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONFIG, SUPPLIERS, newGame, orderLimits, resolveWeek, finalScore, createScenario, FIRST_SCENARIO, demandAt
} from '../santas-supply-chain/supply-sim.js';

const W = CONFIG.weeks;

// Parcels already on their way that will arrive in week `t` (delayed ones included).
// (A canal week holds up Faraway ships at sea by one week.)
function incoming(state, t) {
  const canal = state.scenario.weeks[state.week].event === 'canal';
  return state.pipeline
    .filter(p => p.arriveWeek + (canal && p.supplier === 'distant' && !p.delayed ? 1 : 0) === t)
    .reduce((s, p) => s + p.qty, 0);
}
// Week a Faraway order placed now would arrive in.
function farawayTarget(state) {
  return state.week + CONFIG.suppliers.distant.lead + (state.scenario.weeks[state.week].event === 'canal' ? 1 : 0);
}

// Buys up to `qty` parcels, trying suppliers in `prefs` order, within capacity, coins and availability.
function buyer(state) {
  const limits = orderLimits(state);
  const orders = { home: 0, friend: 0, distant: 0 };
  let coins = state.coins;
  return {
    orders,
    buy(qty, prefs) {
      for (const name of prefs) {
        const l = limits[name];
        if (!l.available || qty <= 0) continue;
        const n = Math.max(0, Math.min(qty, l.capacity - orders[name], Math.floor(coins / l.price)));
        orders[name] += n; coins -= n * l.price; qty -= n;
      }
    }
  };
}
// Same-week suppliers sorted by current price (the "next-cheapest available" fallback).
const sameWeekByPrice = (state, first) => {
  const limits = orderLimits(state);
  const rest = ['home', 'friend'].filter(n => n !== first).sort((a, b) => limits[a].price - limits[b].price);
  return first ? [first, ...rest] : rest;
};

const gapNow = state => Math.max(0, demandAt(state) - state.stock - incoming(state, state.week));
const gapAt = (state, t) => (t < W ? Math.max(0, CONFIG.demand[t] - incoming(state, t)) : 0);

const STRATEGIES = {
  // Offshore everything that can be offshored; fill the first weeks from the cheapest same-week supplier.
  allFaraway(state) {
    const b = buyer(state);
    b.buy(gapNow(state), sameWeekByPrice(state));
    b.buy(gapAt(state, farawayTarget(state)), ['distant']);
    return b.orders;
  },
  allNorthPole(state) {
    const b = buyer(state); b.buy(gapNow(state), sameWeekByPrice(state, 'home')); return b.orders;
  },
  allBaltic(state) {
    const b = buyer(state); b.buy(gapNow(state), sameWeekByPrice(state, 'friend')); return b.orders;
  },
  // A third from each supplier where possible.
  evenSpread(state) {
    const b = buyer(state);
    const now = gapNow(state);
    b.buy(Math.ceil(now / 2), ['home']); b.buy(now - b.orders.home, ['friend', 'home']);
    b.buy(Math.ceil(gapAt(state, farawayTarget(state)) / 3), ['distant']);
    return b.orders;
  },
  // Reads this week's risk, the event, the outlook for later weeks, stock and remaining demand,
  // and picks the supplier with the best expected value per parcel.
  adaptive(state) {
    const b = buyer(state);
    const week = state.scenario.weeks[state.week];
    const limits = orderLimits(state);
    const value = CONFIG.presentValue;
    // This week's gap: Baltic only if its storm risk makes it worth more than the North Pole.
    const friendEV = value * (1 - week.risk.friend) - limits.friend.price;
    const homeEV = value - limits.home.price;
    const order = friendEV >= homeEV ? ['friend', 'home'] : ['home', 'friend'];
    b.buy(gapNow(state), order);
    // In Christmas week a storm-delayed Faraway parcel is lost: cover risky arrivals from the North Pole.
    if (state.week === W - 1 && week.risk.distant >= 0.4) {
      const riskyFar = state.pipeline.filter(p => p.supplier === 'distant' && p.arriveWeek === state.week && !p.delayed)
        .reduce((n, p) => n + p.qty, 0);
      b.buy(Math.round(riskyFar * week.risk.distant), ['home']);
    }
    // Stock up now if next week's gap is bigger than what same-week suppliers can deliver then.
    const next = state.week + 1;
    if (next < W) {
      const sameWeekCap = CONFIG.suppliers.home.capacity + CONFIG.suppliers.friend.capacity;
      b.buy(Math.max(0, gapAt(state, next) - sameWeekCap), order);
    }
    // Plan ahead with Faraway; skip it if a storm in the arrival week would push parcels past Christmas.
    const t = farawayTarget(state);
    if (t < W && limits.distant.available) {
      const outlookRisk = { calm: 0.15, snowy: 0.3, stormy: 0.45 }[state.scenario.weeks[t].outlook];
      const lossIfHit = t + 1 < W ? 0.3 : 1; // a delay into another Advent week mostly still helps
      if (value * (1 - outlookRisk * lossIfHit) - limits.distant.price > Math.max(0, value - limits.home.price - 0.5)) {
        b.buy(gapAt(state, t) + (t === W - 1 ? 1 : 0), ['distant']); // a spare for Christmas week (storm, toy craze)
      }
    }
    return b.orders;
  }
};

function run(strategy, scenario) {
  let state = newGame(scenario);
  while (state.week < W) state = resolveWeek(state, strategy(state)).state;
  return finalScore(state);
}
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

test('balance: reacting to forecast and events beats every fixed strategy', (t) => {
  const seeds = Array.from({ length: 2000 }, (_, i) => i + 1);
  const scores = {};
  for (const [name, strat] of Object.entries(STRATEGIES)) scores[name] = seeds.map(s => run(strat, createScenario(s)));
  const adaptive = scores.adaptive;
  const firstScore = run(STRATEGIES.adaptive, FIRST_SCENARIO);
  const summary = {};
  for (const name of Object.keys(STRATEGIES)) {
    summary[name] = {
      mean: +mean(scores[name]).toFixed(2),
      beatsAdaptive: +(scores[name].filter((x, i) => x > adaptive[i]).length / seeds.length).toFixed(3)
    };
  }
  t.diagnostic(JSON.stringify({ summary, p10: pct(adaptive, 0.1), p25: pct(adaptive, 0.25), p75: pct(adaptive, 0.75), p90: pct(adaptive, 0.9), firstScore }));
  for (const name of Object.keys(STRATEGIES)) {
    if (name === 'adaptive') continue;
    assert.ok(summary.adaptive.mean > summary[name].mean, `${name} mean ${summary[name].mean} ≥ adaptive ${summary.adaptive.mean}`);
    assert.ok(summary[name].beatsAdaptive <= 0.4, `${name} beats adaptive in ${summary[name].beatsAdaptive}`);
  }
  assert.ok(pct(adaptive, 0.9) - pct(adaptive, 0.1) <= 35, 'adaptive spread too wide');
  assert.ok(firstScore >= pct(adaptive, 0.25) && firstScore <= pct(adaptive, 0.75), `first scenario score ${firstScore}`);
});



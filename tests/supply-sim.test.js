// Tests for the Supply Chain campaign rules (pure module, no DOM).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONFIG, newGame, orderLimits, orderCost, resolveWeek, isOver, finalScore, endTitle,
  SCORE_BOUNDS, theoreticalBounds
} from '../santas-supply-chain/supply-sim.js';

// A calm 4-week scenario; `overrides` maps week index → partial week.
function scenario(overrides = {}) {
  const weeks = [0, 1, 2, 3].map(i => ({
    risk: { friend: 0, distant: 0 }, storm: null, event: 'calm', outlook: 'calm', ...(overrides[i] || {})
  }));
  return { id: 'test', weeks };
}
// Mechanics are tested with fixed numbers, independent of the balance tuning in CONFIG.
const T = {
  weeks: 4, demand: [3, 4, 5, 6], startCoins: 10, weeklyIncome: 8, presentValue: 5, storageFee: 0.5,
  suppliers: { home: { price: 3, lead: 0, capacity: 3 }, friend: { price: 2, lead: 0, capacity: 4 }, distant: { price: 1, lead: 2, capacity: 8 } }
};
const none = { home: 0, friend: 0, distant: 0 };
const o = (x) => ({ ...none, ...x });
// Play a list of weekly orders and return the final state plus all reports.
function play(sc, ordersList) {
  let state = newGame(sc, T); const reports = [];
  for (const orders of ordersList) { const r = resolveWeek(state, orders, T); state = r.state; reports.push(r.report); }
  return { state, reports };
}

test('new game starts in week 1 with 18 coins and no stock', () => {
  const s = newGame(scenario(), T);
  assert.equal(s.week, 0); assert.equal(s.coins, T.startCoins + T.weeklyIncome); assert.equal(s.coins, 18);
  assert.equal(s.stock, 0); assert.equal(s.served, 0); assert.equal(s.spent, 0);
});

test('same-week suppliers serve this week; Faraway arrives two weeks later', () => {
  const { reports } = play(scenario(), [o({ home: 1, distant: 3 }), none, none]);
  assert.equal(reports[0].arrived.home, 1);
  assert.deepEqual(reports.map(r => r.arrived.distant), [0, 0, 3]);
});

test('unmet demand is lost, surplus is stored and charged half a coin each, rounded up', () => {
  const { state, reports } = play(scenario(), [o({ home: 3, friend: 4 })]);
  assert.equal(reports[0].served, 3); assert.equal(reports[0].stored, 4);
  // 18 coins − 9 (home) − 8 (friend) = 1; the fee of 2 is capped at 1, then +8 income.
  assert.equal(reports[0].fee, 1);
  assert.equal(state.coins, 8);
  const lost = play(scenario(), [o({ home: 1 })]);
  assert.equal(lost.reports[0].served, 1); assert.equal(lost.state.stock, 0); // 2 unmet presents are gone
  const odd = play(scenario(), [o({ home: 3, friend: 3 })]);
  assert.equal(odd.reports[0].fee, 2); // 3 stored → 1.5 → 2 (3 coins left, so fully paid)
  const four = play(scenario(), [o({ friend: 4, distant: 3 })]); // 7 coins left
  assert.equal(four.reports[0].fee, 1); // 1 stored → 0.5 → 1
});

test('a storm sinks the parcels arriving on its route; they never arrive', () => {
  const sc = scenario({ 0: { storm: 'friend' } });
  const { state, reports } = play(sc, [o({ friend: 4, home: 1 }), none]);
  assert.equal(reports[0].arrived.friend, 0); assert.equal(reports[0].lost.friend, 4);
  assert.equal(reports[0].arrived.home, 1);
  assert.equal(reports[1].arrived.friend, 0); assert.equal(state.pipeline.length, 0);
  assert.equal(state.served, 1);
});

test('the North Pole is never hit by a storm', () => {
  const { reports } = play(scenario({ 0: { storm: 'home' } }), [o({ home: 3 })]);
  assert.equal(reports[0].arrived.home, 3);
});

test('storm-hit parcels in week 4 are lost too', () => {
  const sc = scenario({ 3: { storm: 'friend' } });
  const { state, reports } = play(sc, [none, none, none, o({ friend: 4 })]);
  assert.equal(reports[3].served, 0); assert.equal(state.served, 0);
});

test('canal event adds one week to Faraway orders placed that week, which then face the storm of their new week', () => {
  const sc = scenario({ 0: { event: 'canal' }, 3: { storm: 'distant' } });
  const { reports } = play(sc, [o({ distant: 2 }), none, none, none]);
  assert.equal(reports[2].arrived.distant, 0);
  assert.equal(reports[3].lost.distant, 2); // arrived in week 4, sunk by its storm
  // Orders in a later week are not slowed by an earlier canal week.
  const later = play(scenario({ 0: { event: 'canal' } }), [none, o({ distant: 2 }), none, none]);
  assert.equal(later.reports[3].arrived.distant, 2);
});

test('each event changes prices or availability as specified', () => {
  const lim = event => orderLimits(newGame(scenario({ 0: { event } }), T), T);
  assert.deepEqual(lim('calm'), {
    home: { price: 3, capacity: 3, available: true, late: false }, friend: { price: 2, capacity: 4, available: true, late: false },
    distant: { price: 1, capacity: 8, available: true, late: false }
  });
  assert.equal(lim('tariff').distant.price, 2);
  assert.equal(lim('exportControls').distant.available, false);
  assert.equal(lim('energy').home.price, 4);
  assert.equal(lim('balticDeal').friend.price, 1);
  const boom = lim('boom');
  assert.deepEqual([boom.home.price, boom.friend.price, boom.distant.price], [2, 1, 1]);
  assert.equal(orderCost(newGame(scenario({ 0: { event: 'tariff' } }), T), o({ distant: 3, home: 1 }), T), 9);
});

test('iceberg melts half (rounded down) of arriving Faraway parcels', () => {
  const sc = scenario({ 2: { event: 'iceberg' } });
  const { reports } = play(sc, [o({ distant: 5 }), none, none]);
  assert.equal(reports[2].melted, 2); assert.equal(reports[2].arrived.distant, 3);
});

test('fee never pushes coins below zero and an unpaid fee is not counted as spent', () => {
  const { state, reports } = play(scenario(), [o({ home: 3, friend: 4 })]); // 1 coin left, fee 2
  assert.equal(reports[0].fee, 1);
  assert.equal(state.spent, 9 + 8 + 1);
  assert.ok(state.coins >= 0);
});

test('invalid orders throw RangeError', () => {
  const s = newGame(scenario({ 0: { event: 'exportControls' } }), T);
  assert.throws(() => resolveWeek(s, o({ home: 4 }), T), RangeError);       // over capacity
  assert.throws(() => resolveWeek(s, o({ distant: 1 }), T), RangeError);    // unavailable
  assert.throws(() => resolveWeek(s, o({ home: -1 }), T), RangeError);      // negative
  assert.throws(() => resolveWeek(s, o({ friend: 1.5 }), T), RangeError);   // not an integer
  assert.throws(() => resolveWeek(s, o({ home: 3, friend: 4, distant: 0, x: 1 }), T), RangeError); // unknown supplier
  const poor = { ...newGame(scenario(), T), coins: 2 };
  assert.throws(() => resolveWeek(poor, o({ home: 1 }), T), RangeError);    // over the coins
  const { state } = play(scenario(), [none, none, none, none]);
  assert.ok(isOver(state, T));
  assert.throws(() => resolveWeek(state, none, T), RangeError);            // after week 4
});

test('resolveWeek never mutates its input state', () => {
  const s = newGame(scenario({ 0: { storm: 'friend' } }), T);
  const before = structuredClone(s);
  resolveWeek(s, o({ friend: 2, distant: 3 }), T);
  assert.deepEqual(s, before);
});

test('score is 5 × on-time presents − coins spent and always an integer', () => {
  const { state } = play(scenario(), [o({ home: 3 }), o({ friend: 4 }), o({ friend: 4, home: 1 }), o({ friend: 4, home: 2 })]);
  assert.equal(finalScore(state, T), 5 * state.served - state.spent);
  assert.ok(Number.isInteger(finalScore(state, T)));
});

test('theoretical bounds fit inside SCORE_BOUNDS', () => {
  assert.deepEqual(theoreticalBounds(T), { min: -42, max: 100 });
  assert.deepEqual(theoreticalBounds(), { min: -34, max: 110 });
  const b = theoreticalBounds();
  assert.ok(b.min >= SCORE_BOUNDS.min && b.max <= SCORE_BOUNDS.max);
});

test('end title follows how the game went', () => {
  const titleOf = (sc, list) => endTitle(play(sc, list).state, T);
  // Too few presents on time.
  assert.equal(titleOf(scenario(), [none, none, none, none]), 'supply.title.bullwhip');
  // Mostly Faraway (11 of 18), delivered well.
  const farOrders = [o({ friend: 3, distant: 5 }), o({ friend: 4, distant: 6 }), none, none];
  assert.equal(titleOf(scenario(), farOrders), 'supply.title.comparative');
  // Same plan, but a storm on Faraway in week 4 costs the last 6 presents.
  assert.equal(titleOf(scenario({ 3: { storm: 'distant' } }), farOrders), 'supply.title.interdependence');
  // Mostly North Pole.
  assert.equal(titleOf(scenario(), [o({ home: 3 }), o({ home: 3, friend: 1 }), o({ home: 3, friend: 2 }), o({ home: 3 })]),
    'supply.title.autonomy');
  // Spread across suppliers (no supplier above half).
  assert.equal(titleOf(scenario(), [o({ home: 1, friend: 2, distant: 3 }), o({ home: 1, friend: 3, distant: 5 }), o({ friend: 2 }), o({ home: 1 })]),
    'supply.title.derisking');
  // Big leftover stock (4 or more presents left after Christmas).
  assert.equal(titleOf(scenario(), [o({ home: 3, distant: 8 }), o({ friend: 4, distant: 1 }), none, o({ friend: 4, home: 2 })]),
    'supply.title.justInCase');
});

// ---- Scenarios, seeded RNG and the first-game flag (Task 2) ----
import {
  createScenario, FIRST_SCENARIO, FIRST_GAME_KEY, firstGameFlag, pickScenario, outlookFor, EVENTS
} from '../santas-supply-chain/supply-sim.js';

test('same seed gives the same scenario; different seeds differ', () => {
  assert.deepEqual(createScenario(42), createScenario(42));
  assert.notDeepEqual(createScenario(42).weeks, createScenario(43).weeks);
  assert.equal(createScenario(42).id, 'r42');
  for (const week of createScenario(7).weeks) {
    assert.ok(EVENTS.includes(week.event));
    assert.ok([null, 'friend', 'distant'].includes(week.storm));
    assert.equal(week.outlook, outlookFor(week.risk));
  }
});

test('storm draw matches the shown probabilities', () => {
  let storms = 0, risk = 0; const n = 20000;
  for (let seed = 1; seed <= n; seed++) {
    const w = createScenario(seed).weeks[0];
    risk += w.risk.friend; if (w.storm === 'friend') storms++;
  }
  assert.ok(Math.abs(storms / n - risk / n) < 0.02, `${storms / n} vs ${risk / n}`);
});

test('events never repeat within a scenario (except calm)', () => {
  for (let seed = 1; seed <= 500; seed++) {
    const events = createScenario(seed).weeks.map(w => w.event).filter(e => e !== 'calm');
    assert.equal(new Set(events).size, events.length, `seed ${seed}`);
  }
});

test('first scenario contains the canal blockage and export controls and is identical every call', () => {
  const events = FIRST_SCENARIO.weeks.map(w => w.event);
  assert.ok(events.includes('canal')); assert.ok(events.includes('exportControls'));
  assert.equal(FIRST_SCENARIO.id, 'first'); assert.equal(FIRST_SCENARIO.weeks.length, 4);
  assert.ok(Object.isFrozen(FIRST_SCENARIO));
  for (const week of FIRST_SCENARIO.weeks) assert.equal(week.outlook, outlookFor(week.risk));
});

test('first-game flag: first until marked; fails open when storage throws', () => {
  const map = new Map();
  const storage = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  const flag = firstGameFlag(storage);
  assert.equal(flag.isFirst(), true);
  flag.markPlayed();
  assert.equal(map.get(FIRST_GAME_KEY), '1');
  assert.equal(flag.isFirst(), false);
  const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  const flag2 = firstGameFlag(broken);
  assert.equal(flag2.isFirst(), true);
  assert.doesNotThrow(() => flag2.markPlayed());
  assert.equal(firstGameFlag(undefined).isFirst(), true);
});

test('pickScenario uses the fixed scenario only for the first game', () => {
  const first = { isFirst: () => true, markPlayed() {} };
  const again = { isFirst: () => false, markPlayed() {} };
  assert.equal(pickScenario(first, 5), FIRST_SCENARIO);
  assert.deepEqual(pickScenario(again, 5), createScenario(5));
});

// ---- Leaderboard v2 id (Task 4) ----
import { readFileSync } from 'node:fs';

test('leaderboard config and Firestore rules allow exactly SCORE_BOUNDS for the v2 id', () => {
  const root = new URL('../', import.meta.url);
  const lb = readFileSync(new URL('shared/leaderboards.js', root), 'utf8');
  const rules = readFileSync(new URL('firestore.rules', root), 'utf8');
  const { min, max } = SCORE_BOUNDS;
  assert.match(lb, new RegExp(`"santas-supply-chain-v2": \\{ direction: "desc", min: ${min}, max: ${max} \\}`));
  assert.match(rules, /gameId in \[[^\]]*'santas-supply-chain-v2'[^\]]*\]/);
  assert.match(rules, new RegExp(`data.gameId == 'santas-supply-chain-v2' && data.score >= ${min} && data.score <= ${max}`));
  assert.doesNotMatch(rules, /'santas-supply-chain'[,\]]/); // old id no longer accepted
});

// ---- Final review fix: no paying for parcels that can only arrive after Christmas ----
test('Faraway is closed (late) when its parcels would arrive after Christmas', () => {
  const at = (sc, weeksPlayed) => { let s = newGame(sc, T); for (let i = 0; i < weeksPlayed; i++) s = resolveWeek(s, none, T).state; return s; };
  const calm = scenario();
  assert.equal(orderLimits(at(calm, 1), T).distant.late, false);           // week 2 → arrives week 4
  assert.equal(orderLimits(at(calm, 2), T).distant.late, true);            // week 3 → would arrive after Christmas
  assert.equal(orderLimits(at(calm, 2), T).distant.available, false);
  const canalWeek2 = scenario({ 1: { event: 'canal' } });
  assert.equal(orderLimits(at(canalWeek2, 1), T).distant.late, true);      // canal week 2 → week 5
  assert.throws(() => resolveWeek(at(calm, 2), o({ distant: 1 }), T), RangeError);
  assert.equal(orderLimits(at(calm, 2), T).home.late, false);
});

// ---- Clarity pass: arrival weeks, plan coverage, missed Christmas ----
import { arrivalWeek, planCoverage } from '../santas-supply-chain/supply-sim.js';

test('arrivalWeek gives the week an order placed now arrives in', () => {
  const s = newGame(scenario({ 0: { event: 'canal' } }), T);
  assert.equal(arrivalWeek(s, 'home', T), 0);
  assert.equal(arrivalWeek(s, 'friend', T), 0);
  assert.equal(arrivalWeek(s, 'distant', T), 3); // 2 weeks + canal
  assert.equal(arrivalWeek(newGame(scenario(), T), 'distant', T), 2);
});

test('planCoverage splits this week into safe, at storm risk and missing', () => {
  // Week 3 (index 2): 2 Faraway parcels arrive (at risk), 1 stored, ordering 1 North Pole + 1 Baltic.
  const sc = scenario();
  let s = newGame(sc, T);
  s = resolveWeek(s, o({ distant: 2, home: 3, friend: 1 }), T).state; // 4 arrive, demand 3 → 1 stored
  s = resolveWeek(s, o({ friend: 4 }), T).state;                     // 4 arrive, demand 4
  assert.equal(s.stock, 1);
  const cov = planCoverage(s, o({ home: 1, friend: 1 }), T);
  assert.deepEqual(cov, { need: 5, safe: 2, atRisk: 3, missing: 0 });
});

test('a calm week loses nothing', () => {
  const { report } = resolveWeek(newGame(scenario(), T), o({ friend: 1 }), T);
  assert.deepEqual(report.lost, { home: 0, friend: 0, distant: 0 });
  assert.equal('delayed' in report, false); assert.equal('missed' in report, false);
});

// ---- Week-aware event cards (every card matters when it is drawn) ----
import { demandAt, EARLY_EVENTS, LATE_EVENTS } from '../santas-supply-chain/supply-sim.js';

test('canal also delays Faraway ships already at sea by one week', () => {
  const sc = scenario({ 2: { event: 'canal' } });
  let s = newGame(sc, T);
  s = resolveWeek(s, o({ distant: 3 }), T).state;          // arrives week 3 (index 2)
  s = resolveWeek(s, o({ distant: 2 }), T).state;          // arrives week 4 (index 3)
  const r3 = resolveWeek(s, none, T);                      // canal week: both pushed back
  assert.equal(r3.report.arrived.distant, 0);
  const r4 = resolveWeek(r3.state, none, T);
  assert.equal(r4.report.arrived.distant, 3);              // the first shipment arrives a week late
  assert.equal(r4.state.served, 3);                         // the second one would arrive after Christmas
});

test("port strike closes the Baltic; toy craze adds 2 to this week's demand", () => {
  const strike = newGame(scenario({ 0: { event: 'portStrike' } }), T);
  assert.equal(orderLimits(strike, T).friend.available, false);
  assert.throws(() => resolveWeek(strike, o({ friend: 1 }), T), RangeError);
  const craze = newGame(scenario({ 0: { event: 'toyCraze' } }), T);
  assert.equal(demandAt(craze, T), 5);
  const { report } = resolveWeek(craze, o({ home: 3, friend: 2 }), T);
  assert.equal(report.demand, 5); assert.equal(report.served, 5);
  assert.equal(planCoverage(craze, none, T).need, 5);
});

test('scenario cards fit their week: Faraway-order cards early, late cards only in weeks 3–4', () => {
  for (let seed = 1; seed <= 2000; seed++) {
    createScenario(seed).weeks.forEach((w, i) => {
      if (w.event === 'calm') return;
      assert.ok((i < 2 ? EARLY_EVENTS : LATE_EVENTS).includes(w.event), `seed ${seed} week ${i + 1}: ${w.event}`);
    });
  }
  for (const e of ['tariff', 'exportControls']) assert.ok(!LATE_EVENTS.includes(e));
  for (const e of ['iceberg', 'portStrike', 'toyCraze']) assert.ok(!EARLY_EVENTS.includes(e));
});

// ---- Clear forecast: each sea route is clearly calm or clearly stormy ----
test('random weeks: at most one stormy route (50–80 %), the other calm (0–20 %), stormy in about 80 % of weeks', () => {
  let stormyWeeks = 0, weeks = 0;
  for (let seed = 1; seed <= 2000; seed++) {
    for (const w of createScenario(seed).weeks) {
      const risks = [w.risk.friend, w.risk.distant];
      for (const r of risks) assert.ok((r >= 0 && r <= 0.2) || (r >= 0.5 && r <= 0.8), `seed ${seed}: risk ${r}`);
      const stormy = risks.filter(r => r >= 0.5).length;
      assert.ok(stormy <= 1, `seed ${seed}: two stormy routes`);
      assert.ok(w.risk.friend + w.risk.distant <= 1); // the shown % is the true chance
      stormyWeeks += stormy; weeks += 1;
    }
  }
  assert.ok(Math.abs(stormyWeeks / weeks - 0.8) < 0.03, `stormy share ${stormyWeeks / weeks}`);
});

// ---- Points shown per week add up to the final score ----
import { weekPoints } from '../santas-supply-chain/supply-sim.js';
test('weekPoints = 5 per present on time − coins spent that week (fee included); they sum to the final score', () => {
  const sc = scenario({ 1: { storm: 'friend' } });
  const { state, reports } = play(sc, [o({ home: 1, friend: 3 }), o({ friend: 4 }), o({ home: 1, friend: 4 }), o({ home: 1, friend: 4 })]);
  assert.ok(reports[0].fee > 0); // one extra present stored → a fee is part of week 1
  const r0 = reports[0];
  assert.equal(weekPoints(r0, T), T.presentValue * r0.served - r0.cost - r0.fee);
  assert.equal(reports.reduce((n, r) => n + weekPoints(r, T), 0), finalScore(state, T));
});

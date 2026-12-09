// Tests for Snowstorm Sprint's endless difficulty curve and obstacle patterns.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  speedAt, spawnGapAt, travelTime, pickPattern, DUCK_AFTER_JUMP, advanceClock, MAX_FRAME_SECONDS, JUMPABLE
} from '../santas-snowstorm-sprint/difficulty.js';

// Small seeded random generator so every run draws the same patterns.
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('speed rises monotonically', () => {
  for (let t = 0; t < 600; t++) assert.ok(speedAt(t + 1) > speedAt(t), `t=${t}`);
});

test('early game is reactable, ~4 min is not', () => {
  assert.ok(travelTime(0) > 1.1);
  assert.ok(travelTime(180) < 0.4);
  assert.ok(travelTime(240) < 0.3);
});

test('spawn gap shrinks to a floor of 0.55', () => {
  assert.equal(spawnGapAt(0), 1.5);
  assert.equal(spawnGapAt(1000), 0.55);
});

const covered = h => Array.from({ length: h.span ?? 1 }, (_, i) => h.lane + i);

test('only single hazards before 45 s', () => {
  for (let seed = 1; seed <= 500; seed++) {
    assert.equal(pickPattern(30, mulberry32(seed)).length, 1);
  }
});

test('combinations appear later', () => {
  const rng = mulberry32(42);
  const shapes = new Set();
  for (let i = 0; i < 2000; i++) {
    const pattern = pickPattern(200, rng);
    const isSequence = pattern.some(h => h.delay > 0);
    shapes.add(isSequence ? 'sequence' : `size${pattern.length}`);
  }
  for (const shape of ['size1', 'size2', 'size3', 'sequence']) assert.ok(shapes.has(shape), shape);
});

test('no sequences before 90 s and no walls before 150 s', () => {
  const rng = mulberry32(7);
  for (let i = 0; i < 2000; i++) {
    const early = pickPattern(80, rng);
    assert.ok(early.every(h => h.delay === 0));
    assert.ok(early.length <= 2);
    assert.ok(pickPattern(140, rng).length <= 2);
  }
});

test('every pattern is survivable', () => {
  const rng = mulberry32(2026);
  const kinds = new Set(['tree', 'bauble', 'snowball', 'present', 'arch']);
  for (let i = 0; i < 5000; i++) {
    const t = rng() * 600;
    const pattern = pickPattern(t, rng);
    assert.ok(pattern.length >= 1);
    // Group hazards that arrive at the same moment.
    const groups = new Map();
    for (const h of pattern) {
      assert.ok(covered(h).every(l => [0, 1, 2].includes(l)), 'arch sticks out of the road');
      if ((h.span ?? 1) > 1) assert.equal(h.kind, 'arch', 'only arches are wide');
      assert.ok(kinds.has(h.kind));
      if (!groups.has(h.delay)) groups.set(h.delay, []);
      groups.get(h.delay).push(h);
    }
    for (const [delay, group] of groups) {
      const lanesUsed = group.flatMap(covered);
      assert.equal(new Set(lanesUsed).size, lanesUsed.length, 'two hazards in one lane at once');
      assert.ok(lanesUsed.length < 3 || group.some(h => h.kind !== 'tree'), 'every lane blocked by trees');
      assert.ok(group.filter(h => h.kind === 'tree').length < 3, 'three trees block every lane');
      if (delay > 0) assert.ok(delay >= DUCK_AFTER_JUMP, 'follow-up too soon to react');
    }
    // A sequence is: jumpable hazard, then an arch to duck under in the same lane.
    const later = pattern.filter(h => h.delay > 0);
    for (const second of later) {
      const first = pattern.find(h => h.delay === 0 && h.lane === second.lane);
      assert.ok(first && JUMPABLE.includes(first.kind));
      assert.equal(second.kind, 'arch');
    }
  }
});

test('run clock ignores time spent away from the tab', () => {
  // A 10-minute gap (hidden tab, locked phone) adds only one capped frame.
  assert.equal(advanceClock(10, 600), 10 + MAX_FRAME_SECONDS);
  assert.ok(Math.abs(advanceClock(10, 0.016) - 10.016) < 1e-9);
  assert.equal(advanceClock(5, -1), 5);
});

test('jumpable objects are baubles, snowballs and presents', () => {
  assert.deepEqual([...JUMPABLE].sort(), ['bauble', 'present', 'snowball']);
});

test('all five obstacle kinds appear in play', () => {
  const rng = mulberry32(99);
  const seen = new Set();
  for (let i = 0; i < 3000; i++) for (const h of pickPattern(200, rng)) seen.add(h.kind);
  assert.deepEqual([...seen].sort(), ['arch', 'bauble', 'present', 'snowball', 'tree']);
});

test('wide garland arches span 2 lanes from 20 s and all 3 lanes from 45 s', () => {
  const spansAt = t => {
    const rng = mulberry32(99), spans = new Set();
    for (let i = 0; i < 3000; i++) for (const h of pickPattern(t, rng)) spans.add(h.span ?? 1);
    return spans;
  };
  assert.deepEqual([...spansAt(10)], [1]);
  assert.ok(spansAt(30).has(2) && !spansAt(30).has(3));
  assert.ok(spansAt(60).has(2) && spansAt(60).has(3));
});

test('from 90 s a two-lane arch can come with a tree in the free lane', () => {
  const rng = mulberry32(5);
  let found = false;
  for (let i = 0; i < 3000 && !found; i++) {
    const p = pickPattern(120, rng);
    found = p.some(h => h.span === 2) && p.some(h => h.kind === 'tree');
  }
  assert.ok(found);
});

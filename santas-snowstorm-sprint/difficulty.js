// Endless difficulty for Santa's Snowstorm Sprint (pure: no DOM, no canvas).
// Speed and spawn rate rise without limit; obstacle combinations unlock over
// time. Every pattern stays survivable in principle, but by roughly 3–4
// minutes hazards arrive faster than anyone can react.

const SPAWN_Y = 105;
const PLAYER_Y = 374;

/** Seconds between a jump and a garland in the same lane (jump lasts 0.72 s). */
export const DUCK_AFTER_JUMP = 0.85;

/** Longest step one animation frame may add to the run clock (seconds). */
export const MAX_FRAME_SECONDS = 0.035;

/**
 * Advance the run clock by one frame. Frames stop while the tab is hidden, so a
 * long gap counts as a single capped frame instead of wall-clock time away.
 */
export function advanceClock(elapsed, rawSeconds) {
  return elapsed + Math.min(MAX_FRAME_SECONDS, Math.max(0, rawSeconds));
}

/** Hazard speed in px/s after t seconds. */
export function speedAt(t) {
  return 220 + 1.6 * t + 0.006 * t * t;
}

/** Base seconds between patterns (before random jitter). */
export function spawnGapAt(t) {
  return Math.max(0.55, 1.5 - 0.006 * t);
}

/** Seconds a hazard needs from appearing to reaching Santa. */
export function travelTime(t) {
  return (PLAYER_Y - SPAWN_Y) / speedAt(t);
}

function pickKind(rng) {
  const roll = rng();
  return roll < 0.3 ? 'bauble' : roll < 0.55 ? 'snowball' : roll < 0.78 ? 'garland' : 'crate';
}

function shuffledLanes(rng) {
  const lanes = [0, 1, 2];
  for (let i = lanes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
  }
  return lanes;
}

// Pattern weights by phase: [single, double, sequence, wall].
function weightsAt(t) {
  if (t < 45) return [1, 0, 0, 0];
  if (t < 90) return [0.6, 0.4, 0, 0];
  if (t < 150) return [0.4, 0.35, 0.25, 0];
  return [0.25, 0.3, 0.25, 0.2];
}

/**
 * Next obstacle pattern. Each hazard: { lane, kind, delay } where delay is
 * seconds after the pattern starts.
 */
export function pickPattern(t, rng) {
  const weights = weightsAt(t);
  let roll = rng();
  let shape = 0;
  while (shape < weights.length - 1 && roll >= weights[shape]) roll -= weights[shape++];
  const lanes = shuffledLanes(rng);

  if (shape === 1) {
    // Two lanes blocked at once; the third is always free.
    return [0, 1].map(i => ({ lane: lanes[i], kind: pickKind(rng), delay: 0 }));
  }
  if (shape === 2) {
    // Jump, then duck, in the same lane.
    return [
      { lane: lanes[0], kind: rng() < 0.5 ? 'bauble' : 'snowball', delay: 0 },
      { lane: lanes[0], kind: 'garland', delay: DUCK_AFTER_JUMP }
    ];
  }
  if (shape === 3) {
    // All three lanes, but never three crates: one lane is always passable by jumping or ducking.
    const kinds = lanes.map(() => pickKind(rng));
    if (kinds.every(kind => kind === 'crate')) kinds[Math.floor(rng() * 3)] = 'garland';
    return lanes.map((lane, i) => ({ lane, kind: kinds[i], delay: 0 }));
  }
  return [{ lane: lanes[0], kind: pickKind(rng), delay: 0 }];
}

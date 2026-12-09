// Pure chiptune data and helpers: no DOM, no Web Audio. Used by shared/audio.js
// and tested by tests/chiptune.test.js.
// All three melodies are traditional and in the public domain; the arrangements
// (simple root/fifth bass lines) are written for this site.

const NOTE_INDEX = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };

/** Equal-temperament frequency in Hz for a note name such as 'A4' or 'C#5'. */
export function noteToFrequency(note) {
  const match = /^([A-G]#?)([0-8])$/.exec(String(note));
  if (!match) throw new Error(`Invalid note: ${note}`);
  const midi = (Number(match[2]) + 1) * 12 + NOTE_INDEX[match[1]];
  return 440 * 2 ** ((midi - 69) / 12);
}

// Bass helper: one entry per bar, alternating root and fifth so each bar
// fills exactly `beats` beats.
const ROOT_FIFTH = { C: ['C3', 'G2'], F: ['F2', 'C3'], G: ['G2', 'D3'], D: ['D3', 'A2'] };
function bassBars(chords, beats) {
  return chords.flatMap(chord => {
    const [root, fifth] = ROOT_FIFTH[chord];
    return beats === 3 ? [[root, 1], [fifth, 1], [fifth, 1]] : [[root, 2], [fifth, 2]];
  });
}

// --- Jingle Bells (chorus), 4/4, C major ---
const jingleHalf = ending => [
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
  ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
  ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
  ...ending
];
const jingleMelody = [
  ...jingleHalf([['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 2], ['G5', 2]]),
  ...jingleHalf([['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4]])
];
const jingleBass = bassBars(['C', 'C', 'C', 'C', 'F', 'C', 'D', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C'], 4);

// --- O Tannenbaum, 3/4 with a one-beat pickup, G major ---
const tannenA = last => [
  ['G4', 0.75], ['G4', 0.25], ['G4', 1.5], ['A4', 0.5],
  ['B4', 0.75], ['B4', 0.25], ['B4', 1.5], ['B4', 0.5],
  ['A4', 0.5], ['B4', 0.5], ['C5', 1], ['F#4', 1],
  ...last
];
const tannenMelody = [
  ['D4', 1],
  ...tannenA([['A4', 1], ['G4', 1], ['D4', 1]]),
  ['D5', 0.5], ['D5', 0.5], ['B4', 1], ['E5', 0.75], ['D5', 0.25],
  ['D5', 0.5], ['C5', 0.5], ['C5', 1.5], ['C5', 0.5],
  ['C5', 0.5], ['C5', 0.5], ['A4', 1], ['D5', 0.75], ['C5', 0.25],
  ['C5', 0.5], ['B4', 0.5], ['B4', 1.5], ['D4', 0.5],
  ...tannenA([['A4', 1], ['G4', 2]])
];
const tannenBass = [['R', 1], ...bassBars(['G', 'G', 'D', 'G', 'G', 'C', 'D', 'G', 'G', 'G', 'D', 'G'], 3)];

// --- Deck the Halls, 4/4, F major (B flat written as A#) ---
const deckLine = [
  ['C5', 1.5], ['A#4', 0.5], ['A4', 1], ['G4', 1],
  ['F4', 1], ['G4', 1], ['A4', 1], ['F4', 1],
  ['G4', 0.5], ['A4', 0.5], ['A#4', 0.5], ['G4', 0.5], ['A4', 1.5], ['G4', 0.5],
  ['F4', 1], ['E4', 1], ['F4', 2]
];
const deckMelody = [
  ...deckLine,
  ...deckLine,
  ['G4', 1.5], ['A4', 0.5], ['A#4', 1], ['G4', 1],
  ['A4', 1.5], ['A#4', 0.5], ['C5', 1], ['G4', 1],
  ['A4', 0.5], ['B4', 0.5], ['C5', 1], ['D5', 0.5], ['E5', 0.5], ['F5', 1],
  ['E5', 1], ['D5', 1], ['C5', 2],
  ...deckLine
];
const deckChords = ['F', 'F', 'C', 'F'];
const deckBass = bassBars([...deckChords, ...deckChords, 'C', 'F', 'C', 'C', ...deckChords], 4);

export const SONGS = [
  { name: 'Jingle Bells', bpm: 150, melody: jingleMelody, bass: jingleBass },
  { name: 'O Tannenbaum', bpm: 100, melody: tannenMelody, bass: tannenBass },
  { name: 'Deck the Halls', bpm: 130, melody: deckMelody, bass: deckBass }
];

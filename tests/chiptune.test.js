// Tests for the pure chiptune helpers (note frequencies and song data).
import test from 'node:test';
import assert from 'node:assert/strict';
import { noteToFrequency, SONGS } from '../shared/chiptune.js';

test('A4 is 440 Hz and C5 is ~523.25 Hz', () => {
  assert.equal(noteToFrequency('A4'), 440);
  assert.ok(Math.abs(noteToFrequency('C5') - 523.25) < 0.01);
  assert.ok(Math.abs(noteToFrequency('F#3') - 185.0) < 0.01);
});

test('invalid notes throw', () => {
  assert.throws(() => noteToFrequency('H2'));
});

test('songs are the three public-domain carols', () => {
  assert.deepEqual(SONGS.map(s => s.name), ['Jingle Bells', 'O Tannenbaum', 'Deck the Halls']);
});

test('every song has valid, non-trivial note data', () => {
  for (const song of SONGS) {
    assert.ok(song.bpm >= 80 && song.bpm <= 180);
    assert.ok(song.melody.length >= 16);
    for (const [note, beats] of [...song.melody, ...song.bass]) {
      assert.ok(beats > 0);
      if (note !== 'R') assert.ok(noteToFrequency(note) > 0);
    }
  }
});

test('melody and bass last equally long in each song', () => {
  const total = part => part.reduce((sum, [, beats]) => sum + beats, 0);
  for (const song of SONGS) assert.equal(total(song.melody), total(song.bass), song.name);
});

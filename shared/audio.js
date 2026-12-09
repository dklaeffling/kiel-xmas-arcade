// Shared sound for every page: short game effects plus looping chiptune carols.
// Exposes window.ArcadeAudio = { play, setEnabled, isEnabled }.
// Audio only starts from a user gesture (toggle click, name pop-up, or the first
// click/tap/key on a page when sound was already switched on earlier).
import { noteToFrequency, SONGS } from './chiptune.js?v=20261209-1';
import { t } from './i18n.js?v=20261209-10';

const STORAGE_KEY = 'kiel-christmas-arcade-sound';
const MUSIC_VOLUME = 0.05;
const LOOKAHEAD_SECONDS = 0.3;
const SCHEDULER_MS = 100;

let enabled = false;
try { enabled = localStorage.getItem(STORAGE_KEY) === 'on'; } catch { /* Storage blocked: sound stays off. */ }

let context;
let musicGain;
let schedulerId;
// Playback position: which song, index of the next melody/bass note, and the
// audio-clock time at which each next note starts.
const music = { song: 0, melodyIndex: 0, bassIndex: 0, melodyTime: 0, bassTime: 0 };

function getContext() {
  context ||= new (window.AudioContext || window.webkitAudioContext)();
  if (!musicGain) {
    musicGain = context.createGain();
    musicGain.gain.value = MUSIC_VOLUME;
    musicGain.connect(context.destination);
  }
  return context;
}

// --- Game effects (unchanged sounds) ---
function tone(frequency, duration = 0.12, type = 'sine') {
  if (!enabled) return;
  try {
    const ctx = getContext();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration + 0.02);
  } catch { /* Browsers may block audio until the next user gesture. */ }
}

// --- Music ---
function scheduleNote(note, start, seconds, type, level) {
  if (note === 'R') return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = noteToFrequency(note);
  const end = start + seconds * 0.9; // small gap between notes for a chiptune feel
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(level, start + 0.01);
  gain.gain.setValueAtTime(level, Math.max(start + 0.01, end - 0.04));
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  oscillator.connect(gain).connect(musicGain);
  oscillator.start(start);
  oscillator.stop(end + 0.02);
}

function scheduleMusic() {
  const horizon = context.currentTime + LOOKAHEAD_SECONDS;
  // Loop so a whole song boundary can be crossed inside one scheduler tick.
  for (let guard = 0; guard < 64; guard++) {
    const song = SONGS[music.song];
    const beat = 60 / song.bpm;
    const melodyNext = song.melody[music.melodyIndex];
    const bassNext = song.bass[music.bassIndex];
    if (!melodyNext && !bassNext) {
      // Song finished: one beat of rest, then the next carol.
      const songEnd = Math.max(music.melodyTime, music.bassTime) + beat;
      music.song = (music.song + 1) % SONGS.length;
      Object.assign(music, { melodyIndex: 0, bassIndex: 0, melodyTime: songEnd, bassTime: songEnd });
      continue;
    }
    if (melodyNext && music.melodyTime < horizon) {
      scheduleNote(melodyNext[0], music.melodyTime, melodyNext[1] * beat, 'square', 0.55);
      music.melodyTime += melodyNext[1] * beat;
      music.melodyIndex += 1;
    } else if (bassNext && music.bassTime < horizon) {
      scheduleNote(bassNext[0], music.bassTime, bassNext[1] * beat, 'triangle', 0.9);
      music.bassTime += bassNext[1] * beat;
      music.bassIndex += 1;
    } else {
      break;
    }
  }
}

function startMusic() {
  if (!enabled || schedulerId) return;
  try {
    const ctx = getContext();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const start = ctx.currentTime + 0.1;
    Object.assign(music, { song: 0, melodyIndex: 0, bassIndex: 0, melodyTime: start, bassTime: start });
    scheduleMusic();
    schedulerId = setInterval(scheduleMusic, SCHEDULER_MS);
  } catch { /* Audio unavailable: the games still work silently. */ }
}

function stopMusic() {
  clearInterval(schedulerId);
  schedulerId = undefined;
  // Fade out anything already scheduled by swapping in a fresh gain node.
  if (musicGain && context) {
    const old = musicGain;
    old.gain.setTargetAtTime(0.0001, context.currentTime, 0.03);
    setTimeout(() => old.disconnect(), 300);
    musicGain = undefined;
  }
}

// --- Toggle buttons ---
function paint() {
  document.querySelectorAll('[data-sound-toggle]').forEach(button => {
    button.setAttribute('aria-pressed', String(enabled));
    button.setAttribute('aria-label', t(enabled ? 'sound.on' : 'sound.off'));
  });
}

function setEnabled(on) {
  enabled = Boolean(on);
  try { localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off'); } catch { /* Works for this visit only. */ }
  paint();
  if (enabled) { startMusic(); armUnlock(); }
  else stopMusic();
}

document.addEventListener('click', event => {
  if (event.target.closest('[data-sound-toggle]')) setEnabled(!enabled);
});

// Browsers keep audio suspended until a real gesture. Returning visitors with
// sound on, or an enable that came from a non-activating key (e.g. Escape),
// get started/resumed at the next click, tap or key press on this page.
// Touch pointerdown does not count as activation in some browsers (iOS Safari),
// so listen to several gesture events and stop only once audio really runs.
const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
function disarmUnlock() {
  UNLOCK_EVENTS.forEach(type => document.removeEventListener(type, unlockOnGesture, true));
}
function unlockOnGesture() {
  if (!enabled) { disarmUnlock(); return; }
  startMusic();
  if (!context || document.hidden) return;
  if (context.state === 'running') { disarmUnlock(); return; }
  context.resume().then(() => { if (context.state === 'running') disarmUnlock(); }).catch(() => {});
}
function armUnlock() {
  UNLOCK_EVENTS.forEach(type => document.addEventListener(type, unlockOnGesture, true));
}
if (enabled) armUnlock();

// Pause while the tab is hidden (other tab, locked phone), resume on return.
document.addEventListener('visibilitychange', () => {
  if (!context || !enabled) return;
  if (document.hidden) context.suspend().catch(() => {});
  else context.resume().catch(() => {});
});

window.ArcadeAudio = {
  play(name) {
    if (name === 'bell') { tone(880, 0.13, 'triangle'); setTimeout(() => tone(1175, 0.18, 'triangle'), 90); }
    else if (name === 'pickup') tone(1046, 0.08, 'sine');
    else if (name === 'storm') tone(180, 0.3, 'sawtooth');
    else if (name === 'thump') tone(280, 0.11, 'triangle');
  },
  setEnabled,
  isEnabled: () => enabled
};

paint(); // Module scripts run after parsing, so the buttons exist.
window.addEventListener('arcade:langchange', paint);

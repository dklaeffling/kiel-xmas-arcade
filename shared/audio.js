(() => {
  const key = 'kiel-christmas-arcade-sound';
  let enabled = false;
  let context;
  try { enabled = localStorage.getItem(key) === 'on'; } catch (_) { /* Keep audio off when storage is unavailable. */ }
  const buttons = () => document.querySelectorAll('[data-sound-toggle]');
  const paint = () => buttons().forEach((button) => {
    button.setAttribute('aria-pressed', String(enabled));
    const label = enabled ? 'Sound on' : 'Sound off';
    button.innerHTML = `<span aria-hidden="true">♪</span> ${label}`;
  });
  const tone = (frequency, duration = 0.12, type = 'sine') => {
    if (!enabled) return;
    try {
      context ||= new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + duration + 0.02);
    } catch (_) { /* Browsers may block audio until the next user gesture. */ }
  };
  document.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-sound-toggle]');
    if (toggle) {
      enabled = !enabled;
      try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch (_) { /* Audio still works for this visit. */ }
      paint();
      if (enabled) tone(740, 0.11, 'triangle');
    }
  });
  window.ArcadeAudio = { play(name) {
    if (name === 'bell') { tone(880, .13, 'triangle'); setTimeout(() => tone(1175, .18, 'triangle'), 90); }
    else if (name === 'pickup') tone(1046, .08, 'sine');
    else if (name === 'storm') tone(180, .3, 'sawtooth');
    else if (name === 'thump') tone(280, .11, 'triangle');
  }};
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint, { once: true });
  else paint();
})();

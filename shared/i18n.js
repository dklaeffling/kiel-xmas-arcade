// English/German switching for every page.
// - pickLanguage/translate are pure (tested in tests/i18n.test.js).
// - In the browser: translates [data-i18n] text and [data-i18n-attr] attributes,
//   wires the EN | DE toggle, and fires 'arcade:langchange' so games can
//   re-render text they draw themselves.
import { STRINGS } from './strings.js?v=20261209-10';

const STORAGE_KEY = 'kiel-christmas-arcade-lang';
const SUPPORTED = ['en', 'de'];

/** Saved choice if valid, else first supported browser language, else English. */
export function pickLanguage(stored, browserLangs) {
  if (SUPPORTED.includes(stored)) return stored;
  for (const tag of browserLangs || []) {
    const base = String(tag).toLowerCase().split('-')[0];
    if (SUPPORTED.includes(base)) return base;
  }
  return 'en';
}

/** Text for key in lang with {placeholders} filled; falls back to English, then the key. */
export function translate(lang, key, vars = {}, dict = STRINGS) {
  const text = dict[lang]?.[key] ?? dict.en?.[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}

// ----- Browser-only part -----
const inBrowser = typeof document !== 'undefined';
let current = 'en';
if (inBrowser) {
  let stored = null;
  try { stored = localStorage.getItem(STORAGE_KEY); } catch { /* storage blocked */ }
  current = pickLanguage(stored, navigator.languages || [navigator.language]);
}

export function getLang() { return current; }
export function t(key, vars) { return translate(current, key, vars); }

/** Translate static markup: data-i18n="key" (text) and data-i18n-attr="attr:key;attr:key". */
export function applyTranslations(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-attr]').forEach(el => {
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const [attr, key] = pair.split(':').map(s => s.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    }
  });
}

/** Set an element to a translated key and keep it in sync on language change; no key clears it. */
export function setText(el, key) {
  if (!el) return;
  if (!key) { delete el.dataset.i18n; el.textContent = ''; return; }
  el.dataset.i18n = key;
  el.textContent = t(key);
}

function paintToggles() {
  document.querySelectorAll('[data-lang-toggle]').forEach(button => {
    button.innerHTML = SUPPORTED.map(lang => `<span class="${lang === current ? 'is-active' : ''}">${lang.toUpperCase()}</span>`).join('');
    button.setAttribute('aria-label', t('lang.switch'));
  });
}

export function setLang(lang) {
  current = pickLanguage(lang, []);
  try { localStorage.setItem(STORAGE_KEY, current); } catch { /* works for this visit only */ }
  render();
  window.dispatchEvent(new CustomEvent('arcade:langchange', { detail: { lang: current } }));
}

function render() {
  document.documentElement.lang = current;
  applyTranslations();
  paintToggles();
}

if (inBrowser) {
  document.addEventListener('click', event => {
    if (event.target.closest('[data-lang-toggle]')) setLang(current === 'en' ? 'de' : 'en');
  });
  render(); // module scripts run after parsing, so the markup exists
}

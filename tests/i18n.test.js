// Tests for the English/German dictionary and language selection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS } from '../shared/strings.js';
import { pickLanguage, translate } from '../shared/i18n.js';

const placeholders = text => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();

test('English and German have exactly the same keys', () => {
  assert.deepEqual(Object.keys(STRINGS.de).sort(), Object.keys(STRINGS.en).sort());
});

test('every translation keeps the same {placeholders}', () => {
  for (const key of Object.keys(STRINGS.en)) {
    assert.deepEqual(placeholders(STRINGS.de[key]), placeholders(STRINGS.en[key]), key);
  }
});

test('no empty translations', () => {
  for (const lang of ['en', 'de']) {
    for (const [key, text] of Object.entries(STRINGS[lang])) assert.ok(text.trim().length > 0, `${lang}.${key}`);
  }
});

test('language choice: saved choice, else browser language, else English', () => {
  assert.equal(pickLanguage(null, ['de-DE', 'en']), 'de');
  assert.equal(pickLanguage(null, ['fr-FR', 'en-GB']), 'en');
  assert.equal(pickLanguage(null, ['fr-FR']), 'en');
  assert.equal(pickLanguage('en', ['de-DE']), 'en');
  assert.equal(pickLanguage('xx', ['de']), 'de');
  assert.equal(pickLanguage(null, []), 'en');
});

test('translate fills placeholders', () => {
  const dict = { en: { hi: 'Hi {name}' }, de: { hi: 'Hallo {name}' } };
  assert.equal(translate('de', 'hi', { name: 'Ada' }, dict), 'Hallo Ada');
});

test('missing German text falls back to English, then to the key', () => {
  const dict = { en: { only: 'English only' }, de: {} };
  assert.equal(translate('de', 'only', {}, dict), 'English only');
  assert.equal(translate('de', 'missing.key', {}, dict), 'missing.key');
});

test('German storm messages stay grammatical with any place name and one parcel', () => {
  const de = STRINGS.de;
  // Place names are quoted as a route name, so no article/case ending is needed.
  for (const key of ['supply.copy.missed', 'supply.copy.delayed', 'supply.copy.delayedOne']) {
    assert.match(de[key], /Route „\{place\}“/, key);
  }
  // Exactly one delivered parcel uses singular wording.
  assert.match(translate('de', 'supply.copy.delayedOne', { delayed: 3, place: 'X' }), /1 Paket kam/);
});

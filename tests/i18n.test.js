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

test('every Supply Chain key used by the game exists in both languages', async () => {
  const { EVENTS } = await import('../santas-supply-chain/supply-sim.js');
  const keys = [
    'supply.intro.title', 'supply.intro.order', 'supply.intro.forecast', 'supply.intro.news', 'supply.intro.plan',
    'supply.intro.goal', 'supply.start', 'supply.resume', 'supply.help', 'supply.map', 'supply.skip', 'supply.hud.week', 'supply.kiel',
    'supply.send', 'supply.home.name', 'supply.friend.name', 'supply.distant.name', 'supply.closed', 'supply.late', 'supply.forecast.week', 'supply.outlook.calm', 'supply.outlook.snowy',
    'supply.outlook.stormy', 'supply.max', 'supply.end.score', 'supply.fewer', 'supply.more',
    'supply.task', 'supply.coach.need', 'supply.coach.rows', 'supply.coach.send', 'supply.coach.ok', 'supply.arrives',
    'supply.thisWeek', 'supply.legend.safe', 'supply.legend.risk', 'supply.stormRule', 'supply.noStorms',
    'supply.banner.storm', 'supply.banner.lost', 'supply.banner.lostOne', 'supply.banner.none',
    'supply.banner.clear', 'supply.sum.title', 'supply.sum.onTime', 'supply.sum.arrived', 'supply.sum.nothing',
    'supply.sum.lost', 'supply.sum.melted', 'supply.sum.points', 'supply.intro.points', 'supply.intro.extra', 'supply.end.formula', 'supply.surplus', 'supply.sum.spent', 'supply.sum.stored',
    'supply.next', 'supply.toEnd',
    ...['comparative', 'interdependence', 'derisking', 'autonomy', 'justInCase', 'bullwhip'].map(k => `supply.title.${k}`),
    ...EVENTS.flatMap(e => [`supply.event.${e}.title`, `supply.event.${e}.effect`])
  ];
  for (const key of keys) {
    assert.ok(STRINGS.en[key], `en ${key}`); assert.ok(STRINGS.de[key], `de ${key}`);
  }
  // No leftover keys from the old one-round game.
  const unused = Object.keys(STRINGS.en).filter(k => k.startsWith('supply.') && !keys.includes(k));
  assert.deepEqual(unused, []);
});

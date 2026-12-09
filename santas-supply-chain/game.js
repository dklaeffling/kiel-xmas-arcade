// Santa's Supply Chain: game flow (intro → 4 × [look & decide → watch] → end).
// Rules live in supply-sim.js, the map in map.js; this file wires the HTML panel.
import { getNickname, saveBestScore } from '../shared/leaderboards.js?v=20261209-2';
import { t, setText } from '../shared/i18n.js?v=20261209-8';
import {
  CONFIG, SUPPLIERS, newGame, orderLimits, orderCost, resolveWeek, isOver, finalScore, endTitle,
  firstGameFlag, pickScenario, createScenario
} from './supply-sim.js?v=20261209-2';
import { createMap } from './map.js?v=20261209-3';

(() => {
  const $ = id => document.getElementById(id);
  const storage = (() => { try { return window.localStorage; } catch { return undefined; } })();
  const flag = firstGameFlag(storage);
  const randomSeed = () => Math.floor(Math.random() * 2 ** 31);
  const map = createMap($('supply-map'));
  const EVENT_ICONS = { canal: '🚧', tariff: '💸', exportControls: '🛑', energy: '⚡', balticDeal: '🤝', iceberg: '🧊', boom: '📈', calm: '🌊' };
  const OUTLOOK_ICONS = { calm: '🌤️', snowy: '🌨️', stormy: '⛈️' };
  const totalDemand = CONFIG.demand.reduce((a, b) => a + b, 0);

  let firstGame = flag.isFirst();
  let state = newGame(pickScenario(flag, randomSeed()));
  let orders = { home: 0, friend: 0, distant: 0 };
  let phase = 'intro'; // intro | decide | watch | end
  let started = false;

  const incoming = w => state.pipeline.filter(p => p.arriveWeek === w).reduce((s, p) => s + p.qty, 0);
  const signed = n => `${n >= 0 ? '+' : ''}${n}`;

  function riskClass(r) { return r < 0.2 ? 'lo' : r < 0.35 ? 'mid' : 'hi'; }

  function renderForecast() {
    const cells = [];
    for (let i = 0; i < 3; i++) {
      const w = state.week + i;
      const week = state.scenario.weeks[w];
      if (week) {
        cells.push(`<div class="forecast-cell${i === 0 ? ' now' : ''}" title="${t(`supply.outlook.${week.outlook}`)}">${t('supply.forecast.week', { n: w + 1 })}<b aria-hidden="true">${OUTLOOK_ICONS[week.outlook]}</b><span class="visually-hidden">${t(`supply.outlook.${week.outlook}`)}</span></div>`);
      } else if (w === CONFIG.weeks) {
        cells.push('<div class="forecast-cell">24.12<b aria-hidden="true">🎄</b></div>');
      }
    }
    $('forecast').innerHTML = cells.join('');
  }

  function renderPanel() {
    const over = isOver(state);
    const w = Math.min(state.week, CONFIG.weeks - 1);
    const week = state.scenario.weeks[w]; // after Christmas: keep showing week 4
    setText($('hud-week'), null);
    $('hud-week').textContent = t('supply.hud.week', { n: w + 1, total: CONFIG.weeks });
    const cost = over ? 0 : orderCost(state, orders);
    $('hud-coins').textContent = `🪙 ${state.coins - cost}`;
    const need = CONFIG.demand[w];
    $('kiel-line').textContent = t('supply.kiel', { need, stock: state.stock });
    const covered = over ? 0 : state.stock + incoming(state.week) + orders.home + orders.friend;
    $('kiel-bar').style.width = `${Math.min(100, (covered / need) * 100)}%`;
    renderForecast();
    {
      $('event-icon').textContent = EVENT_ICONS[week.event];
      $('event-title').textContent = t(`supply.event.${week.event}.title`);
      $('event-effect').textContent = t(`supply.event.${week.event}.effect`);
      $('event-card').classList.toggle('calm', week.event === 'calm');
    }
    const limits = over ? null : orderLimits(state);
    const deciding = phase === 'decide';
    document.querySelectorAll('.supply-row').forEach(row => {
      const name = row.dataset.supplier;
      const place = t(`supply.${name}.name`);
      row.querySelector('[data-count]').textContent = orders[name];
      row.querySelector('[data-step-label="fewer"]').setAttribute('aria-label', t('supply.fewer', { place }));
      row.querySelector('[data-step-label="more"]').setAttribute('aria-label', t('supply.more', { place }));
      if (!limits) return;
      const l = limits[name];
      const priceTag = row.querySelector('[data-price]');
      priceTag.textContent = `🪙${l.price}`;
      priceTag.classList.toggle('changed', l.price !== CONFIG.suppliers[name].price);
      const lead = CONFIG.suppliers[name].lead + (name === 'distant' && week.event === 'canal' ? 1 : 0);
      const leadTag = row.querySelector('[data-lead]');
      leadTag.textContent = lead === 0 ? t('supply.weeks.now') : t('supply.weeks.later', { n: lead });
      leadTag.classList.toggle('changed', name === 'distant' && week.event === 'canal');
      const riskTag = row.querySelector('[data-risk]');
      const risk = name === 'home' ? 0 : week.risk[name];
      riskTag.textContent = l.available ? `⛈ ${Math.round(risk * 100)}%` : l.late ? `🎄 ${t('supply.late')}` : t('supply.closed');
      riskTag.className = `supply-tag ${l.available ? riskClass(risk) : 'hi'}`;
      row.classList.toggle('closed', !l.available);
      row.querySelector('[data-step="-1"]').disabled = !deciding || orders[name] === 0;
      row.querySelector('[data-step="1"]').disabled = !deciding || !l.available || orders[name] >= l.capacity || cost + l.price > state.coins;
    });
    $('send-label').textContent = over ? '' : `${t('supply.send', { n: state.week + 1 })} · 🪙${cost}`;
    $('send-button').disabled = !deciding;
    const hint = deciding && firstGame && state.week === 0;
    document.querySelectorAll('.supply-row [data-step="1"], #send-button').forEach(el => el.classList.toggle('hint', hint));
  }

  function showIntro() {
    setText($('start-button').querySelector('span'), started ? 'supply.resume' : 'supply.start');
    $('intro').hidden = false;
  }

  async function send() {
    if (phase !== 'decide') return; // guards double clicks
    phase = 'watch';
    const before = state;
    const { state: after, report } = resolveWeek(before, orders);
    orders = { home: 0, friend: 0, distant: 0 };
    renderPanel();
    $('hud-coins').textContent = `🪙 ${before.coins - report.cost}`; // paid now; income comes next week
    $('week-result').textContent = '';
    $('skip-hint').hidden = false;
    const delayed = report.delayed.friend + report.delayed.distant;
    if (window.ArcadeAudio) window.ArcadeAudio.play(delayed > 0 ? 'storm' : 'bell');
    await map.play(report, before, after);
    $('skip-hint').hidden = true;
    state = after;
    $('week-result').textContent = t('supply.result.week', { n: report.week + 1, served: report.served, demand: report.demand });
    if (isOver(state)) { await finish(); return; }
    phase = 'decide';
    map.draw(state);
    renderPanel();
  }

  function renderEnd() {
    setText($('end-title'), endTitle(state));
    $('end-score').textContent = t('supply.end.score', { served: state.served, total: totalDemand, spent: state.spent, score: signed(finalScore(state)) });
  }

  async function finish() {
    phase = 'end';
    flag.markPlayed();
    firstGame = false;
    renderPanel();
    renderEnd();
    const newBest = document.querySelector('[data-new-best]');
    newBest.hidden = true;
    $('end-screen').hidden = false;
    if (window.ArcadeAudio) window.ArcadeAudio.play('bell');
    const status = $('leaderboard-status');
    if (!getNickname()) { setText(status, 'score.addName'); return; }
    setText(status, null); status.textContent = '…';
    const saved = await saveBestScore('santas-supply-chain-v2', finalScore(state));
    setText(status, saved === 'saved' || saved === 'unchanged' ? null : 'score.notSaved');
    newBest.hidden = saved !== 'saved';
  }

  function replay() {
    // Every replay is a new random scenario (even if storage can't remember the first game).
    state = newGame(createScenario(randomSeed()));
    orders = { home: 0, friend: 0, distant: 0 };
    $('end-screen').hidden = true;
    document.querySelector('[data-new-best]').hidden = true;
    $('week-result').textContent = '';
    phase = 'decide';
    map.draw(state);
    renderPanel();
  }

  document.querySelector('.supply-panel').addEventListener('click', (event) => {
    const button = event.target.closest('[data-step]');
    if (!button || phase !== 'decide' || button.disabled) return;
    const name = button.closest('.supply-row').dataset.supplier;
    const step = Number(button.dataset.step);
    const next = { ...orders, [name]: Math.max(0, orders[name] + step) };
    const l = orderLimits(state)[name];
    if (step > 0 && (!l.available || next[name] > l.capacity || orderCost(state, next) > state.coins)) return;
    orders = next;
    renderPanel();
  });
  $('send-button').addEventListener('click', send);
  $('start-button').addEventListener('click', () => {
    $('intro').hidden = true;
    if (!started) { started = true; phase = 'decide'; renderPanel(); }
  });
  $('help-button').addEventListener('click', showIntro);
  $('supply-map').addEventListener('click', () => { if (map.playing) map.skip(); });
  $('replay-button').addEventListener('click', replay);
  window.addEventListener('arcade:langchange', () => { renderPanel(); if (phase === 'end') renderEnd(); });

  map.draw(state);
  renderPanel();
  showIntro();
})();

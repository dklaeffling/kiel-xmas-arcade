// Santa's Supply Chain: game flow (intro → 4 × [look & decide → watch → week summary] → end).
// Rules live in supply-sim.js, the map in map.js; this file wires the HTML panel.
import { getNickname, saveBestScore } from '../shared/leaderboards.js?v=20261209-2';
import { t, setText } from '../shared/i18n.js?v=20261209-10';
import {
  CONFIG, SUPPLIERS, newGame, orderLimits, orderCost, resolveWeek, isOver, finalScore, endTitle,
  firstGameFlag, pickScenario, createScenario, arrivalWeek, planCoverage, demandAt, weekPoints
} from './supply-sim.js?v=20261209-7';
import { createMap } from './map.js?v=20261209-8';

(() => {
  const $ = id => document.getElementById(id);
  const storage = (() => { try { return window.localStorage; } catch { return undefined; } })();
  const flag = firstGameFlag(storage);
  const randomSeed = () => Math.floor(Math.random() * 2 ** 31);
  const map = createMap($('supply-map'));
  const EVENT_ICONS = { canal: '🚧', tariff: '💸', exportControls: '🛑', energy: '⚡', balticDeal: '🤝', iceberg: '🧊', boom: '📈', portStrike: '✊', toyCraze: '🧸', calm: '🌊' };
  const OUTLOOK_ICONS = { calm: '🌤️', snowy: '🌨️', stormy: '⛈️' };
  const COACH = ['supply.coach.need', 'supply.coach.rows', 'supply.coach.send'];
  const emptyOrders = () => ({ home: 0, friend: 0, distant: 0 });

  let firstGame = flag.isFirst();
  let state = newGame(pickScenario(flag, randomSeed()));
  let orders = emptyOrders();
  let phase = 'intro'; // intro | decide | watch | summary | end
  let started = false;
  let coachStep = firstGame ? 0 : COACH.length; // pointers only in the first game
  let lastReport = null; // shown in the week summary
  let paidCoins = null;  // coin chip value while a week plays (before next week's income)

  const signed = n => `${n >= 0 ? '+' : ''}${n}`;
  const riskClass = r => (r >= 0.5 ? 'hi' : 'lo'); // storm front (red) or calm (green)
  // "1 North Pole, 3 Baltic" from per-supplier counts.
  const listOf = counts => SUPPLIERS.filter(n => counts[n]).map(n => `${counts[n]} ${t(`supply.${n}.name`)}`).join(', ');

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

  function renderCoach() {
    const deciding = phase === 'decide';
    const show = deciding && coachStep < COACH.length;
    $('coach').hidden = !show;
    $('task-line').hidden = show;
    if (show) $('coach-text').textContent = t(COACH[coachStep]);
    const targets = [['#kiel-plan', '.supply-kiel'], ['.supply-row'], ['#send-button']];
    document.querySelectorAll('.hint').forEach(el => el.classList.remove('hint'));
    if (show) for (const sel of targets[coachStep]) document.querySelectorAll(sel).forEach(el => el.classList.add('hint'));
  }

  function renderPanel() {
    const over = isOver(state);
    const w = Math.min(state.week, CONFIG.weeks - 1);
    const week = state.scenario.weeks[w]; // after Christmas: keep showing week 4
    $('hud-week').textContent = t('supply.hud.week', { n: w + 1, total: CONFIG.weeks });
    const cost = over ? 0 : orderCost(state, orders);
    $('hud-coins').textContent = `🪙 ${paidCoins ?? state.coins - cost}`;
    const need = over ? CONFIG.demand[w] : demandAt(state);
    $('kiel-line').textContent = t('supply.kiel', { need, stock: state.stock });
    $('task-line').textContent = over ? '' : t('supply.task', { n: state.week + 1, need });
    $('task-line').classList.toggle('empty', over);
    const cov = over ? { safe: 0, atRisk: 0, need } : planCoverage(state, orders);
    const pct = n => `${Math.min(100, (n / need) * 100)}%`;
    $('kiel-safe').style.width = pct(cov.safe);
    $('kiel-risk').style.width = pct(Math.min(cov.atRisk, Math.max(0, need - cov.safe)));
    const extra = cov.safe + cov.atRisk - need; // more than Kiel needs → goes to the warehouse
    $('kiel-surplus').textContent = extra > 0 ? t('supply.surplus', { n: extra }) : '';
    renderForecast();
    $('event-icon').textContent = EVENT_ICONS[week.event];
    $('event-title').textContent = t(`supply.event.${week.event}.title`);
    $('event-effect').textContent = t(`supply.event.${week.event}.effect`);
    $('event-card').classList.toggle('calm', week.event === 'calm');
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
      const maxTag = row.querySelector('[data-max]');
      maxTag.textContent = t('supply.max', { n: l.capacity });
      maxTag.className = `supply-tag${orders[name] >= l.capacity && l.available ? ' full' : ''}`;
      const arrives = arrivalWeek(state, name);
      const leadTag = row.querySelector('[data-lead]');
      leadTag.textContent = arrives === state.week ? t('supply.thisWeek') : t('supply.arrives', { n: arrives + 1 });
      leadTag.classList.toggle('changed', name === 'distant' && week.event === 'canal');
      const riskTag = row.querySelector('[data-risk]');
      const risk = name === 'home' ? 0 : week.risk[name];
      riskTag.textContent = !l.available ? (l.late ? `🎄 ${t('supply.late')}` : t('supply.closed'))
        : name === 'home' ? t('supply.noStorms') : `${risk >= 0.5 ? '⛈' : '🌤'} ${Math.round(risk * 100)}%`; // storm front vs calm
      riskTag.className = `supply-tag ${l.available ? riskClass(risk) : 'hi'}`;
      row.classList.toggle('closed', !l.available);
      row.querySelector('[data-step="-1"]').disabled = !deciding || orders[name] === 0;
      row.querySelector('[data-step="1"]').disabled = !deciding || !l.available || orders[name] >= l.capacity || cost + l.price > state.coins;
    });
    $('send-label').textContent = over ? '' : `${t('supply.send', { n: state.week + 1 })} · 🪙${cost}`;
    $('send-button').disabled = !deciding;
    renderCoach();
  }

  function showIntro() {
    setText($('start-button').querySelector('span'), started ? 'supply.resume' : 'supply.start');
    $('intro').hidden = false;
  }

  function renderSummary() {
    const r = lastReport; if (!r) return;
    $('sum-title').textContent = t('supply.sum.title', { n: r.week + 1 });
    const ok = r.served >= r.demand;
    $('sum-main').textContent = `${t('supply.sum.onTime', { served: r.served, demand: r.demand })} ${ok ? '✓' : '✗'}`;
    $('sum-main').className = `supply-sum-main ${ok ? 'ok' : 'short'}`;
    const items = [`<li>${t('supply.sum.arrived', { list: listOf(r.arrived) || t('supply.sum.nothing') })}</li>`];
    if (r.lost.friend + r.lost.distant > 0) items.push(`<li class="bad">⛈ ${t('supply.sum.lost', { list: listOf(r.lost) })}</li>`);
    if (r.melted) items.push(`<li class="bad">🧊 ${t('supply.sum.melted', { n: r.melted })}</li>`);
    items.push(`<li>${t('supply.sum.spent', { n: r.cost + r.fee })}</li>`);
    items.push(`<li>${t('supply.sum.stored', { n: r.stored })}</li>`);
    items.push(`<li class="points">${t('supply.sum.points', { served: r.served, coins: r.cost + r.fee, points: signed(weekPoints(r)) })}</li>`);
    $('sum-list').innerHTML = items.join('');
    $('next-label').textContent = t(isOver(state) ? 'supply.toEnd' : 'supply.next');
  }

  async function send() {
    if (phase !== 'decide') return; // guards double clicks
    phase = 'watch';
    coachStep = COACH.length;
    const before = state;
    const { state: after, report } = resolveWeek(before, orders);
    orders = emptyOrders();
    paidCoins = before.coins - report.cost; // paid now; income comes next week
    renderPanel();
    $('skip-hint').hidden = false;
    const lost = report.lost.friend + report.lost.distant;
    if (window.ArcadeAudio) window.ArcadeAudio.play(lost > 0 ? 'storm' : 'bell');
    await map.play(report, before, after);
    $('skip-hint').hidden = true;
    state = after; lastReport = report; paidCoins = null;
    phase = 'summary';
    renderPanel();
    renderSummary();
    $('week-summary').hidden = false;
    $('next-button').focus({ preventScroll: true });
  }

  function nextWeek() {
    if (phase !== 'summary') return;
    $('week-summary').hidden = true;
    if (isOver(state)) { finish(); return; }
    phase = 'decide';
    map.draw(state);
    renderPanel();
  }

  function renderEnd() {
    setText($('end-title'), endTitle(state));
    $('end-score').textContent = t('supply.end.score', { served: state.served, total: state.reports.reduce((n, r) => n + r.demand, 0) });
    $('end-formula').textContent = t('supply.end.formula', { served: state.served, spent: state.spent, score: finalScore(state) });
  }

  let gameId = 0; // ignores a slow leaderboard answer from a previous game
  async function finish() {
    phase = 'end';
    flag.markPlayed();
    firstGame = false;
    map.draw(state);
    renderPanel();
    renderEnd();
    const newBest = document.querySelector('[data-new-best]');
    newBest.hidden = true;
    $('end-screen').hidden = false;
    if (window.ArcadeAudio) window.ArcadeAudio.play('bell');
    const status = $('leaderboard-status');
    if (!getNickname()) { setText(status, 'score.addName'); return; }
    setText(status, null); // no save-status text in the end box (user request)
    const myGame = gameId;
    const saved = await saveBestScore('santas-supply-chain-v2', finalScore(state));
    if (myGame !== gameId) return;
    newBest.hidden = saved !== 'saved';
  }

  function replay() {
    // Every replay is a new random scenario (even if storage can't remember the first game).
    gameId += 1;
    state = newGame(createScenario(randomSeed()));
    orders = emptyOrders(); lastReport = null;
    $('end-screen').hidden = true;
    document.querySelector('[data-new-best]').hidden = true;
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
  $('next-button').addEventListener('click', nextWeek);
  $('coach-ok').addEventListener('click', () => { coachStep += 1; renderPanel(); });
  $('start-button').addEventListener('click', () => {
    $('intro').hidden = true;
    if (!started) { started = true; phase = 'decide'; renderPanel(); }
  });
  $('help-button').addEventListener('click', showIntro);
  $('supply-map').addEventListener('click', () => { if (map.playing) map.skip(); });
  $('replay-button').addEventListener('click', replay);
  window.addEventListener('arcade:langchange', () => {
    renderPanel();
    if (phase === 'summary') renderSummary();
    if (phase === 'end') renderEnd();
  });

  map.draw(state);
  renderPanel();
  showIntro();
})();

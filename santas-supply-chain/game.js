import { getNickname, saveBestScore } from '../shared/leaderboards.js?v=20261209-2';
import { t, setText } from '../shared/i18n.js?v=20261209-7';

(() => {
  const target = 4;
  const giftValue = 4;
  const suppliers = {
    home: { cost: 3, risk: 0 },
    friend: { cost: 2, risk: 1 },
    distant: { cost: 1, risk: 2 }
  };
  const allocations = { home: 0, friend: 0, distant: 4 };
  const cards = ['distant', 'distant', 'friend', 'clear', 'clear'];
  const grid = document.getElementById('supplier-grid');
  const assignedLabel = document.getElementById('assigned-count');
  const costLabel = document.getElementById('order-cost');
  const scoreLabel = document.getElementById('best-score');
  const dispatchButton = document.getElementById('dispatch-button');
  const reveal = document.getElementById('storm-reveal');
  const guidance = document.getElementById('dispatch-guidance');
  let dispatched = false;
  let outcome = null; // last dispatch result, kept so a language switch can re-render it
  const placeName = name => t(`supply.${name}.name`);

  function totalAssigned() { return Object.values(allocations).reduce((sum, n) => sum + n, 0); }
  function totalCost() { return Object.entries(allocations).reduce((sum, [name, n]) => sum + n * suppliers[name].cost, 0); }
  function paint() {
    const assigned = totalAssigned();
    const cost = totalCost();
    assignedLabel.textContent = `${assigned} / ${target}`;
    costLabel.textContent = `${cost} / 12`;
    scoreLabel.textContent = t('supply.pts', { n: target * giftValue - cost });
    document.querySelectorAll('.supplier-card').forEach((card) => {
      const name = card.dataset.supplier;
      card.querySelector('[data-count]').textContent = allocations[name];
      card.querySelector('[data-step="-1"]').disabled = allocations[name] === 0 || dispatched;
      card.querySelector('[data-step="1"]').disabled = assigned >= target || dispatched;
      const unitCost = suppliers[name].cost;
      card.querySelector('[data-cost]').textContent = unitCost === 1 ? t('supply.coin') : t('supply.coins', { n: unitCost });
      card.querySelector('[data-step-label="fewer"]').setAttribute('aria-label', t('supply.fewer', { place: placeName(name) }));
      card.querySelector('[data-step-label="more"]').setAttribute('aria-label', t('supply.more', { place: placeName(name) }));
    });
    dispatchButton.disabled = assigned !== target || dispatched;
    if (outcome) {
      guidance.textContent = t(outcome.score >= 10 ? 'supply.verdict.big' : outcome.score >= 4 ? 'supply.verdict.mid' : 'supply.verdict.low');
    } else if (assigned < target) {
      const missing = target - assigned;
      guidance.textContent = missing === 1 ? t('supply.assignOne') : t('supply.assignMore', { n: missing });
    } else {
      guidance.textContent = t('supply.allAssigned', { n: giftValue });
    }
    if (outcome) renderOutcome();
  }
  function renderOutcome() {
    const { disrupted, delayed, delivered, cost, score } = outcome;
    document.getElementById('storm-title').textContent = t(disrupted ? 'supply.storm' : 'supply.clear');
    let copy;
    if (!disrupted) copy = t('supply.copy.clear', { total: target });
    else if (delayed === 0) copy = t('supply.copy.missed', { place: placeName(disrupted), total: target });
    else if (delivered === 1) copy = t('supply.copy.delayedOne', { delayed, place: placeName(disrupted) });
    else copy = t('supply.copy.delayed', { delayed, place: placeName(disrupted), delivered });
    document.getElementById('storm-copy').textContent = copy;
    document.getElementById('score-result').textContent = t('supply.scoreLine', { delivered, total: target, cost, score: `${score >= 0 ? '+' : ''}${score}` });
  }
  async function resolve() {
    if (dispatched || totalAssigned() !== target) return;
    dispatched = true;
    const draw = cards[Math.floor(Math.random() * cards.length)];
    const disrupted = draw === 'clear' ? null : draw;
    const delayed = disrupted ? allocations[disrupted] : 0;
    const delivered = target - delayed;
    const cost = totalCost();
    const score = delivered * giftValue - cost;
    reveal.hidden = false;
    reveal.classList.toggle('has-storm', Boolean(disrupted));
    reveal.classList.toggle('clear-weather', !disrupted);
    document.getElementById('storm-icon').src = disrupted ? '../assets/supply-chain/storm.svg' : '../assets/supply-chain/clear.svg';
    outcome = { disrupted, delayed, delivered, cost, score };
    document.getElementById('replay-button').hidden = false;
    dispatchButton.hidden = true;
    paint(); // show the outcome right away, before the leaderboard save finishes
    const leaderboardStatus = document.getElementById('leaderboard-status');
    if (!getNickname()) {
      setText(leaderboardStatus, 'score.addName');
    } else {
      setText(leaderboardStatus, null); leaderboardStatus.textContent = '…';
      const saved = await saveBestScore('santas-supply-chain', score);
      setText(leaderboardStatus, saved === 'saved' || saved === 'unchanged' ? null : 'score.notSaved');
      document.querySelector('[data-new-best]').hidden = saved !== 'saved';
    }
    if (window.ArcadeAudio && disrupted && delayed > 0) window.ArcadeAudio.play('storm');
    else if (window.ArcadeAudio) window.ArcadeAudio.play('bell');
    paint();
  }
  grid.addEventListener('click', (event) => {
    const button = event.target.closest('[data-step]');
    if (!button || dispatched) return;
    const card = button.closest('.supplier-card');
    const name = card.dataset.supplier;
    const step = Number(button.dataset.step);
    if (step < 0 && allocations[name] > 0) allocations[name] -= 1;
    else if (step > 0 && totalAssigned() < target) allocations[name] += 1;
    paint();
  });
  dispatchButton.addEventListener('click', resolve);
  window.addEventListener('arcade:langchange', paint);
  document.getElementById('replay-button').addEventListener('click', () => window.location.reload());
  paint();
})();

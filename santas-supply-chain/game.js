import { getNickname, saveBestScore } from '../shared/leaderboards.js?v=20261208-2';

(() => {
  const target = 4;
  const giftValue = 4;
  const suppliers = {
    home: { cost: 3, risk: 0, label: 'North Pole Workshop' },
    friend: { cost: 2, risk: 1, label: 'Snowy Harbour Workshop' },
    distant: { cost: 1, risk: 2, label: 'Faraway Toy Port' }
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

  function totalAssigned() { return Object.values(allocations).reduce((sum, n) => sum + n, 0); }
  function totalCost() { return Object.entries(allocations).reduce((sum, [name, n]) => sum + n * suppliers[name].cost, 0); }
  function paint() {
    const assigned = totalAssigned();
    const cost = totalCost();
    assignedLabel.textContent = `${assigned} / ${target}`;
    costLabel.textContent = `${cost} / 12`;
    scoreLabel.textContent = `+${target * giftValue - cost} pts`;
    document.querySelectorAll('.supplier-card').forEach((card) => {
      const name = card.dataset.supplier;
      card.querySelector('[data-count]').textContent = allocations[name];
      card.querySelector('[data-step="-1"]').disabled = allocations[name] === 0 || dispatched;
      card.querySelector('[data-step="1"]').disabled = assigned >= target || dispatched;
    });
    dispatchButton.disabled = assigned !== target || dispatched;
    if (assigned < target) {
      guidance.textContent = `Assign ${target - assigned} more parcel${target - assigned === 1 ? '' : 's'} before dispatch.`;
    } else {
      guidance.textContent = `All four parcels are assigned. Each delivered present earns ${giftValue} points; sourcing costs are deducted whether the parcel arrives or not.`;
    }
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
    document.getElementById('storm-title').textContent = disrupted ? 'A snowstorm hits!' : 'Clear skies!';
    let copy;
    if (!disrupted) {
      copy = `All routes stayed open. Santa delivers all ${target} presents. The sourcing bill was ${cost} coins.`;
    } else if (delayed === 0) {
      copy = `The storm hit the ${suppliers[disrupted].label} route, but you had no orders there. All ${target} presents arrive; the storm missed Santa’s supply chain.`;
    } else {
      copy = `The storm delayed ${delayed} parcel${delayed === 1 ? '' : 's'} from ${suppliers[disrupted].label}. ${delivered} present${delivered === 1 ? '' : 's'} made it to Kiel. The sourcing cost is already paid.`;
    }
    document.getElementById('storm-copy').textContent = copy;
    document.getElementById('score-result').textContent = `DELIVERED ${delivered}/${target}  ·  COST ${cost}  ·  FINAL SCORE ${score >= 0 ? '+' : ''}${score}`;
    guidance.textContent = score >= 10 ? 'Bold sourcing, big Christmas payoff!' : score >= 4 ? 'A sensible hedge. Santa’s party is mostly saved.' : 'The storm was rough on Santa’s margins this year.';
    document.getElementById('replay-button').hidden = false;
    dispatchButton.hidden = true;
    const leaderboardStatus = document.getElementById('leaderboard-status');
    if (!getNickname()) {
      leaderboardStatus.textContent = 'Add a public nickname on the home page to save a best score.';
    } else {
      leaderboardStatus.textContent = 'Saving your best score…';
      const saved = await saveBestScore('santas-supply-chain', score);
      leaderboardStatus.textContent = saved === 'saved'
        ? 'Personal best saved to the shared board.'
        : saved === 'unchanged'
          ? 'Your previous personal best still stands.'
          : 'Could not reach the shared board. You can still play again.';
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
  document.getElementById('replay-button').addEventListener('click', () => window.location.reload());
  paint();
})();

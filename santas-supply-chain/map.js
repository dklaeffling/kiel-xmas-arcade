// Santa's Supply Chain: the animated pixel map (Canvas 2D).
// draw(state) shows the "look & decide" view; play(report, before, after) animates one week.
import { t } from '../shared/i18n.js?v=20261209-8';
import { orderLimits } from './supply-sim.js?v=20261209-2';

const W = 640, H = 400;
const KIEL = { x: 128, y: 268 };
// Routes as polylines from the supplier to Kiel.
const ROUTES = {
  home: [[170, 78], [158, 150], [140, 214], [KIEL.x + 8, KIEL.y - 14]],
  friend: [[468, 196], [360, 206], [250, 236], [KIEL.x + 26, KIEL.y - 4]],
  distant: [[574, 352], [420, 356], [372, 346], [300, 318], [220, 292], [KIEL.x + 26, KIEL.y + 8]]
};
const CANAL = { x: 396, y: 352 };
const COLORS = { home: '#e75a58', friend: '#4b9678', distant: '#c9a24a' };

function img(src) { const i = new Image(); i.src = src; return i; }
const ART = {
  home: img('../assets/supply-chain/supplier-home.svg'),
  friend: img('../assets/supply-chain/supplier-friend.svg'),
  distant: img('../assets/supply-chain/supplier-distant.svg'),
  gift: img('../assets/gift-pixel.svg'),
  institute: img('../assets/kiel-christmas-hero.svg?v=20261209-3')
};
const ready = i => i.complete && i.naturalWidth > 0;

// Point at fraction `f` (0…1) along a polyline.
function along(points, f) {
  const segs = []; let total = 0;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    segs.push(len); total += len;
  }
  let d = Math.max(0, Math.min(1, f)) * total;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const k = segs[i] ? Math.min(1, d / segs[i]) : 0;
      return { x: points[i][0] + (points[i + 1][0] - points[i][0]) * k, y: points[i][1] + (points[i + 1][1] - points[i][1]) * k };
    }
    d -= segs[i];
  }
  return { x: points.at(-1)[0], y: points.at(-1)[1] };
}
const ease = x => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const lerp = (a, b, k) => a + (b - a) * k;
// Where a parcel sits on its route, from the weeks left until it arrives.
function spot(item, week) {
  if (item.supplier !== 'distant') return item.delayed ? 0.62 : 0.15;
  const left = item.arriveWeek - week;
  return left <= 0 ? 0.82 : left === 1 ? 0.55 : 0.28;
}

export function createMap(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;
  ctx.imageSmoothingEnabled = false;
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let view = null;      // { state } for the look view
  let anim = null;      // running week animation
  let shownStock = 0;
  const flakes = Array.from({ length: 55 }, (_, i) => ({ x: (i * 97) % W, y: (i * 53) % H, s: 0.4 + (i % 5) * 0.15 }));

  const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  function label(text, x, y, color = '#fff5df', bg = 'rgba(16,26,55,.88)') {
    ctx.font = 'bold 12px ui-monospace, Menlo, monospace';
    const w = Math.ceil(ctx.measureText(text).width) + 10;
    x = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, x)); // keep labels inside the map
    rect(x - w / 2, y - 10, w, 17, bg);
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.fillText(text, Math.round(x), Math.round(y + 3));
  }

  function drawBase(now) {
    rect(0, 0, W, H, '#1d3a63');
    // Waves.
    for (let i = 0; i < 26; i++) {
      const x = (i * 131 + now * 0.012 * (i % 3 + 1)) % (W + 40) - 20, y = 40 + (i * 61) % (H - 60);
      rect(x, y, 12, 3, '#24467a');
    }
    // Snowy north (North Pole) and the German coast with Kiel.
    ctx.fillStyle = '#dfeef2';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(330, 0); ctx.lineTo(310, 34); ctx.lineTo(250, 48); ctx.lineTo(230, 96); ctx.lineTo(196, 128);
    ctx.lineTo(120, 120); ctx.lineTo(60, 92); ctx.lineTo(0, 100); ctx.fill();
    ctx.fillStyle = '#2c5a4f';
    ctx.beginPath(); ctx.moveTo(0, 222); ctx.lineTo(92, 226); ctx.lineTo(118, 250); ctx.lineTo(170, 262); ctx.lineTo(210, 300); ctx.lineTo(262, 330);
    ctx.lineTo(300, 400); ctx.lineTo(0, 400); ctx.fill();
    rect(0, 222, 92, 4, '#e7f1f2');
    // Baltic partner coast and the faraway shore.
    ctx.fillStyle = '#2c5a4f';
    ctx.beginPath(); ctx.moveTo(440, 160); ctx.lineTo(520, 150); ctx.lineTo(560, 120); ctx.lineTo(640, 110); ctx.lineTo(640, 240); ctx.lineTo(560, 230); ctx.lineTo(500, 214); ctx.lineTo(446, 214); ctx.fill();
    ctx.fillStyle = '#3d5b45';
    ctx.beginPath(); ctx.moveTo(520, 330); ctx.lineTo(640, 318); ctx.lineTo(640, 400); ctx.lineTo(500, 400); ctx.fill();
    // Little pines.
    for (const [x, y] of [[40, 300], [70, 340], [200, 350], [600, 180], [560, 200], [610, 372]]) {
      rect(x - 1, y, 3, 5, '#75513c'); rect(x - 6, y - 6, 13, 6, '#245c55'); rect(x - 4, y - 11, 9, 5, '#245c55'); rect(x - 2, y - 15, 5, 4, '#245c55');
    }
  }

  function drawRoutes(limits, week) {
    ctx.setLineDash([8, 6]); ctx.lineWidth = 3;
    for (const name of Object.keys(ROUTES)) {
      const off = limits && !limits[name].available;
      ctx.strokeStyle = off ? 'rgba(231,90,88,.55)' : 'rgba(255,245,223,.75)';
      ctx.beginPath(); ROUTES[name].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    ctx.setLineDash([]);
    // Canal (red X when the chokepoint is blocked).
    rect(CANAL.x - 16, CANAL.y - 5, 32, 10, '#8a6a3a');
    if (week?.event === 'canal') {
      rect(CANAL.x - 9, CANAL.y - 9, 18, 18, '#e75a58');
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(CANAL.x - 5, CANAL.y - 5); ctx.lineTo(CANAL.x + 5, CANAL.y + 5); ctx.moveTo(CANAL.x + 5, CANAL.y - 5); ctx.lineTo(CANAL.x - 5, CANAL.y + 5); ctx.stroke();
    }
  }

  function drawPlaces(limits) {
    const sizes = { home: 42, friend: 40, distant: 40 };
    for (const name of Object.keys(ROUTES)) {
      const [x, y] = ROUTES[name][0]; const s = sizes[name];
      if (ready(ART[name])) ctx.drawImage(ART[name], x - s / 2, y - s / 2 - 6, s, s);
      else rect(x - 14, y - 18, 28, 24, COLORS[name]);
      label(t(`supply.${name}.name`).toUpperCase(), x, y + s / 2 + 4);
      if (limits && !limits[name].available) label(limits[name].late ? '🎄 ' + t('supply.late') : '✕ ' + t('supply.closed').toUpperCase(), x, y - s / 2 - 14, '#fff', '#a93c46');
    }
    // Kiel with the Institute.
    if (ready(ART.institute)) ctx.drawImage(ART.institute, 120, 140, 750, 295, KIEL.x - 104, KIEL.y - 34, 120, 47);
    else { rect(KIEL.x - 90, KIEL.y - 30, 90, 40, '#fff5df'); rect(KIEL.x - 80, KIEL.y - 40, 70, 10, '#a93c46'); }
    label('KIEL', KIEL.x - 44, KIEL.y + 26, '#ffc96d');
  }

  function drawKielStock(stock, pop) {
    // Stock pile of presents next to the Institute.
    const n = Math.min(stock, 12);
    for (let i = 0; i < n; i++) {
      const x = KIEL.x - 96 + (i % 6) * 13, y = KIEL.y + 38 + Math.floor(i / 6) * 13;
      if (ready(ART.gift)) ctx.drawImage(ART.gift, x, y, 12, 12); else rect(x, y, 11, 11, '#e75a58');
    }
    if (pop) label(pop.text, KIEL.x - 44, KIEL.y - 52 - pop.rise, pop.color);
  }

  function drawParcel(x, y, supplier, qty, hit) {
    if (supplier === 'home') { rect(x - 9, y + 6, 18, 2, '#a93c46'); rect(x - 10, y + 4, 2, 4, '#a93c46'); }
    else { rect(x - 11, y + 5, 22, 5, supplier === 'distant' ? '#c9e8f3' : '#9fd3c0'); rect(x - 8, y + 10, 16, 2, '#101a37'); }
    if (ready(ART.gift)) ctx.drawImage(ART.gift, x - 7, y - 8, 14, 14); else rect(x - 6, y - 6, 12, 12, '#ffc96d');
    if (qty > 1) label(`×${qty}`, x + 18, y - 8);
    if (hit) { rect(x - 13, y - 14, 6, 6, '#e75a58'); rect(x + 7, y - 14, 6, 6, '#e75a58'); }
  }

  function drawCloud(x, y, size, now) {
    const bob = Math.sin(now / 600) * 3;
    const s = size;
    rect(x - 24 * s, y - 8 * s + bob, 48 * s, 14 * s, '#cedde8');
    rect(x - 14 * s, y - 18 * s + bob, 26 * s, 10 * s, '#cedde8');
    rect(x - 30 * s, y + bob, 60 * s, 10 * s, '#b9cbd8');
    for (let i = 0; i < 5; i++) {
      const fx = x - 24 * s + i * 12 * s, fy = y + 14 * s + ((now / 12 + i * 17) % 22);
      rect(fx, fy + bob, 3, 6, '#8fd0ff');
    }
  }

  // Forecast zone: centred on the riskier route, larger when risk is high.
  function stormHome(week) {
    const route = week.risk.distant >= week.risk.friend ? 'distant' : 'friend';
    const p = along(ROUTES[route], 0.45);
    return { x: p.x, y: p.y - 34, r: 30 + 90 * (week.risk.friend + week.risk.distant) * 0.6 };
  }

  function drawRisk(week, limits) {
    if (!week) return;
    const pct = r => `${Math.round(r * 100)}%`;
    const pos = { home: along(ROUTES.home, 0.5), friend: along(ROUTES.friend, 0.42), distant: along(ROUTES.distant, 0.62) };
    label('0%', pos.home.x - 26, pos.home.y, '#8fe3b8');
    label(pct(week.risk.friend), pos.friend.x, pos.friend.y + 22, week.risk.friend >= 0.35 ? '#ff8f8c' : '#ffc96d');
    if (limits.distant.available) label(pct(week.risk.distant), pos.distant.x, pos.distant.y + 22, week.risk.distant >= 0.35 ? '#ff8f8c' : '#ffc96d');
  }

  function drawSnow(now) {
    for (const f of flakes) {
      const y = (f.y + now * 0.02 * f.s) % H, x = (f.x + Math.sin((now / 900) + f.y) * 6 + W) % W;
      rect(x, y, 2, 2, 'rgba(255,255,255,.7)');
    }
  }

  function renderLook(now) {
    const { state } = view;
    const week = state.scenario.weeks[state.week];
    const limits = week ? orderLimits(state) : null;
    drawBase(now); drawRoutes(limits, week);
    if (week) {
      const z = stormHome(week);
      ctx.fillStyle = 'rgba(201,232,243,.12)'; ctx.beginPath(); ctx.arc(z.x, z.y + 20, z.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(201,232,243,.5)'; ctx.setLineDash([4, 5]); ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
    }
    drawPlaces(limits);
    // Parcels already on their way.
    const groups = new Map();
    for (const item of state.pipeline) {
      const f = spot(item, state.week); const key = `${item.supplier}:${f}:${item.delayed}`;
      groups.set(key, { ...item, f, qty: (groups.get(key)?.qty || 0) + item.qty });
    }
    for (const g of groups.values()) { const p = along(ROUTES[g.supplier], g.f); drawParcel(p.x, p.y, g.supplier, g.qty, g.delayed); }
    drawKielStock(state.stock);
    if (week) { drawRisk(week, limits); const z = stormHome(week); drawCloud(z.x + Math.sin(now / 1500) * 18, z.y, 0.8 + 0.6 * (week.risk.friend + week.risk.distant), now); }
    drawSnow(now);
  }

  // Build the movers for one week's animation from the state before, the report and the state after.
  function buildAnimation(report, before, after) {
    const w = before.week; const movers = [];
    const stormed = name => report.storm === name;
    for (const item of before.pipeline) {
      const from = spot(item, w);
      if (item.arriveWeek === w) {
        const hit = !item.delayed && stormed(item.supplier) && item.supplier !== 'home';
        movers.push({ supplier: item.supplier, qty: item.qty, from, to: hit ? Math.min(from + 0.08, 0.9) : 1, hit, start: 1.0, end: 3.6 });
      } else {
        movers.push({ supplier: item.supplier, qty: item.qty, from, to: spot(item, w + 1), start: 0.6, end: 2.6 });
      }
    }
    for (const name of ['home', 'friend', 'distant']) {
      const qty = report.orders[name]; if (!qty) continue;
      if (name === 'distant') {
        const canal = report.event === 'canal';
        movers.push({ supplier: name, qty, from: 0, to: canal ? 0.15 : 0.28, start: 0.3, end: 2.4 });
      } else {
        const hit = stormed(name);
        movers.push({ supplier: name, qty, from: 0, to: hit ? 0.62 : 1, hit, start: 0.3, end: 3.6 });
      }
    }
    const week = before.scenario.weeks[w];
    const home = stormHome(week);
    let target = { x: home.x + 260, y: home.y - 80 }; // no storm: the cloud drifts away
    if (report.storm === 'friend' || report.storm === 'distant') { const p = along(ROUTES[report.storm], 0.66); target = { x: p.x, y: p.y - 30 }; }
    return { report, before, after, movers, cloud: { from: home, to: target, size: 0.8 + 0.6 * (week.risk.friend + week.risk.distant) }, t0: performance.now(), duration: 6500 };
  }

  function renderPlay(now) {
    const a = anim; const s = (now - a.t0) / 1000;
    const week = a.before.scenario.weeks[a.before.week];
    drawBase(now); drawRoutes(orderLimits(a.before), week); drawPlaces(null);
    for (const m of a.movers) {
      const k = ease((s - m.start) / (m.end - m.start));
      if (m.to === 1 && k >= 1) continue; // arrived in Kiel
      const p = along(ROUTES[m.supplier], lerp(m.from, m.to, k));
      drawParcel(p.x, p.y, m.supplier, m.qty, m.hit && k >= 0.95);
    }
    // Iceberg: arriving Faraway parcels melt.
    if (a.report.melted && s > 3.4 && s < 5) label(`💧 −${a.report.melted}`, along(ROUTES.distant, 0.9).x, along(ROUTES.distant, 0.9).y - 26, '#8fd0ff');
    // Kiel: count the presents served, then show the new stock.
    const served = a.report.served, demand = a.report.demand;
    const pop = s > 3.8 ? { text: `${served}/${demand} 🎁`, color: served >= demand ? '#8fe3b8' : '#ff8f8c', rise: Math.min(14, (s - 3.8) * 18) } : null;
    drawKielStock(s > 4.2 ? a.after.stock : a.before.stock, pop);
    const ck = ease((s - 1.2) / 2);
    drawCloud(lerp(a.cloud.from.x, a.cloud.to.x, ck), lerp(a.cloud.from.y, a.cloud.to.y, ck), a.cloud.size, now);
    drawSnow(now);
    if (now - a.t0 >= a.duration) finish();
  }

  function finish() {
    if (!anim) return;
    const done = anim.resolve; view = { state: anim.after }; anim = null; done();
  }

  function frame(now) {
    if (anim) renderPlay(now); else if (view) renderLook(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    draw(state) { view = { state }; shownStock = state.stock; },
    play(report, before, after) {
      if (reduced()) { view = { state: after }; return Promise.resolve(); }
      return new Promise(resolve => { anim = { ...buildAnimation(report, before, after), resolve }; });
    },
    skip() { finish(); },
    get playing() { return Boolean(anim); }
  };
}

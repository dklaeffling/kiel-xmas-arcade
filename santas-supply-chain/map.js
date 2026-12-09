// Santa's Supply Chain: the animated pixel map (Canvas 2D).
// draw(state) shows the "look & decide" view; play(report, before, after) animates one week:
// parcels travel, the storm (if any) rains and flashes on one route and knocks the parcels
// there into the sea, a banner says what happened, and arrivals reach Kiel.
import { t } from '../shared/i18n.js?v=20261209-8';
import { orderLimits } from './supply-sim.js?v=20261209-4';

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
// Where along a sea route its cloud sits, and where hit parcels end up in the water.
const CLOUD_AT = { friend: 0.42, distant: 0.6 };
const HIT_AT = { friend: 0.55, distant: 0.72 };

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
const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp01(x); return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; };
const lerp = (a, b, k) => a + (b - a) * k;
// Where a parcel sits on its route in the look view, from the weeks left until it arrives.
function spot(item, week) {
  if (item.delayed) return HIT_AT[item.supplier];
  if (item.supplier !== 'distant') return 0.15;
  const left = item.arriveWeek - week;
  return left <= 0 ? 0.84 : left === 1 ? 0.5 : 0.22;
}

export function createMap(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;
  ctx.imageSmoothingEnabled = false;
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let view = null;      // { state } for the look view
  let anim = null;      // running week animation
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
    ctx.fillStyle = '#2c5a4f';
    ctx.beginPath(); ctx.moveTo(440, 160); ctx.lineTo(520, 150); ctx.lineTo(560, 120); ctx.lineTo(640, 110); ctx.lineTo(640, 240); ctx.lineTo(560, 230); ctx.lineTo(500, 214); ctx.lineTo(446, 214); ctx.fill();
    ctx.fillStyle = '#3d5b45';
    ctx.beginPath(); ctx.moveTo(520, 330); ctx.lineTo(640, 318); ctx.lineTo(640, 400); ctx.lineTo(500, 400); ctx.fill();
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
    rect(CANAL.x - 16, CANAL.y - 5, 32, 10, '#8a6a3a');
    if (week?.event === 'canal') {
      rect(CANAL.x - 9, CANAL.y - 9, 18, 18, '#e75a58');
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(CANAL.x - 5, CANAL.y - 5); ctx.lineTo(CANAL.x + 5, CANAL.y + 5); ctx.moveTo(CANAL.x + 5, CANAL.y - 5); ctx.lineTo(CANAL.x - 5, CANAL.y + 5); ctx.stroke();
    }
    // The North Pole route never gets storms.
    const p = along(ROUTES.home, 0.5);
    label(`☀ ${t('supply.noStorms')}`, p.x - 34, p.y, '#8fe3b8');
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
    if (ready(ART.institute)) ctx.drawImage(ART.institute, 120, 140, 750, 295, KIEL.x - 104, KIEL.y - 34, 120, 47);
    else { rect(KIEL.x - 90, KIEL.y - 30, 90, 40, '#fff5df'); rect(KIEL.x - 80, KIEL.y - 40, 70, 10, '#a93c46'); }
    label('KIEL', KIEL.x - 44, KIEL.y + 26, '#ffc96d');
  }

  function drawKielStock(stock, pop) {
    const n = Math.min(stock, 12);
    for (let i = 0; i < n; i++) {
      const x = KIEL.x - 96 + (i % 6) * 13, y = KIEL.y + 38 + Math.floor(i / 6) * 13;
      if (ready(ART.gift)) ctx.drawImage(ART.gift, x, y, 12, 12); else rect(x, y, 11, 11, '#e75a58');
    }
    if (pop) label(pop.text, KIEL.x - 44, KIEL.y - 52 - pop.rise, pop.color);
  }

  // A parcel on a sled (North Pole) or boat; `sea` = knocked into the water (bobbing, "late").
  function drawParcel(x, y, supplier, qty, opts = {}) {
    const { sea = false, now = 0, alpha = 1, missed = false } = opts;
    ctx.globalAlpha = alpha;
    if (sea) {
      y += Math.sin(now / 300 + x) * 2;
      if (ready(ART.gift)) ctx.drawImage(ART.gift, x - 7, y - 4, 14, 14); else rect(x - 6, y - 4, 12, 12, '#ffc96d');
      rect(x - 12, y + 8, 24, 3, '#8fd0ff'); // waves around it
      if (qty > 1) label(`×${qty}`, x + 18, y - 6);
      label(missed ? '✗' : t('supply.lateTag'), x, y - 16, '#fff', '#a93c46');
      ctx.globalAlpha = 1;
      return;
    }
    if (supplier === 'home') { rect(x - 9, y + 6, 18, 2, '#a93c46'); rect(x - 10, y + 4, 2, 4, '#a93c46'); }
    else { rect(x - 11, y + 5, 22, 5, supplier === 'distant' ? '#c9e8f3' : '#9fd3c0'); rect(x - 8, y + 10, 16, 2, '#101a37'); }
    if (ready(ART.gift)) ctx.drawImage(ART.gift, x - 7, y - 8, 14, 14); else rect(x - 6, y - 6, 12, 12, '#ffc96d');
    if (qty > 1) label(`×${qty}`, x + 18, y - 8);
    ctx.globalAlpha = 1;
  }

  // Cloud sized and darkened by storm chance; `rain` 0…1 makes it rain harder, `dark` 0…1 for the storm.
  function drawCloud(x, y, risk, now, { rain = 0.4, alpha = 1, dark = 0 } = {}) {
    const s = 0.55 + risk * 1.3;
    const bob = Math.sin(now / 600 + x) * 2;
    const shade = Math.round(lerp(lerp(222, 130, risk), 70, dark));
    const c1 = `rgb(${shade},${shade + 10},${shade + 20})`, c2 = `rgb(${shade - 20},${shade - 8},${shade + 4})`;
    ctx.globalAlpha = alpha;
    rect(x - 24 * s, y - 8 * s + bob, 48 * s, 14 * s, c1);
    rect(x - 14 * s, y - 18 * s + bob, 26 * s, 10 * s, c1);
    rect(x - 30 * s, y + bob, 60 * s, 10 * s, c2);
    const drops = Math.round(3 + rain * 9);
    for (let i = 0; i < drops; i++) {
      const fx = x - 26 * s + (i * 52 * s) / drops, fy = y + 12 * s + ((now / (14 - rain * 8) + i * 17) % (18 + rain * 22));
      rect(fx, fy + bob, 2, 5 + rain * 4, '#8fd0ff');
    }
    ctx.globalAlpha = 1;
  }

  function drawLightning(x, y, now) {
    if (Math.floor(now / 70) % 2 !== 0) return; // flicker
    ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 4; ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x - 8, y + 18); ctx.lineTo(x + 4, y + 20); ctx.lineTo(x - 6, y + 42); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,230,.18)'; ctx.fillRect(0, 0, W, H);
  }

  function drawSun(x, y, k) {
    ctx.globalAlpha = k;
    rect(x - 12, y - 12, 24, 24, '#ffc96d');
    for (const [dx, dy] of [[0, -20], [0, 16], [-20, 0], [16, 0]]) rect(x + dx, y + dy, 4, 4, '#ffc96d');
    ctx.globalAlpha = 1;
  }

  function cloudSpot(route) { const p = along(ROUTES[route], CLOUD_AT[route]); return { x: p.x, y: p.y - 44 }; }

  // One cloud per sea route, sized by its storm chance, with the chance as a label.
  function drawForecastClouds(week, limits, now) {
    for (const route of ['friend', 'distant']) {
      if (limits && !limits[route].available) continue;
      const c = cloudSpot(route), risk = week.risk[route];
      drawCloud(c.x + Math.sin(now / 1500 + c.x) * 6, c.y, risk, now, { rain: risk });
      label(`⛈ ${Math.round(risk * 100)}%`, c.x, c.y + 30 + risk * 14, risk >= 0.35 ? '#ff8f8c' : '#ffc96d');
    }
  }

  function drawSnow(now) {
    for (const f of flakes) {
      const y = (f.y + now * 0.02 * f.s) % H, x = (f.x + Math.sin((now / 900) + f.y) * 6 + W) % W;
      rect(x, y, 2, 2, 'rgba(255,255,255,.7)');
    }
  }

  function banner(lines, color) {
    ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
    const w = Math.min(W - 20, Math.max(...lines.map(l => ctx.measureText(l).width)) + 28);
    const h = 14 + lines.length * 20;
    rect(W / 2 - w / 2, 46, w, h, 'rgba(16,26,55,.92)');
    rect(W / 2 - w / 2, 46, w, 3, color);
    ctx.textAlign = 'center';
    lines.forEach((l, i) => {
      ctx.fillStyle = i === 0 ? color : '#fff5df';
      ctx.font = `bold ${i === 0 ? 15 : 13}px ui-monospace, Menlo, monospace`;
      ctx.fillText(l, W / 2, 68 + i * 20);
    });
  }

  function groupedPipeline(state) {
    const groups = new Map();
    for (const item of state.pipeline) {
      const f = spot(item, state.week); const key = `${item.supplier}:${f}:${item.delayed}`;
      groups.set(key, { ...item, f, qty: (groups.get(key)?.qty || 0) + item.qty });
    }
    return [...groups.values()];
  }

  function renderLook(now) {
    const { state } = view;
    const week = state.scenario.weeks[state.week];
    const limits = week ? orderLimits(state) : null;
    drawBase(now); drawRoutes(limits, week); drawPlaces(limits);
    for (const g of groupedPipeline(state)) {
      const p = along(ROUTES[g.supplier], g.f);
      drawParcel(p.x, p.y, g.supplier, g.qty, { sea: g.delayed, now });
    }
    drawKielStock(state.stock);
    if (week) drawForecastClouds(week, limits, now);
    drawSnow(now);
  }

  // Build the movers for one week's animation from the state before, the report and the state after.
  function buildAnimation(report, before, after) {
    const w = before.week; const movers = [];
    const storm = report.storm === 'friend' || report.storm === 'distant' ? report.storm : null;
    const lastWeek = !after.scenario.weeks[w + 1];
    const canal = report.event === 'canal';
    for (const item of before.pipeline) {
      const from = spot(item, w);
      const held = canal && item.supplier === 'distant' && !item.delayed; // stuck behind the blocked canal
      if (held) { movers.push({ supplier: item.supplier, qty: item.qty, from, to: from, start: 0.4, end: 2.4 }); continue; }
      if (item.arriveWeek === w) {
        const hit = !item.delayed && storm === item.supplier;
        movers.push({ supplier: item.supplier, qty: item.qty, from, to: hit ? HIT_AT[item.supplier] : 1, hit, sea: item.delayed, start: 0.4, end: hit ? 2.4 : 4.6 });
      } else {
        movers.push({ supplier: item.supplier, qty: item.qty, from, to: spot(item, w + 1), start: 0.4, end: 2.4 });
      }
    }
    for (const name of ['home', 'friend', 'distant']) {
      const qty = report.orders[name]; if (!qty) continue;
      if (name === 'distant') {
        // A canal week adds a week at sea, so the ship only gets as far as a 3-weeks-out parcel.
        movers.push({ supplier: name, qty, from: 0, to: 0.22, start: 0.3, end: 2.4 });
      } else {
        const hit = storm === name;
        movers.push({ supplier: name, qty, from: 0, to: hit ? HIT_AT[name] : 1, hit, start: 0.3, end: hit ? 2.4 : 4.6 });
      }
    }
    // Banner lines: what the storm did.
    const delayed = report.delayed.friend + report.delayed.distant;
    let lines, color;
    if (!storm) { lines = [`☀ ${t('supply.banner.clear')}`]; color = '#8fe3b8'; }
    else {
      const route = t(`supply.${storm}.name`);
      const second = report.missed ? t('supply.banner.missed', { n: report.missed })
        : delayed === 1 ? t('supply.banner.delayedOne') : delayed > 1 ? t('supply.banner.delayed', { n: delayed }) : t('supply.banner.none');
      lines = [`⛈ ${t('supply.banner.storm', { route })}`, second]; color = '#ff8f8c';
    }
    if (report.melted) lines.push(`🧊 −${report.melted}`);
    return { report, before, after, movers, storm, lastWeek, lines, color, t0: performance.now(), duration: 6800 };
  }

  function renderPlay(now) {
    const a = anim; const s = (now - a.t0) / 1000;
    const week = a.before.scenario.weeks[a.before.week];
    const limits = orderLimits(a.before);
    drawBase(now); drawRoutes(limits, week); drawPlaces(null);
    // Parcels: travel; the hit ones drop into the sea (2.9–3.5 s) and bob there (or sink in Christmas week).
    for (const m of a.movers) {
      const k = ease((s - m.start) / (m.end - m.start));
      if (m.to === 1 && k >= 1) continue; // arrived in Kiel
      const p = along(ROUTES[m.supplier], lerp(m.from, m.to, k));
      if (m.hit && s >= 2.9) {
        const drop = ease((s - 2.9) / 0.6);
        if (drop < 1) drawParcel(p.x, p.y + drop * 16, m.supplier, m.qty, { alpha: 1 - drop * 0.3 });
        else drawParcel(p.x, p.y + 6, m.supplier, m.qty, { sea: true, now, missed: a.lastWeek, alpha: a.lastWeek ? Math.max(0.25, 1 - (s - 3.5)) : 1 });
        if (drop > 0.6 && s < 4.2) { ctx.strokeStyle = '#c9e8f3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y + 14, 6 + (s - 3.2) * 18, 0, Math.PI * 2); ctx.stroke(); }
        continue;
      }
      drawParcel(p.x, p.y, m.supplier, m.qty, { sea: m.sea && k < 0.05, now }); // fished-out parcels start in the water
    }
    // Clouds: the storm cloud moves over the hit spot, darkens, rains and flashes; the others drift off.
    for (const route of ['friend', 'distant']) {
      if (!limits[route].available && route !== a.storm) continue;
      const c = cloudSpot(route), risk = week.risk[route];
      if (route === a.storm) {
        const target = along(ROUTES[route], HIT_AT[route]);
        const k = ease((s - 2.0) / 0.8);
        const x = lerp(c.x, target.x, k), y = lerp(c.y, target.y - 46, k);
        drawCloud(x, y, Math.max(risk, 0.5), now, { rain: lerp(risk, 1, k), dark: k });
        if (s > 2.8 && s < 3.6) drawLightning(x, y + 14, now);
      } else {
        const k = ease((s - 2.0) / 1.4);
        drawCloud(c.x + k * 240, c.y - k * 60, risk, now, { rain: risk * (1 - k), alpha: 1 - k });
      }
    }
    if (!a.storm) drawSun(560, 70, ease((s - 2.6) / 0.8));
    if (s > 3.0) banner(a.lines, a.color);
    // Kiel: count the presents served, then show the new stock.
    const served = a.report.served, demand = a.report.demand;
    const pop = s > 4.8 ? { text: `${served}/${demand} 🎁`, color: served >= demand ? '#8fe3b8' : '#ff8f8c', rise: Math.min(14, (s - 4.8) * 18) } : null;
    drawKielStock(s > 5.0 ? a.after.stock : a.before.stock, pop);
    drawSnow(now);
    if (now - a.t0 >= a.duration) finish();
  }

  function finish() {
    if (!anim) return;
    const done = anim.resolve; view = { state: anim.after }; anim = null; done();
  }

  function frame(now) {
    requestAnimationFrame(frame); // schedule first, so one bad frame can't stop the game
    try { if (anim) renderPlay(now); else if (view) renderLook(now); }
    catch (err) { console.error(err); finish(); }
  }
  requestAnimationFrame(frame);

  return {
    draw(state) { view = { state }; },
    play(report, before, after) {
      if (reduced()) { view = { state: after }; return Promise.resolve(); }
      return new Promise(resolve => { anim = { ...buildAnimation(report, before, after), resolve }; });
    },
    skip() { finish(); },
    get playing() { return Boolean(anim); }
  };
}

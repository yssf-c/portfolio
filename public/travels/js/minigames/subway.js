// ═══════════════════════════════════════════════
// THE SUBWAY MAP (Chapter 5, New York) — forty
// minutes to tip-off. Plan a round trip from the
// Arena to the one souvenir cart the Collector
// missed and back, stop by stop. Each hop has a time,
// changing lines costs three minutes, the cart takes
// five. The blue local is slow; the red express skips
// four stops to Midtown. A weighted shortest path:
// js/game/subway.js judges the plan (Dijkstra).
// Pick the next stop with the buttons (or left / right
// and the A button); down goes back one stop.
// Pure: plan helpers + solve() for Node.
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { SUBWAY_TEXT, SUBWAY_NET } from '../../data/story/ch5.js';
import { neighbours, judgeTrip, rideTime, solveTrip } from '../game/subway.js';

export const meta = { id: 'subway', title: SUBWAY_TEXT.title, dpad: true, dpadDirs: ['left', 'right', 'down'] };
export const TEXT = SUBWAY_TEXT;
export const NET = SUBWAY_NET;

/** The trip's running time so far (with the cart's dwell once it is reached). */
export function planMinutes(net, path) {
  const g = path.indexOf(net.goal);
  if (g < 0) return rideTime(net, path)?.mins ?? 0;
  const a = rideTime(net, path.slice(0, g + 1)), b = rideTime(net, path.slice(g));
  return (a?.mins ?? 0) + (Number(net.dwell) || 0) + (b?.mins ?? 0);
}

/** A trip is ready to ride once it has reached the cart and come back to the start. */
export const planDone = (net, path) => path.length > 2 && path.includes(net.goal) && path[path.length - 1] === net.start;

export function solve(opts = {}) {
  const net = opts.net || NET;
  const best = solveTrip(net);
  const r = judgeTrip(net, best.path);
  return { won: r.ok, score: Math.max(0, net.budget - r.mins) * 10, path: best.path, mins: r.mins };
}

// ── drawing: 280×166, scaled ×2 by CSS-crisp canvas ──
const W = 280, H = 166;
const FONT = '6px "Press Start 2P", monospace';

function draw(g, net, path, cursor, view) {
  g.fillStyle = '#0e1220'; g.fillRect(0, 0, W, H);
  // the city grid, faint
  g.fillStyle = '#161c30';
  for (let x = 6; x < W; x += 12) g.fillRect(x, 0, 1, H);
  for (let y = 6; y < H; y += 12) g.fillRect(0, y, W, 1);
  const st = Object.fromEntries(net.stations.map((s) => [s.id, s]));
  // lines
  for (const line of net.lines) {
    g.strokeStyle = line.color; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath();
    const pts = line.via || line.stops.map((id) => [st[id].x, st[id].y]);
    pts.forEach(([x, y], i) => { if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.stroke();
  }
  // the planned route, in gold on top
  if (path.length > 1) {
    g.strokeStyle = '#f2c23e'; g.lineWidth = 1.5;
    g.setLineDash([3, 2]);
    g.beginPath();
    path.forEach((id, i) => { const s = st[id]; if (i) g.lineTo(s.x, s.y - 0.5); else g.moveTo(s.x, s.y - 0.5); });
    g.stroke();
    g.setLineDash([]);
  }
  // stations
  const here = path[path.length - 1];
  const options = neighbours(net, here);
  for (const s of net.stations) {
    const r = s.id === here ? 4 : 3;
    g.fillStyle = '#f4f4f4'; g.beginPath(); g.arc(s.x, s.y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = s.id === net.goal ? '#f2c23e' : s.id === net.start ? '#e04a3a' : '#0e1220';
    g.beginPath(); g.arc(s.x, s.y, r - 1.5, 0, Math.PI * 2); g.fill();
    if (options[cursor] === s.id && view.blink) { g.strokeStyle = '#9cf0fa'; g.lineWidth = 1; g.beginPath(); g.arc(s.x, s.y, 6, 0, Math.PI * 2); g.stroke(); }
    g.font = FONT; g.textBaseline = 'middle';
    const [lx, ly, align] = s.l || [7, 0, 'left'];
    g.textAlign = align;
    g.fillStyle = s.id === here ? '#f2c23e' : '#c8ccd4';
    g.strokeStyle = '#0e1220'; g.lineWidth = 3; g.strokeText(s.name, s.x + lx, s.y + ly);
    g.fillText(s.name, s.x + lx, s.y + ly);
  }
  // the cart and Youssef
  const cart = st[net.goal];
  g.fillStyle = '#f2c23e'; g.fillRect(cart.x - 3, cart.y - 13, 7, 4); g.fillStyle = '#5ab0e8'; g.fillRect(cart.x - 2, cart.y - 15, 5, 2);
  const me = st[here];
  g.fillStyle = '#3a2a1a'; g.fillRect(me.x - 1, me.y - 9, 3, 3); g.fillStyle = '#2a6ab8'; g.fillRect(me.x - 1, me.y - 6, 3, 3);
  // the clock
  const mins = planMinutes(net, path);
  g.textAlign = 'left'; g.textBaseline = 'top'; g.font = FONT;
  g.fillStyle = mins > net.budget ? '#ff5a3c' : '#5fe07a';
  g.fillText(view.clock(mins), 4, 4);
  g.fillStyle = '#c8aa76'; g.textAlign = 'right';
  g.fillText(view.budget(net.budget), W - 4, 4);
  // legend, one row along the bottom
  g.textAlign = 'left';
  let lx = 4;
  for (const line of net.lines) {
    g.fillStyle = line.color; g.fillRect(lx, H - 9, 7, 3);
    g.fillStyle = '#9aa0aa'; g.fillText(line.name, lx + 10, H - 11);
    lx += 10 + line.name.length * 6 + 10;
  }
}

/**
 * ctx.opts: { net? } — resolves { won, score } once a trip fits the clock
 * (a late / unfinished trip is a fail: hint after 2, skip after 3).
 */
export async function run(ctx) {
  const T = ctx.text || SUBWAY_TEXT;
  const net = ctx.opts?.net || NET;
  const canvas = el('canvas', { class: 'mg-canvas sw-canvas', width: W * 2, height: H * 2, role: 'img', 'aria-label': T.title });
  const stop = (e) => e.stopPropagation();
  const opts = el('div', { class: 'sw-opts', role: 'group', 'aria-label': T.next });
  const cost = el('span', { class: 'sw-cost', 'aria-live': 'polite' });
  const routeEl = el('p', { class: 'sw-route', 'aria-live': 'polite' });
  const undoBtn = el('button', { type: 'button', class: 'mg-btn', text: T.undo, onpointerdown: stop, onclick: (e) => { e.stopPropagation(); undo(); } });
  const clearBtn = el('button', { type: 'button', class: 'mg-btn', text: T.clear, onpointerdown: stop, onclick: (e) => { e.stopPropagation(); reset(); } });
  const sayLine = el('span', { class: 'mg-say-line', text: T.ready });
  const say = el('p', { class: 'mg-say is-text' }, el('span', { class: 'mg-say-who px', text: T.speaker }), sayLine);
  ctx.body.append(el('div', { class: 'mg-stack sw' }, canvas, el('div', { class: 'sw-row' }, el('span', { class: 'sw-label px', text: T.next }), opts), routeEl, el('div', { class: 'sw-row' }, cost, undoBtn, clearBtn), say));
  ctx.body.classList.add('is-ui');
  const g = canvas.getContext('2d');
  g.scale(2, 2);
  g.imageSmoothingEnabled = false;
  ctx.setStatus(T.instructions);

  const names = Object.fromEntries(net.stations.map((s) => [s.id, s.name]));
  let path = [net.start], cursor = 0, busy = false;
  const view = { blink: true, clock: T.clock, budget: T.budget };
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });

  function paint() {
    const here = path[path.length - 1];
    const ns = neighbours(net, here);
    cursor = Math.max(0, Math.min(ns.length - 1, cursor));
    opts.replaceChildren(...ns.map((id, k) => el('button', {
      type: 'button', class: `mg-btn sw-stop px${k === cursor ? ' is-cursor' : ''}`, text: names[id], onpointerdown: stop,
      onclick: (e) => { e.stopPropagation(); cursor = k; add(id); },
    })));
    cost.textContent = T.clock(planMinutes(net, path));
    routeEl.textContent = path.map((id) => names[id]).join(' › ');
    undoBtn.disabled = path.length < 2;
    draw(g, net, path, cursor, view);
  }

  function add(id) {
    if (busy) return;
    path.push(id);
    ctx.audio?.play?.('select');
    if (planDone(net, path)) { judge().catch(() => {}); return; }
    cursor = 0;
    paint();
  }
  function undo() { if (busy || path.length < 2) return; path.pop(); ctx.audio?.play?.('back'); paint(); }
  function reset() { if (busy) return; path = [net.start]; cursor = 0; paint(); }

  async function judge() {
    busy = true;
    paint();
    const r = judgeTrip(net, path);
    if (r.ok) {
      ctx.attempts.succeed();
      ctx.audio?.play?.('questDone');
      sayLine.textContent = T.win(r.mins);
      ctx.setStatus(T.win(r.mins));
      await ctx.sleep(1800);
      finish({ won: true, score: (net.budget - r.mins) * 10 });
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('bump');
    const why = r.reason === 'late' ? T.late(r.mins) : r.reason === 'cart' ? T.noCart : T.notHome;
    sayLine.textContent = why;
    ctx.setStatus(why);
    await ctx.sleep(2200);
    path = [net.start]; cursor = 0; busy = false;
    paint();
  }

  const offDir = ctx.onDir((d) => {
    if (busy) return;
    const n = neighbours(net, path[path.length - 1]).length;
    if (d === 'left') cursor = (cursor - 1 + n) % n;
    else if (d === 'right') cursor = (cursor + 1) % n;
    else if (d === 'down') { undo(); return; }
    ctx.audio?.play?.('cursor');
    paint();
  });
  const offPress = ctx.onPress(() => {
    if (busy) return;
    const ns = neighbours(net, path[path.length - 1]);
    if (ns[cursor]) add(ns[cursor]);
  });
  const offHint = ctx.onHint(() => { sayLine.textContent = T.hint; });
  let tick = 0;
  const offTick = ctx.onTick(() => {
    tick++;
    const b = ctx.reducedMotion ? true : Math.floor(tick / 20) % 2 === 0;
    if (b !== view.blink) { view.blink = b; draw(g, net, path, cursor, view); }
  });
  paint();

  try { return await done; }
  finally { offDir(); offPress(); offHint(); offTick(); ctx.signal.removeEventListener('abort', onAbort); }
}

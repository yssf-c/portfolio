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

import { createSay, uiColors, roundRect, canvasFont } from './frame.js';
import { whenFonts } from './boardkit-b.js';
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

// ── drawing: 280×166, logical units ──
const W = 280, H = 166;
function draw(surf, net, path, cursor) {
  const g = surf.begin(), c = uiColors();
  g.fillStyle = c.surfaceSunk; g.fillRect(0, 0, W, H);
  const stations = Object.fromEntries(net.stations.map((s) => [s.id, s]));
  const here = path.at(-1), next = neighbours(net, here)[cursor];
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const line of net.lines) {
    const points = line.via || line.stops.map((id) => [stations[id].x, stations[id].y]);
    const route = new Path2D();
    for (const [x, y] of points) route.lineTo(x, y);
    g.strokeStyle = line.color; g.lineWidth = 5; g.stroke(route);
  }
  // A planned ride follows the actual bends of the crosstown.
  g.strokeStyle = c.ink; g.lineWidth = 1.6; g.setLineDash([3, 3]);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const route = net.lines.find((line) => line.stops.includes(a) && line.stops.includes(b));
    if (!route) continue;
    const points = route.via || [a, b].map((id) => [stations[id].x, stations[id].y]);
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.stroke();
  }
  g.setLineDash([]);
  const size = Math.max(7, surf.px(12));
  g.font = canvasFont(850, size); g.textBaseline = 'middle';
  for (const s of net.stations) {
    g.beginPath(); g.arc(s.x, s.y, s.id === here ? 6 : 4, 0, 2 * Math.PI);
    g.fillStyle = s.id === here ? c.brass : s.id === net.goal ? c.mint : c.paper; g.fill();
    g.strokeStyle = c.ink; g.lineWidth = 1.6; g.stroke();
    if (s.id === next) {
      g.beginPath(); g.arc(s.x, s.y, 8, 0, 2 * Math.PI);
      g.strokeStyle = c.action; g.lineWidth = 2; g.stroke();
    }
    const [dx, dy, align] = s.l || [8, 0, 'left'];
    const label = s.name.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase());
    const width = g.measureText(label).width;
    const x = Math.max(4, Math.min(W - width - 4, s.x + dx - (align === 'center' ? width / 2 : align === 'right' ? width : 0)));
    const y = s.id === net.goal ? 11 : s.id === 'uptown' ? 33 : s.id === 'flatiron' && size > 10 ? 113 : s.y + dy;
    g.fillStyle = c.surfaceSunk; g.fillRect(x - 1, y - size / 2, width + 2, size);
    g.fillStyle = c.onSurface; g.textAlign = 'left'; g.fillText(label, x, y);
  }
  let x = 6;
  g.font = canvasFont(700, size);
  for (const line of net.lines) {
    const label = line.name.split(' ').slice(1).join(' ').toLowerCase();
    g.fillStyle = line.color; roundRect(g, x, 154, 12, 4, 2); g.fill();
    g.fillStyle = c.onSurface; g.fillText(label, x + 16, 156);
    x += 29 + g.measureText(label).width;
  }
}

export async function run(ctx) {
  const T = ctx.text || SUBWAY_TEXT;
  const net = ctx.opts?.net || NET;
  const surf = ctx.surface({ w: W, h: H, className: 'sw-canvas', label: T.title });
  const stop = (e) => e.stopPropagation();
  const opts = el('div', { class: 'sw-opts', role: 'group', 'aria-label': T.next });
  const cost = el('span', { class: 'sw-cost', 'aria-live': 'polite' });
  const routeEl = el('p', { class: 'sw-route', 'aria-live': 'polite' });
  const undoBtn = el('button', { type: 'button', class: 'mg-btn', text: T.undo, onpointerdown: stop, onclick: (e) => { e.stopPropagation(); undo(); } });
  const clearBtn = el('button', { type: 'button', class: 'mg-btn', text: T.clear, onpointerdown: stop, onclick: (e) => { e.stopPropagation(); reset(); } });
  const say = createSay({ who: T.speaker, text: T.ready });
  say.text(true);
  ctx.body.append(el('div', { class: 'mg-stack sw' }, surf.stage, el('div', { class: 'sw-row' }, el('span', { class: 'sw-label', text: T.next }), opts), routeEl, el('div', { class: 'sw-row' }, cost, undoBtn, clearBtn), say.el));
  ctx.body.classList.add('is-ui');
  ctx.setStatus('');

  const names = Object.fromEntries(net.stations.map((s) => [s.id, s.name]));
  let path = [net.start], cursor = 0, busy = false;
  surf.draw = () => draw(surf, net, path, cursor);
  whenFonts(surf.draw);
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });

  function paint() {
    const here = path[path.length - 1];
    const ns = neighbours(net, here);
    cursor = Math.max(0, Math.min(ns.length - 1, cursor));
    opts.replaceChildren(...ns.map((id, k) => el('button', {
      type: 'button', class: `mg-btn sw-stop mg-key${k === cursor ? ' is-cursor' : ''}`, text: names[id], onpointerdown: stop,
      onclick: (e) => { e.stopPropagation(); cursor = k; add(id); },
    })));
    const mins = planMinutes(net, path);
    cost.textContent = T.clock(mins);
    cost.classList.toggle('is-late', mins > net.budget);
    routeEl.textContent = path.map((id) => names[id]).join(' › ');
    routeEl.scrollTop = routeEl.scrollHeight;
    undoBtn.disabled = path.length < 2;
    surf.draw();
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
      say.el.hidden = true;
      ctx.setStatus(T.win(r.mins), 'good');
      await ctx.sleep(1800);
      finish({ won: true, score: (net.budget - r.mins) * 10 });
      return;
    }
    ctx.attempts.fail();
    ctx.audio?.play?.('bump');
    const why = r.reason === 'late' ? T.late(r.mins) : r.reason === 'cart' ? T.noCart : T.notHome;
    say.el.hidden = true;
    ctx.setStatus(why, 'bad');
    await ctx.sleep(2200);
    say.el.hidden = false;
    ctx.setStatus('');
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
  paint();

  try { return await done; }
  finally { offDir(); offPress(); ctx.signal.removeEventListener('abort', onAbort); }
}

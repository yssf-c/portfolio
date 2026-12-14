// ═══════════════════════════════════════════════
// RED TAPE: MIN-CUT (Interlude "Delayed", Ottawa
// terminal) — Lab Mate teaches min-cut. The red tape
// is a small undirected flow network from the CROWD
// (source) to the GATE (sink), one unit per tape.
// Snip tapes; a round is won when the snipped set
// separates CROWD from GATE with the fewest snips.
// Using up the snip budget without separating, or
// separating with extra snips, is a fail (re-taped).
// Pure: maxFlow, minCutSize, separates, isMinCut,
// nearestEdge, ROUNDS, solve().
// ═══════════════════════════════════════════════

import { el } from '../ui/dom.js';
import { fmt, pickLine } from './frame.js';
import { REDTAPE_TEXT } from '../../data/story/minigames.js';

export const meta = { id: 'redtape', title: REDTAPE_TEXT.title };
export const TEXT = REDTAPE_TEXT;

/**
 * Graph: { nodes: [{ id, x, y }], edges: [[u, v], …] (indices into nodes, undirected,
 * capacity 1 each unless edges[i][2] is given), source, sink }. A cut is a list of edge indices.
 */
export const ROUNDS = Object.freeze([
  {
    // round 1: two clusters joined by one narrow tape
    nodes: [
      { id: 'S', x: 22, y: 60 }, { id: 'a', x: 62, y: 34 }, { id: 'b', x: 58, y: 88 },
      { id: 'c', x: 104, y: 62 }, { id: 'd', x: 112, y: 100 }, { id: 'T', x: 142, y: 60 },
    ],
    edges: [[0, 1], [0, 2], [1, 2], [1, 3], [3, 5], [3, 4], [4, 5]],
    source: 0, sink: 5,
  },
  {
    // round 2: crowd side and gate side each 3 wide, the middle only 2
    nodes: [
      { id: 'S', x: 14, y: 60 }, { id: 'a', x: 44, y: 24 }, { id: 'b', x: 44, y: 60 }, { id: 'c', x: 44, y: 96 },
      { id: 'd', x: 98, y: 34 }, { id: 'e', x: 98, y: 88 }, { id: 'f', x: 120, y: 60 }, { id: 'T', x: 148, y: 60 },
    ],
    edges: [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3], [1, 4], [3, 5], [4, 5], [4, 6], [5, 6], [4, 7], [6, 7], [5, 7]],
    source: 0, sink: 7,
  },
]);

const capOf = (e) => (e.length > 2 ? Number(e[2]) : 1);

/** Edmonds–Karp max flow on the undirected graph (each edge usable both ways). */
export function maxFlow(graph, removed = null) {
  const n = graph.nodes.length;
  const cap = Array.from({ length: n }, () => new Array(n).fill(0));
  graph.edges.forEach((e, i) => {
    if (removed && removed.has(i)) return;
    const [u, v] = e, c = capOf(e);
    cap[u][v] += c; cap[v][u] += c;
  });
  const { source: s, sink: t } = graph;
  let flow = 0;
  for (;;) {
    const prev = new Array(n).fill(-1);
    prev[s] = s;
    const q = [s];
    while (q.length && prev[t] < 0) {
      const u = q.shift();
      for (let v = 0; v < n; v++) if (prev[v] < 0 && cap[u][v] > 0) { prev[v] = u; q.push(v); }
    }
    if (prev[t] < 0) return flow;
    let f = Infinity;
    for (let v = t; v !== s; v = prev[v]) f = Math.min(f, cap[prev[v]][v]);
    for (let v = t; v !== s; v = prev[v]) { cap[prev[v]][v] -= f; cap[v][prev[v]] += f; }
    flow += f;
  }
}

/** Size of a minimum cut (= max flow, by max-flow / min-cut). */
export const minCutSize = (graph) => maxFlow(graph);

/** Does removing the cut edges leave no path from source to sink? */
export function separates(graph, cut) {
  const removed = new Set(cut);
  const n = graph.nodes.length;
  const seen = new Array(n).fill(false);
  const stack = [graph.source];
  seen[graph.source] = true;
  while (stack.length) {
    const u = stack.pop();
    if (u === graph.sink) return false;
    graph.edges.forEach((e, i) => {
      if (removed.has(i)) return;
      const v = e[0] === u ? e[1] : e[1] === u ? e[0] : -1;
      if (v >= 0 && !seen[v]) { seen[v] = true; stack.push(v); }
    });
  }
  return true;
}

const cutWeight = (graph, cut) => [...new Set(cut)].reduce((s, i) => s + capOf(graph.edges[i]), 0);

/** A separating cut whose total capacity equals the minimum. */
export function isMinCut(graph, cut) {
  return separates(graph, cut) && cutWeight(graph, cut) === minCutSize(graph);
}

/** Find one minimum cut: the edges leaving the source side of the residual graph. */
export function findMinCut(graph) {
  const size = minCutSize(graph);
  const m = graph.edges.length;
  // small graphs: try subsets of size `size` in order
  const pick = [];
  const rec = (start) => {
    if (pick.length === size) return separates(graph, pick) ? pick.slice() : null;
    for (let i = start; i < m; i++) {
      pick.push(i);
      const r = rec(i + 1);
      if (r) return r;
      pick.pop();
    }
    return null;
  };
  return rec(0) || [];
}

/** All minimum cuts (small graphs only). */
export function allMinCuts(graph) {
  const size = minCutSize(graph);
  const m = graph.edges.length, out = [], pick = [];
  const rec = (start) => {
    if (pick.length === size) { if (separates(graph, pick)) out.push(pick.slice()); return; }
    for (let i = start; i < m; i++) { pick.push(i); rec(i + 1); pick.pop(); }
  };
  rec(0);
  return out;
}

/** Judge the snipped set after a snip: 'win' | 'over' (separates, too many) | 'spent' (budget used, still connected) | 'open'. */
export function judgeCut(graph, cut, min = minCutSize(graph)) {
  const sep = separates(graph, cut);
  if (sep) return cut.length <= min ? 'win' : 'over';
  return cut.length >= min ? 'spent' : 'open';
}

/** Index of the edge nearest (x, y) within maxDist (graph units), or -1. */
export function nearestEdge(graph, x, y, maxDist = 8) {
  let best = -1, bestD = maxDist;
  graph.edges.forEach((e, i) => {
    const a = graph.nodes[e[0]], b = graph.nodes[e[1]];
    const dx = b.x - a.x, dy = b.y - a.y;
    const L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L));
    const d = Math.hypot(a.x + dx * t - x, a.y + dy * t - y);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

export function solve() {
  const cuts = ROUNDS.map((g) => findMinCut(g));
  return { won: ROUNDS.every((g, i) => isMinCut(g, cuts[i]) && judgeCut(g, cuts[i]) === 'win'), cuts, score: 100 };
}

// ── drawing (320×240 terminal floor; graph coords ×2) ──
const W = 320, H = 240, K = 2;
const FONT = '8px "Press Start 2P", monospace';
const PAL = { floor: '#2a2d36', tile: '#31353f', line: '#3a3f4b', post: '#c9ced6', postTop: '#8a919c', tape: '#d0342c', tape2: '#ff5a4a', cut: '#5a2420', cursor: '#f2c14e', crowd: '#6aacb8', gate: '#5a9a6a', text: '#e8e0d2' };

function draw(g, graph, v) {
  g.fillStyle = PAL.floor; g.fillRect(0, 0, W, H);
  g.fillStyle = PAL.tile;
  for (let y = 0; y < H; y += 20) for (let x = (y / 20) % 2 ? 0 : 20; x < W; x += 40) g.fillRect(x, y, 20, 20);
  g.lineCap = 'butt';
  graph.edges.forEach((e, i) => {
    const a = graph.nodes[e[0]], b = graph.nodes[e[1]];
    const snipped = v.cut.has(i);
    const ax = a.x * K, ay = a.y * K, bx = b.x * K, by = b.y * K;
    if (i === v.cursor && v.showCursor) {
      g.strokeStyle = PAL.cursor; g.lineWidth = 9;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    if (snipped) {
      // two dangling ends
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      g.strokeStyle = PAL.cut; g.lineWidth = 4;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(mx - (bx - ax) * 0.08, my - (by - ay) * 0.08 + 6); g.stroke();
      g.beginPath(); g.moveTo(bx, by); g.lineTo(mx + (bx - ax) * 0.08, my + (by - ay) * 0.08 + 6); g.stroke();
    } else {
      g.strokeStyle = v.hint && v.hintEdges.has(i) ? PAL.cursor : PAL.tape; g.lineWidth = 4;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
      g.strokeStyle = PAL.tape2; g.lineWidth = 1;
      g.beginPath(); g.moveTo(ax, ay - 1); g.lineTo(bx, by - 1); g.stroke();
    }
  });
  g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
  graph.nodes.forEach((n, i) => {
    const x = n.x * K, y = n.y * K;
    if (i === graph.source || i === graph.sink) {
      const isS = i === graph.source;
      g.fillStyle = isS ? PAL.crowd : PAL.gate;
      g.fillRect(x - 14, y - 14, 28, 28);
      g.fillStyle = '#10131a'; g.fillRect(x - 11, y - 11, 22, 22);
      g.fillStyle = isS ? PAL.crowd : PAL.gate;
      if (isS) { for (let k = 0; k < 4; k++) { g.fillRect(x - 9 + k * 5, y - 4 + (k % 2) * 3, 3, 3); g.fillRect(x - 9 + k * 5, y + (k % 2) * 3, 3, 6); } }
      else { g.fillRect(x - 7, y - 8, 14, 3); g.fillRect(x - 7, y - 8, 3, 16); g.fillRect(x + 4, y - 8, 3, 16); }
      g.fillStyle = PAL.text;
      g.fillText(isS ? v.crowd : v.gate, Math.max(24, Math.min(W - 24, x)), y + 24);
    } else {
      g.fillStyle = PAL.postTop; g.fillRect(x - 4, y - 4, 8, 8);
      g.fillStyle = PAL.post; g.fillRect(x - 3, y - 3, 6, 6);
    }
  });
  // snip budget (scissors pips) top-left
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(4, 4, 12 + v.min * 14, 16);
  for (let i = 0; i < v.min; i++) { g.fillStyle = i < v.cut.size ? '#555' : PAL.cursor; g.fillRect(10 + i * 14, 8, 8, 8); }
  if (v.flash) { g.fillStyle = 'rgba(208,52,44,0.25)'; g.fillRect(0, 0, W, H); }
  if (v.won) { g.fillStyle = 'rgba(90,154,106,0.25)'; g.fillRect(0, 0, W, H); }
}

/**
 * ctx.opts: { rounds = ROUNDS }
 * Resolves { won: true, score } after both rounds are cut cleanly.
 */
export async function run(ctx) {
  const T = ctx.text || REDTAPE_TEXT;
  let said = 0; // feedback pools (data) are taken in turn
  const opts = ctx.opts || {};
  const rounds = Array.isArray(opts.rounds) && opts.rounds.length ? opts.rounds : ROUNDS;
  const reduced = !!ctx.reducedMotion;

  const canvas = el('canvas', { class: 'mg-canvas rt-canvas', width: W, height: H, role: 'img', 'aria-label': T.title });
  const sayLine = el('span', { class: 'mg-say-line', text: T.lines.intro });
  const say = el('p', { class: 'mg-say', 'aria-live': 'polite' }, el('span', { class: 'mg-say-who px', text: T.speaker }), sayLine);
  const roundLabel = el('span', { class: 'px rt-round' });
  const resetBtn = el('button', {
    type: 'button', class: 'mg-btn rt-reset', text: T.reset,
    onpointerdown: (e) => e.stopPropagation(),
    onclick: (e) => { e.stopPropagation(); resetRound(true); },
  });
  ctx.body.append(el('div', { class: 'mg-stack' }, canvas, el('div', { class: 'rt-bar' }, roundLabel, resetBtn), say));
  ctx.body.classList.add('is-ui');
  const g = canvas.getContext('2d');

  let r = 0, graph = rounds[0], min = minCutSize(graph), busy = false, fails = 0, dirty = true;
  const view = { cut: new Set(), cursor: 0, showCursor: false, min, crowd: T.crowd, gate: T.gate, hint: false, hintEdges: new Set(findMinCut(graph)), flash: false, won: false };
  let finish;
  const done = new Promise((res) => { finish = res; });
  const onAbort = () => finish({ won: false, score: 0 });
  ctx.signal.addEventListener('abort', onAbort, { once: true });

  function paintRound() {
    roundLabel.textContent = `${fmt(T.round, { n: r + 1 })}  ${fmt(T.snips, { n: view.cut.size, min })}`;
    dirty = true;
  }
  function resetRound(byPlayer) {
    if (busy) return;
    view.cut.clear(); view.flash = false;
    if (byPlayer) { ctx.audio?.play?.('back'); ctx.setStatus(T.resetDone); }
    paintRound();
  }
  function startRound(i) {
    r = i; graph = rounds[i]; min = minCutSize(graph);
    view.cut.clear(); view.cursor = 0; view.min = min; view.won = false; view.flash = false;
    view.hintEdges = new Set(findMinCut(graph));
    paintRound();
  }

  async function snip(i) {
    if (busy || i < 0 || i >= graph.edges.length) return;
    if (view.cut.has(i)) { view.cut.delete(i); ctx.audio?.play?.('back'); ctx.setStatus(T.unsnip); paintRound(); return; }
    view.cut.add(i);
    ctx.audio?.play?.('select');
    ctx.setStatus(T.snip);
    paintRound();
    const verdict = judgeCut(graph, [...view.cut], min);
    if (verdict === 'open') return;
    busy = true;
    try {
      if (verdict === 'win') {
        view.won = true; dirty = true;
        ctx.audio?.play?.('confirm');
        ctx.setStatus(T.roundWin);
        await ctx.sleep(reduced ? 700 : 1100);
        if (r + 1 < rounds.length) {
          sayLine.textContent = T.lines.round2;
          startRound(r + 1);
        } else {
          ctx.attempts.succeed();
          ctx.setStatus(T.win);
          sayLine.textContent = T.win;
          await ctx.sleep(1500);
          finish({ won: true, score: Math.max(0, 100 - fails * 15) });
          return;
        }
      } else {
        fails++;
        ctx.attempts.fail();
        ctx.audio?.play?.('back');
        ctx.setStatus(pickLine(verdict === 'over' ? T.overCut : T.tooMany, said++));
        view.flash = true; dirty = true;
        await ctx.sleep(reduced ? 900 : 1300);
        view.cut.clear(); view.flash = false;
        paintRound();
      }
    } catch { return; }
    busy = false;
  }

  // keyboard: left/right walk the tapes, A snips, down re-tapes
  const offDir = ctx.onDir((d) => {
    if (busy) return;
    const m = graph.edges.length;
    if (d === 'left' || d === 'up') view.cursor = (view.cursor + m - 1) % m;
    else if (d === 'right') view.cursor = (view.cursor + 1) % m;
    else if (d === 'down') { resetRound(true); return; }
    view.showCursor = true; dirty = true;
    ctx.audio?.play?.('select');
  });
  let pointerSnip = false;
  const offPress = ctx.onPress(() => {
    if (pointerSnip) { pointerSnip = false; return; } // a tap on the canvas already handled it
    if (!view.showCursor) { view.showCursor = true; dirty = true; return; }
    snip(view.cursor).catch(() => {});
  });
  const onPointer = (e) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    // the canvas keeps 4:3 inside its box (object-fit: contain)
    const scale = Math.min(rect.width / W, rect.height / H);
    const ox = rect.left + (rect.width - W * scale) / 2, oy = rect.top + (rect.height - H * scale) / 2;
    const x = (e.clientX - ox) / scale / K, y = (e.clientY - oy) / scale / K;
    const i = nearestEdge(graph, x, y, e.pointerType === 'touch' ? 12 : 8);
    pointerSnip = true;
    if (i >= 0) { view.cursor = i; view.showCursor = false; snip(i).catch(() => {}); }
  };
  canvas.addEventListener('pointerdown', onPointer);
  const offHint = ctx.onHint(() => { view.hint = true; dirty = true; if (r > 0) sayLine.textContent = T.hint2; });

  const offTick = ctx.onTick(() => { if (dirty) { draw(g, graph, view); dirty = false; } });

  startRound(0);
  draw(g, graph, view);
  document.fonts?.load?.(FONT).then(() => { dirty = true; }, () => {});
  try {
    await ctx.sleep(reduced ? 1200 : 1800);
    sayLine.textContent = T.lines.teach;
  } catch { /* aborted */ }

  try {
    return await done;
  } finally {
    offDir(); offPress(); offHint(); offTick();
    canvas.removeEventListener('pointerdown', onPointer);
    ctx.signal.removeEventListener('abort', onAbort);
  }
}

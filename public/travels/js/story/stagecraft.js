// ═══════════════════════════════════════════════
// STAGECRAFT — small helpers for directed scenes (the Prologue, Chapter 1,
// Delayed and the EdgeWalk dare). No prose here: lines live in data/story.
//
//   directed(ui, fn)   a scene shot like a film: the bars come in (the HUD
//                      steps out with them), fn(cam) plays, then the camera
//                      comes home and the bars lift, always, even if a beat
//                      throws. cam.to(x, y, ms) glides to a tile (and
//                      remembers it moved), cam.home(ms) glides back only
//                      if it did, cam.bars(on) lifts the bars for a duel or
//                      a minigame and brings them back after.
//   route(from, via, avoid)   the steps an actor walks through waypoints:
//                      each leg x-first or y-first, whichever keeps off the
//                      `avoid` tiles (Youssef, a fire, a stall). null when
//                      neither does (the caller picks another way round).
//   toward(from, to)   'left' | 'right' | 'up' | 'down' from one tile to another
//   youAt(c)           Youssef's tile ({ x, y }) or null
//   PACE               per-step ms for walkActor: jog, run, waddle
// ═══════════════════════════════════════════════

export const PACE = { jog: 200, run: 165, waddle: 430, stroll: 380 };

export async function directed(ui, fn) {
  let moved = false;
  let bars = true;
  const cam = {
    to(x, y, ms = 900) { moved = true; return Promise.resolve(ui.pan?.(x, y, { ms })); },
    async home(ms = 700) {
      if (!moved) return;
      moved = false;
      await ui.panBack?.({ ms });
    },
    bars(on) { bars = !!on; ui.letterbox?.(bars); },
  };
  ui.letterbox?.(true);
  try {
    await fn(cam);
  } finally {
    if (moved) await ui.panBack?.({ ms: 450 });
    if (bars) ui.letterbox?.(false);
  }
}

const STEP = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

function leg(a, b, xFirst) {
  const dirs = [];
  const tiles = [];
  let x = a.x;
  let y = a.y;
  const go = (d) => { x += STEP[d][0]; y += STEP[d][1]; dirs.push(d); tiles.push({ x, y }); };
  const doX = () => { while (x !== b.x) go(b.x > x ? 'right' : 'left'); };
  const doY = () => { while (y !== b.y) go(b.y > y ? 'down' : 'up'); };
  if (xFirst) { doX(); doY(); } else { doY(); doX(); }
  return { dirs, tiles };
}

/** Steps from `from` through each waypoint in `via`, never onto an `avoid` tile; null if no clean way. */
export function route(from, via, avoid = []) {
  const bad = (t) => avoid.some((a) => a && a.x === t.x && a.y === t.y);
  const out = [];
  let at = { x: from.x, y: from.y };
  for (const to of via) {
    const r = [true, false].map((xf) => leg(at, to, xf)).find((l) => !l.tiles.some(bad));
    if (!r) return null;
    out.push(...r.dirs);
    at = { x: to.x, y: to.y };
  }
  return out;
}

export function toward(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy) && dx) return dx > 0 ? 'right' : 'left';
  return dy < 0 ? 'up' : 'down';
}

export function youAt(c) {
  const p = c.state?.data?.pos;
  return p && Number.isFinite(p.x) ? { x: p.x, y: p.y } : null;
}

// ═══════════════════════════════════════════════
// PHOTO JUDGING — what is in the frame. The camera
// (the A7III) frames a rectangle of tiles; a brief
// asks for a subject in it. Used by the Cannes
// red-carpet contest (a yacht, a palm at golden hour,
// someone who is not posing) and the Nice stakeout (the
// guards' handover on the yacht pier). Pure (no DOM).
//
// frame    { x0, y0, x1, y1 }       tiles, inclusive
// subject  { id, kind, x, y, w = 1, h = 1, posing? }
//          kinds used: 'yacht' | 'palm' | 'person' | 'guard'
// brief    { id, need: kind, golden?: true, candid?: true, together?: n }
//          golden   only counts in golden-hour light (light ≥ GOLDEN)
//          candid   the person must not be posing, and nobody posing may
//                   be in the frame with them
//          together at least n subjects of that kind, all within 1 tile of
//                   one another (two guards at the handover)
// light    0 (high noon) … 1 (sunset): the contest's sun
//
// API
//   GOLDEN                          the light where golden hour starts
//   viewfinder(x, y, dir, { w, h, gap })  the frame in front of someone standing
//                                   at (x, y) facing dir (w across, h deep)
//   aimFrame(cx, cy, { w, h })      a frame centred on a tile (a telephoto)
//   inFrame(frame, s)               'full' | 'part' | null
//   judgeShot(frame, subjects, brief, { light }) → { ok, reason, subject? }
//        reasons: 'ok' | 'empty' (nothing it asks for) | 'cut' (only part of
//        it) | 'posing' (the candid brief caught someone posing) | 'light'
//        (not golden yet) | 'apart' (not together)
//   judgeAny(frame, subjects, briefs, opts) → the first brief it satisfies
//   subjectsAt(spec, t)             a brief's subjects at time t: spec.subjects
//                                   (a list, or t → list) + spec.guards where
//                                   they stand (kind 'guard', js/game/stealth.js)
//        ({ brief, … }) or the most useful failure
// ═══════════════════════════════════════════════

import { guardAt } from './stealth.js';

export const GOLDEN = 0.6;

const DELTA = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export function viewfinder(x, y, dir, { w = 5, h = 4, gap = 1 } = {}) {
  const [dx, dy] = DELTA[dir] || DELTA.down;
  const half = Math.floor(w / 2);
  if (dx === 0) {
    const ya = y + dy * gap, yb = y + dy * (gap + h - 1);
    return { x0: x - half, x1: x - half + w - 1, y0: Math.min(ya, yb), y1: Math.max(ya, yb) };
  }
  const xa = x + dx * gap, xb = x + dx * (gap + h - 1);
  return { x0: Math.min(xa, xb), x1: Math.max(xa, xb), y0: y - half, y1: y - half + w - 1 };
}

export function aimFrame(cx, cy, { w = 3, h = 3 } = {}) {
  const hw = Math.floor(w / 2), hh = Math.floor(h / 2);
  return { x0: cx - hw, x1: cx - hw + w - 1, y0: cy - hh, y1: cy - hh + h - 1 };
}

export function inFrame(fr, s) {
  const w = s.w || 1, h = s.h || 1;
  let n = 0;
  for (let y = s.y; y < s.y + h; y++) for (let x = s.x; x < s.x + w; x++) {
    if (x >= fr.x0 && x <= fr.x1 && y >= fr.y0 && y <= fr.y1) n++;
  }
  if (!n) return null;
  return n === w * h ? 'full' : 'part';
}

export function judgeShot(fr, subjects, brief, { light = 0 } = {}) {
  const want = subjects.filter((s) => s.kind === brief.need);
  const full = want.filter((s) => inFrame(fr, s) === 'full');
  const part = want.filter((s) => inFrame(fr, s) === 'part');
  if (brief.together) {
    if (full.length < brief.together) return { ok: false, reason: full.length || part.length ? 'apart' : 'empty' };
    const close = full.some((a) => full.filter((b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1).length >= brief.together);
    return close ? { ok: true, reason: 'ok', subject: full[0] } : { ok: false, reason: 'apart' };
  }
  if (brief.candid) {
    const posers = subjects.filter((s) => s.posing && inFrame(fr, s));
    const natural = full.filter((s) => !s.posing);
    if (natural.length && !posers.length) return { ok: true, reason: 'ok', subject: natural[0] };
    if (posers.length) return { ok: false, reason: 'posing', subject: posers[0] };
    return { ok: false, reason: part.length ? 'cut' : 'empty' };
  }
  if (!full.length) return { ok: false, reason: part.length ? 'cut' : 'empty' };
  if (brief.golden && light < GOLDEN) return { ok: false, reason: 'light', subject: full[0] };
  return { ok: true, reason: 'ok', subject: full[0] };
}

// failures, most useful first: tell the player what was nearly right
const RANK = { light: 0, posing: 1, cut: 2, apart: 3, empty: 4 };

export function judgeAny(fr, subjects, briefs, opts = {}) {
  let best = null;
  for (const b of briefs) {
    const r = judgeShot(fr, subjects, b, opts);
    if (r.ok) return { ...r, brief: b };
    if (!best || RANK[r.reason] < RANK[best.reason]) best = { ...r, brief: b };
  }
  return best || { ok: false, reason: 'empty', brief: null };
}

export function subjectsAt(spec, t = 0) {
  const fixed = typeof spec.subjects === 'function' ? spec.subjects(t) : (spec.subjects || []);
  const guards = (spec.guards || []).map((g) => { const a = guardAt(g, t); return { id: g.id, kind: 'guard', x: a.x, y: a.y }; });
  return [...fixed, ...guards];
}

// The festival clock keeps its normal pace until the palm is the last shot.
export function contestLight(previous, natural, left, elapsedMs) {
  if (left.length !== 1 || !left[0].golden) return Math.min(1, natural);
  return Math.max(previous, Math.min(GOLDEN, previous + GOLDEN * elapsedMs / 2000));
}

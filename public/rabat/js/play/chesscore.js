// Enough chess to know a good move from a hopeful one. No castling, no en passant.
const at = (f, r) => (f < 0 || r < 0 || f > 7 || r > 7 ? -1 : r * 8 + f); const W = (p) => p && p < 'a';
const DIR = { n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] }; DIR.q = DIR.k = [...DIR.b, ...DIR.r];
/** Board: 64 chars or null, a1 = 0. */
export function parse(fen) { const [rows, turn] = fen.split(' '); const b = Array(64).fill(null); rows.split('/').forEach((row, i) => { let f = 0; for (const c of row) { if (c > '0' && c < '9') f += +c; else b[(7 - i) * 8 + f++] = c; } }); return { b, w: turn !== 'b' }; }
export const sq = (s) => (s.charCodeAt(1) - 49) * 8 + s.charCodeAt(0) - 97; export const nm = (i) => 'abcdefgh'[i & 7] + ((i >> 3) + 1); export const mv = (s) => ({ a: sq(s.slice(0, 2)), e: sq(s.slice(2, 4)) });
function pseudo(b, w, out = []) { for (let i = 0; i < 64; i++) { const p = b[i]; if (!p || W(p) !== w) continue; const f = i & 7, r = i >> 3, k = p.toLowerCase(); if (k === 'p') { const d = w ? 1 : -1; const o = at(f, r + d); if (o >= 0 && !b[o]) { out.push({ a: i, e: o }); const o2 = at(f, r + 2 * d); if (r === (w ? 1 : 6) && !b[o2]) out.push({ a: i, e: o2 }); } for (const s of [-1, 1]) { const q = at(f + s, r + d); if (q >= 0 && b[q] && W(b[q]) !== w) out.push({ a: i, e: q }); } continue; } for (const [x, y] of DIR[k]) { let F = f + x, R = r + y; for (;;) { const q = at(F, R); if (q < 0) break; if (b[q]) { if (W(b[q]) !== w) out.push({ a: i, e: q }); break; } out.push({ a: i, e: q }); if (k === 'n' || k === 'k') break; F += x; R += y; } } } return out; }
export function play(b, m) { const c = b.slice(); let p = c[m.a]; if (p === 'P' && m.e >> 3 === 7) p = 'Q'; if (p === 'p' && m.e >> 3 === 0) p = 'q'; c[m.e] = p; c[m.a] = null; return c; }
export function check(b, w) { const k = b.indexOf(w ? 'K' : 'k'); return pseudo(b, !w).some((m) => m.e === k); }
export function legal(b, w) { return pseudo(b, w).filter((m) => !check(play(b, m), w)); }
export const mate = (b, w) => check(b, w) && !legal(b, w).length;
/** Side w to move: can it force mate within n of its own moves? Only looks at checks when `sharp`. */
export function forced(b, w, n, sharp = true) { for (const m of legal(b, w)) { const c = play(b, m); const ch = check(c, !w); if (sharp && !ch) continue; if (holds(c, w, n, sharp)) return m; } return null; }
/** After w has just moved: is the mate still there with n-1 moves to go? */
export function holds(c, w, n, sharp = true) { const L = legal(c, !w); if (!L.length) return check(c, !w); if (n <= 1) return false; return L.every((r) => forced(play(c, r), w, n - 1, sharp)); }
/** The defence that lasts longest. */
export function defend(b, w, n) { let best = null, bl = -1; for (const r of legal(b, !w)) { let k = 1; while (k < n && !forced(play(b, r), w, k)) k++; const cap = b[r.e] ? 0.5 : 0; if (k + cap > bl) { bl = k + cap; best = r; } } return best; }

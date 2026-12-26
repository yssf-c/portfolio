// Seven bridges, once each. Königsberg could not be done; Amsterdam can, if you
// start in the right place. Every bridge goes up behind you.
import { BRIDGES, bank, c1, c2, HW } from '../levels/amsterdam.js';

/** The tourist map, in the corner, with the bridges you have already spent. */
export class RingMap {
  constructor(g) { this.g = g; const c = (this.c = document.createElement('canvas')); c.width = 480; c.height = 360; c.style.cssText = 'position:absolute;left:26px;bottom:26px;width:min(240px,34vw);border:2px solid #141416;background:#f4f1ea;border-radius:3px;pointer-events:none'; g.ui.root.appendChild(c); this.x = c.getContext('2d'); this.t = 0; this.nums = false; }
  p(x, z) { return [240 + x * 2.75, 176 - (z + 8) * 2.75]; }
  draw(bs) {
    const { x } = this; x.clearRect(0, 0, 480, 360); x.lineCap = 'butt'; x.strokeStyle = '#8fb8bd'; x.lineWidth = HW * 2 * 2.75; const line = (f, a, e) => { x.beginPath(); for (let q = a; q <= e; q += 4) x.lineTo(...this.p(q, f(q))); x.stroke(); }; line(c1, -92, 92); line(c2, -92, 92); x.beginPath(); x.moveTo(...this.p(0, c1(0))); x.lineTo(...this.p(0, c2(0))); x.stroke();
    for (const b of bs) { const [a, e] = [this.p(...b.at(-7)), this.p(...b.at(7))]; if (b.i === this.hint && !b.used) { x.lineCap = 'butt'; x.strokeStyle = '#f6c700'; x.lineWidth = 27; x.beginPath(); x.moveTo(...a); x.lineTo(...e); x.stroke(); } x.lineCap = 'butt'; if (b.used) { x.strokeStyle = '#c8382c'; x.lineWidth = 7; const m = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2]; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(m[0] - 9, m[1] - 9 * s); x.lineTo(m[0] + 9, m[1] + 9 * s); x.stroke(); } } else { x.strokeStyle = '#141416'; x.lineWidth = 17; x.beginPath(); x.moveTo(...a); x.lineTo(...e); x.stroke(); x.strokeStyle = '#ffffff'; x.lineWidth = 10; x.beginPath(); x.moveTo(...a); x.lineTo(...e); x.stroke(); } }
    if (this.nums) { x.fillStyle = '#141416'; x.font = '700 34px "DM Mono", monospace'; x.textAlign = 'center'; for (const [k, X, Z] of [['A', 6, 44], ['B', -58, 2], ['C', 64, 4], ['D', -4, -58]]) { const n = bs.filter((b) => !b.used && b.ends.includes(k)).length; const [q, w] = this.p(X, Z); x.fillText(String(n), q, w + 10); } }
    const P = this.g.player; const [px, py] = this.p(P.pos.x, P.pos.z); x.save(); x.translate(px, py); x.rotate(P.heading); x.fillStyle = '#f6c700'; x.strokeStyle = '#141416'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -15); x.lineTo(11, 11); x.lineTo(0, 5); x.lineTo(-11, 11); x.closePath(); x.stroke(); x.fill(); x.restore();
  }
  off() { this.c.remove(); }
}
/** Any trail over all the unused bridges from a bank, for people who never get lost. */
export function trail(from, left = BRIDGES.map((b, i) => [i, b[2]])) { if (!left.length) return []; for (const [i, e] of left) { if (!e.includes(from)) continue; const to = e[0] === from ? e[1] : e[0]; const r = trail(to, left.filter((q) => q[0] !== i)); if (r) return [i, ...r]; } return null; }

export async function bridges(s) {
  const g = s.g, me = s.me, bs = s.L.bridges; const map = new RingMap(g); let cur = 'A', tries = 0, n = 0, over = null, wait = 0, plan = null; const reset = () => { for (const b of bs) { if (b.used) b.raise(false); b.used = false; } n = 0; plan = null; g.ui.count('Bridges 0 / 7'); };
  const pend = []; const tick = s.st.tick((dt) => { map.t -= dt; if (map.t < 0) { map.t = 0.06; map.draw(bs); } for (let i = pend.length - 1; i >= 0; i--) { const b = pend[i]; if (Math.hypot(me.pos.x - b.x, me.pos.z - b.z) > 7.6) { b.raise(true); pend.splice(i, 1); } } }); reset(); g.ui.count('Bridges 0 / 7');
  const goalQ = { x: 0, y: 1, z: 0 }; const suggest = () => { map.hint = tries >= 2 ? trail(cur, bs.filter((b) => !b.used).map((b) => [b.i, b.ends]))?.[0] : undefined; };
  try {
    for (;;) {
      const r = await s.until((dt) => {
        const b0 = bank(me.pos.x, me.pos.z); if (!b0) { const b = bs.reduce((a, q) => (Math.hypot(q.x - me.pos.x, q.z - me.pos.z) < Math.hypot(a.x - me.pos.x, a.z - me.pos.z) ? q : a)); if (Math.hypot(b.x - me.pos.x, b.z - me.pos.z) < 7) over = b; } else if (over) { if (b0 !== cur && over.ends.includes(b0) && over.ends.includes(cur) && !over.used) { over.used = true; pend.push(over); n++; cur = b0; g.audio.sfx('good'); g.ui.count(`Bridges ${n} / 7`); g.ui.call(over.name + 'brug', '#f4f1ea'); if (n === 7) return 'won'; plan = null; suggest(); } over = null; }
        if (g.testing && b0) { plan ||= trail(cur, bs.filter((b) => !b.used).map((b) => [b.i, b.ends])) || []; const b = bs[plan[0]]; if (b) { const near = b.ends[0] === cur ? 1 : -1; const sd = b.ends === 'BC' ? (cur === 'B' ? -1 : 1) : near; const A = b.at(sd * 8.4), Z = b.at(-sd * 9); if (Math.hypot(me.pos.x - A[0], me.pos.z - A[1]) < 2.2) b.go = 1; const q = b.go ? Z : A; goalQ.x = q[0]; goalQ.z = q[1]; goalQ.y = 0; g._goal = goalQ; } }
        if (n && !bs.some((b) => !b.used && b.ends.includes(cur))) { wait += dt; if (wait > 1.4) return 'stuck'; } else wait = 0; return false; });
      wait = 0; if (r === 'won') { await s.wait(0.8); return tries; } tries++; g.audio.sfx('foghorn', { v: 0.4 }); await s.lines(['Stranded. Every bridge off this bank is up.\nThe keeper sighs, and lowers them all again.', 'Stranded, on a very pretty bank.\nresident: K\u00f6nigsberg had the same trouble. They wrote a whole branch of mathematics about it instead of buying a boat.'][(tries - 1) % 2]); reset(); cur = bank(me.pos.x, me.pos.z) || cur; map.nums = true; suggest(); if (tries === 1) s.bark('lab: (Text.) K\u00f6nigsberg had no solution. Amsterdam does. The map has the counts now. Look for the odd ones.').catch(() => {}); if (tries >= 2) { s.bark('lab: (Text.) Fine. Yellow is where I would go next. If nothing is yellow, you are already lost.').catch(() => {}); } if (tries >= 4) { const c = await s.choice('racer: TRING TRING! Lost? Follow my back wheel.', ['Try again', 'Follow her wheel']); if (c) { for (const b of bs) { b.used = true; b.raise(true); } await s.lines('You follow a stranger\u2019s back wheel over all seven bridges. She never once looks back.'); return -1; } }
    }
  } finally { g._goal = null; for (const b of bs) b.go = 0; map.off(); g.ui.count(null); const i = s.st.ticks.indexOf(tick); if (i >= 0) s.st.ticks.splice(i, 1); }
}

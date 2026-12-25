// Things that happen more than once: coming home, pinning magnets, dreaming.
import { MAGNETS } from './magnets.js';

/** Stand at the fridge and press each magnet on yourself. */
export async function pins(s, ids, { goal = 'Fridge first', line = null } = {}) {
  const g = s.g, me = s.me, F = s.L.fridge; await s.meetAt(F.pos, 'Fridge', goal, { r: 1.9, h: 0.2 }); g.control(false); g.noUse = true; const p = F.pos; await s.walk(me, [[p.x + 0.5, p.z + 0.92]], 1.4); me.heading = me.wantYaw = Math.PI + 0.45; g.cam.shot({ p: [p.x - 0.75, 1.55, p.z + 1.75], l: [p.x + 0.06, 1.4, p.z], f: 42 }, { p: [p.x - 0.62, 1.5, p.z + 1.6], l: [p.x + 0.06, 1.4, p.z], f: 40 }, 7, { cut: false }); await s.wait(0.9);
  let lt = 0; g._auto = (I, press, now) => { if (now - lt > 500) { lt = now; press('act'); } };
  for (const [i, id] of ids.entries()) { const m = MAGNETS.find((q) => q[0] === id); s.tip(['act', m[1]]); await s.until(() => g.input.hit('act') || g.input.hit('jump') || g.input.hit('snap') || s.skip); me.pose('point'); await F.pin(s, id); await s.wait(0.25); me.pose(null); if (i === 0 && line) { s.tip(null); const a = g._auto; g._auto = null; await s.lines(line); g._auto = a; g.control(false); } }
  g._auto = null; s.tip(null); await s.wait(0.5); g.noUse = false; g.cam.follow(0.9); g.control(true);
}
/** Everything a dream does to a place. */
export const DREAM = [{ sunInt: 3.1, haze: 0.0032, fogH: 0.012, fogFall: 0.16, clouds: 0.1, stars: 1, sky: { art: 1, horizon: '#f6c9a8', zenith: '#5a5aa8', cover: 0.22, cirrus: 1, cloudCol: '#fff0e4' } }, { vol: 1.2, exposure: 1.12, saturation: 0.86, warmth: 0.03 }];

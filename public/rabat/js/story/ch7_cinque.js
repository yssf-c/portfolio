// Chapter 7: Cinque Terre. Five villages, five old friends, one swim. They have
// each picked the worst possible place to stand on a narrow path.
import { VX, VR, vill, ty, tz, GAP, COVE, GOLD } from '../levels/cinque.js';
import { Build, THREE } from '../levels/kit.js';
import { veil } from './ch4_tangier.js';
import { tread } from './common.js';
import { damp, smooth } from '../core/math.js';

const seg = (l1, l2, W, fn) => { for (const [l, x] of [[l1, -W / 2 + l1 / 2], [l2, W / 2 - l2 / 2]]) if (l > 0.3) fn(l, x); };
const wave = (c, h) => (b, l1, l2, cg, gap, W) => seg(l1, l2, W, (l, x) => { b.prism([[-0.9, 0], [-0.7, h * 0.4], [-0.3, h * 0.8], [0.25, h], [0.75, h * 0.95], [0.9, h * 0.75], [0.55, h * 0.75], [0.28, h * 0.45], [0.6, 0.1], [0.8, 0]], l, { at: [x, 0, 0], ry: -Math.PI / 2, color: c, rough: 0.2, solid: false }); for (let i = 0; i < l * 2.8; i++) b.ball(0.15, { at: [x - l / 2 + (i + 0.5) / 2.8, h * 0.94 + (i % 2) * 0.1, 0.66], color: '#f2f8f6', seg: 8, solid: false }); });
const card = () => { const b = new Build(3); b.box(0.62, 0.8, 0.05, { at: [0, -0.4, 0], color: '#fbf6ea' }); b.box(0.36, 0.09, 0.07, { at: [0, 0.1, 0], color: '#c8483c' }); b.box(0.09, 0.4, 0.07, { at: [0.12, -0.24, 0], color: '#c8483c' }); return b.mesh(); };
const scoop = () => { const b = new Build(5); b.cyl(0.02, 0.2, 0.5, { at: [0, -0.4, 0], color: '#d8a058', pat: 'straw', seg: 14 }); b.ball(0.26, { at: [0, 0.18, 0], color: '#b8c878' }); return b.mesh(); };
/** The Captain does not pose: three pictures of somebody who is only ever in the air for a second. */
async function windy(s, gale, c) {
  const g = s.g, me = s.me; me.pose(null); await g.fadeTo(1, 0.25); me.place(c[0] - 5.2, c[1] + 0.1, c[2], Math.PI / 2); gale.at(c[0] + 2, c[1], c[2], -Math.PI / 2); gale.pose(null); gale.near = 0; g.cam.follow(0); g.cam.behind(Math.PI / 2); g.fadeTo(0, 0.3); g.control(true); g.noSafe = true; g.audio.play('duel', { level: 0.9, fade: 0.8 });
  let n = 0, y = 0, vy = 0, w = 2, wd = 1, k = 0, tries = 0; const head = new THREE.Vector3(); const wt = { x: 0, z: 0 }; const air = () => y > 0.3; s.goal('Three pictures of the Captain', null, 'In the air. She does not pose'); s.tip(['aim', 'Raise the camera'], ['snap', 'Shutter, while she is up']); const count = () => g.ui.count(`Pictures ${n} / 3`); count();
  const sub = s.st.subject('duel:k_gale', head, 'The Gale Captain, Corniglia', { far: 30, wide: 1.5, pad: 2 }); sub.fn = () => { if (air()) { n++; count(); g.audio.sfx('perfect'); g.ui.call(['', 'One', 'Two', 'Three'][n], '#f6c700'); g.fx.star?.(head, 8); g.slowmo(0.12, 0.4); } else { tries++; g.ui.call('Feet on the ground', '#a7a49b'); if (tries % 3 === 0) s.bark('gale: I was STANDING! Anybody can photograph STANDING!').catch(() => {}); } };
  const tick = s.st.tick((dt) => { w -= dt; if (w < 0) { w = 4 + Math.random() * 2; wd = -wd; g.audio.sfx('whoosh', { v: 0.5 }); } const f = smooth(0, 0.8, w) * smooth(5.5, 4, w) * (me.aiming ? 3 : 8); wt.x = damp(wt.x, wd * f * 0.4, 4, dt); wt.z = damp(wt.z, wd * f, 4, dt); me.wind.set(wt.x, 0, wt.z); const dx = me.pos.x - c[0], dz = me.pos.z - c[2], r = Math.hypot(dx, dz); if (r > 6.9) { me.pos.x -= (dx / r) * (r - 6.9); me.pos.z -= (dz / r) * (r - 6.9); } if (vy || y > 0) { vy -= 11.5 * dt; y = Math.max(0, y + vy * dt); if (y === 0) { vy = 0; g.audio.sfx('land', { v: 0.6 }); g.fx.puff(gale.pos.x, c[1] + 0.05, gale.pos.z, 'stone', 8, 1.2); g.cam.shake(0.1); } gale.pos.y = c[1] + y; } head.set(gale.pos.x, gale.pos.y + 1.2, gale.pos.z); });
  let lp = 0; g._auto = (I, press, now) => { if (!I.held.aim) I.press('aim'); g.cam.yaw = Math.atan2(head.x - me.pos.x, head.z - me.pos.z); g.cam.pitch = -Math.atan2(head.y - me.pos.y - 1.5, Math.hypot(head.x - me.pos.x, head.z - me.pos.z)); if (y > 0.7 && now - lp > 700) { lp = now; press('snap'); } };
  try { while (n < 3) { const a = Math.atan2(me.pos.x - c[0], me.pos.z - c[2]) + Math.PI + (k % 2 ? 0.75 : -0.75) + (Math.random() - 0.5) * 0.5; k++; gale.fixed = false; let there = false; gale.walk([[c[0] + Math.sin(a) * 3.6, c[2] + Math.cos(a) * 3.6]], 6.4).then(() => { there = true; }); let t = 0; await s.until((dt) => (t += dt) > 2.4 || there || n >= 3); if (n >= 3) break; gale.path = null; gale.speed = 0; gale.fixed = true; gale.face(me); gale.pose('crouch', {}, 16); g.audio.sfx('charge', { v: 0.6 }); await s.wait(0.55); g.audio.sfx('jump'); vy = 6.6; y = 0.01; gale.pose('cheer', {}, 24); if (me.aiming) g.slowmo(0.5, 0.45); await s.until(() => y === 0); gale.pose(null); await s.wait(0.35); } } finally { g._auto = null; g.input.release?.('aim'); const T = s.st.ticks, i = T.indexOf(tick); if (i >= 0) T.splice(i, 1); sub.off = true; me.wind.set(0, 0, 0); g.ui.count(null); s.tip(null); g.noSafe = false; gale.pos.y = c[1]; gale.fixed = false; gale.near = 40; s.goal(null); }
  gale.pose('cheer'); g.audio.play('italy', { fade: 2, level: 0.8 }); await s.wait(0.7); gale.pose(null); gale.face(me);
}
/** Across the cove behind somebody who knows the water: the current only bites outside the wake. */
function follow(s, who) {
  const g = s.g, me = s.me, W = { done: false }; const x0 = COVE[0]; const R = [[x0 + 5, tz(x0) + 1], [281, tz(281) + 13], [290, tz(290) + 17], [303, tz(303) + 18], [314, tz(314) + 13], [322, tz(322) + 7], [330, tz(330) + 3]]; let i = 0, st = 0, t = 0, told = 0, inn = 0, shot = 0, em = 0; const wy = (x, z) => { const w = g.world.water; return w.at ? w.at(x, z).y : w.y; }; who.near = 0;
  s.st.tick((dt) => {
    if (W.done) return; const d = Math.hypot(who.pos.x - me.pos.x, who.pos.z - me.pos.z);
    if (st === 0) { if (me.pos.x > x0 - 6 || me.swimming) { st = 1; t = 0; who.path = null; who.fixed = true; who.from = who.pos.clone(); if (who.pillar) who.pillar.off = true; who.pose('dash', {}, 20); g.audio.sfx('jump'); } return; }
    if (st === 1) { t += dt / 0.8; const [x, z] = R[0], k = Math.min(1, t); who.pos.set(who.from.x + (x - who.from.x) * k, who.from.y + (wy(x, z) - 0.66 - who.from.y) * k + Math.sin(k * Math.PI) * 1.1, who.from.z + (z - who.from.z) * k); who.heading = Math.atan2(x - who.from.x, z - who.from.z); if (k >= 1) { st = 2; i = 1; g.audio.sfx('splash'); g.fx.splash(who.pos.x, wy(x, z), who.pos.z, 1.2); who.pose('swim', {}, 10); } return; }
    if (st === 2) { const [x, z] = R[i]; const dx = x - who.pos.x, dz = z - who.pos.z, L = Math.hypot(dx, dz); const gone = me.pos.x > who.pos.x + 1.5; const v = gone ? 3.9 : d > 7 ? 0.25 : d > 4.5 ? 1.7 : 2.55; who.v = damp(who.v || 0, v, 3, dt); if (L < 0.5) { i++; if (i >= R.length) { st = 3; who.pose(null); who.fixed = false; who.walk([[336, tz(336) + 3]], 2.4); return; } } else { who.pos.x += (dx / L) * who.v * dt; who.pos.z += (dz / L) * who.v * dt; let h = Math.atan2(dx, dz) - who.heading; h = Math.atan2(Math.sin(h), Math.cos(h)); who.heading += h * Math.min(1, dt * 4); who.wantYaw = undefined; } const y = wy(who.pos.x, who.pos.z); who.pos.y = damp(who.pos.y, Math.max(y - 0.66, g.phys.terrain.at(who.pos.x, who.pos.z)), 8, dt); t += dt * who.v; if (t > 0.8) { t = 0; g.fx.ripple(who.pos.x, y, who.pos.z, 1.5); } }
    const z = smooth(282, 288, me.pos.x) * smooth(322, 314, me.pos.x); if (me.swimming && z > 0 && st === 2) { const wake = d < 4.6 && me.pos.x < who.pos.x + 0.8; inn = damp(inn, wake ? 1 : 0, 4, dt); me.pos.x -= z * 2.2 * (1 - inn * 0.92) * dt; em += dt * 26 * z; while (em > 1) { em--; const x = me.pos.x + (Math.random() - 0.4) * 14, q = me.pos.z + (Math.random() - 0.5) * 12; if (Math.hypot(x - who.pos.x, q - who.pos.z) < 3) continue; g.fx.emit({ x, y: wy(x, q) + 0.05, z: q, vx: -2.6, vz: 0.2, vy: 0, s: 0.05, s1: 0.13, life: 1.3, color: '#eefaf8', a: 0.55 }); } if (!told && !wake && d > 5) { told = 1; s.bark('gorge: Behind me. It is easier behind me.').catch(() => {}); } if (told < 2 && wake && inn > 0.9) { told = 2; g.audio.sfx('chime', { v: 0.4 }); g.ui.call('In the wake', '#f4f1ea'); } }
    if (!shot && st === 2 && me.swimming && who.pos.x > 300 && d < 7) { shot = 1; const m = who.pos.clone().lerp(me.pos, 0.5); g.audio.sfx('shutter'); g.photo('The Gorge Guardian, the cove', 'duel:k_gorge', { p: [who.pos.x + 4.4, wy(who.pos.x, who.pos.z) + 0.75, who.pos.z + 2.6], l: [m.x, wy(m.x, m.z) + 0.25, m.z], f: 38 }).then((p) => g.ui.photo(p.url, p.cap)); }
  }); return W;
}
const cinque = {
  id: 'c7_cinque', ch: 7, level: 'cinque', can: { magnet: true }, async run(s) {
    const g = s.g, me = s.me, st = s.st; const q = +new URLSearchParams(location.search).get('at') || 0; const P = [0, 1, 2, 3, 4].map(vill);
    const ran = st.npc('guide', [-10.4, ty(-10), tz(-10) - 1.5], { ry: -1.2, pose: 'hips' }); const K = ['judge', 'warden', 'gale', 'gorge', 'mirage'].map((n, i) => { const a = st.npc(n, [P[i][0] + 1, P[i][1], P[i][2]], { ry: -Math.PI / 2, pose: i % 2 ? 'folded' : 'hips' }); a.near = 40; return a; }); const [judge, warden, gale, gorge, mirage] = K; s.cast({ ranger: ran, judge, warden, gale, gorge, mirage });
    const as = (label, name, o) => [async function (_, h) { g.ui.call(label, '#ff8a5a'); await this[name].call(this, o, h); }, {}]; s.music('italy', { level: 0.8 });
    const fight = async (i, o) => { const f = K[i]; me.pose(null); const c = P[i]; await g.fadeTo(1, 0.25); me.place(c[0] - 5, c[1] + 0.1, c[2], Math.PI / 2); f.at(c[0] + 2.4, c[1], c[2], -Math.PI / 2); f.pose(null); g.cam.follow(0); g.cam.behind(Math.PI / 2); g.fadeTo(0, 0.3); await s.duel({ foe: f, center: [c[0], c[1], c[2]], r: 6.9, floor: c[1], pips: 2, hearts: 4, window: 1.1, end: false, music: 'duel', after: 'italy', lines: [], ...o }); g._auto = null; f.pose('cheer'); g.audio.play('italy', { fade: 2, level: 0.8 }); await s.wait(0.5); me.pose(null); f.pose(null); f.face(me); };
    // the way between villages: one straight walk the whole coast long
    const road = (a, b) => { const r = []; for (let x = a; x <= b; x += 5) { if (x > GAP[0] - 2 && x < GAP[1] + 2) continue; r.push([x, tz(x)]); } return r; }; const go = async (i, t, sub, extra) => { s.goal(t, K[i], sub); g._run = true; const from = i ? VX[i - 1] + 6 : -12; let R = road(from, VX[i] - 5); if (i === 1) R = R.flatMap((p, k) => (R[k + 1] && p[0] < GAP[0] && R[k + 1][0] > GAP[1] ? [p, [GAP[0] - 0.9, tz(GAP[0] - 1)], [GAP[1] + 2.4, tz(GAP[1] + 2.4), 1.6, 1]] : [p])); g._auto = tread(g, me, R, { tol: 1 }); await extra?.(); await s.reach(P[i], 6.4, 5); g._auto = null; s.goal(null); s.tip(null); };
    if (q < 1) {
      await s.cine(async () => { s.shot({ p: [150, 66, 128], l: [150, 8, -10], f: 50 }, { p: [40, 30, 74], l: [70, 9, -10], f: 44 }, 11, { cut: true, e: 'io' }); g.fadeTo(0, 1.4); s.title('Cinque Terre', 'La Spezia, trailhead'); await s.wait(5.4); await s.lines('Five villages on one footpath, and the footpath is mostly stairs.'); });
      await s.meet(ran, 'Talk', 'The trail ranger', 'Ask about the path'); await s.talk(ran, `ranger: Five villages, lemon trees all the way. Where the path runs out, you swim.
        me: That is a figure of speech?
        ranger: It is a landslide. 2012. Lovely water.
        ranger: Also there are five people standing on my path who say they know you. Please move them along.`);
      await go(0, 'Riomaggiore', 'One down the hill, wearing an apron'); await s.meet(judge, 'Talk', 'The first village', 'He is eating professionally'); await s.talk(judge, `judge: Pistachio gelato: 9.8.
        me: You flew to Italy to rank gelato?
        judge: Your friends flew in ahead of you. I scored their landings. The tall one: four.
        judge: Five of us, five villages. One question each. Mine is short: did you get slower, or better?`);
      await fight(0, { foe: judge, id: 'k_judge', name: 'Bar Judge', cap: 'The Bar Judge, Riomaggiore', color: '#b8c878', phases: [[as('Scorecards', 'lob', { n: 5, every: 0.46, ammo: card })], [as('Double scoop', 'lob', { n: 8, every: 0.3, spread: 1.4, ammo: scoop })]] }); await s.talk(judge, `judge{smile}: Both. 9.9. I hold back the tenth out of principle.
        judge: Take a lemon. Up the path. They\u2019re free if you don\u2019t ask.`);
    }
    const swept = () => { if (me.pos.x > GAP[0] - 2 && me.pos.x < GAP[1] + 2 && me.pos.y < ty(GAP[0]) - 3.2 && !swept.on) { swept.on = 1; g.control(false); g.fadeTo(1, 0.3).then(() => { me.place(GAP[0] - 5, ty(GAP[0] - 5) + 0.1, tz(GAP[0] - 5), Math.PI / 2); g.cam.behind(Math.PI / 2); g._auto?.reset?.(); g.fadeTo(0, 0.3); g.control(true); swept.on = 0; s.bark('The lemons go over on a hook. So can you.').catch(() => {}); }); } return false; }; let gone = false; s.until(() => (gone ? true : swept())).catch(() => {});
    if (q === 1) { me.place(VX[0] + 6, P[0][1] + 0.1, P[0][2], 1.57); g.cam.follow(0); g.cam.behind(1.57); g.fadeTo(0, 0.2); }
    if (q < 2) {
      await go(1, 'Manarola', 'The path has a gap in it. The lemon rail doesn\u2019t', async () => { let told = 0; s.until(() => { if (!told && me.pos.x > GAP[0] - 14) { told = 1; s.tip(['jump', 'Jump'], ['magnet', 'Hook the lemon rail']); } if (told === 1 && me.pos.x > GAP[1] + 2) { told = 2; s.tip(null); s.bark('Four seconds of public transport, fuelled by lemons.').catch(() => {}); } return told > 1; }).catch(() => {}); }); gone = true;
      await s.meet(warden, 'Talk', 'The second village', 'Barefoot. In a town made of stairs'); await s.talk(warden, `warden: You came by the rail. The lemons come by the rail.
        me: You told me once: knees, not arms.
        warden: And then the knee was fine and it was the heel. The sea has a sense of humour.
        warden: Show me you still read before you move.`);
      await fight(1, { foe: warden, id: 'k_warden', name: 'Tide Warden', cap: 'The Tide Warden, Manarola', color: '#2fa7a0', phases: [[as('Third wave', 'ring', { n: 3, gap: 0.82 })], [as('The big set', 'wall', { n: 2, gap: 2.8, speed: 8, h: 1.4, mesh: wave('#1f8f8c', 1.42), sfx: 'splash' })]] }); await s.talk(warden, `warden: There. You waited for it.
        me: I have had a lot of practice waiting.
        warden{smile}: It shows. It looks good on you.`);
    }
    if (q === 2) { me.place(VX[1] + 6, P[1][1] + 0.1, P[1][2], 1.57); g.cam.follow(0); g.cam.behind(1.57); g.fadeTo(0, 0.2); }
    if (q < 3) {
      let w = 2, wd = 1; const wt = { z: 0, x: 0 }; await go(2, 'Corniglia', 'The one that isn\u2019t by the sea. Of course it has stairs', async () => { let n = 0; s.until(() => { if (!n && me.pos.x > 130) { n = 1; s.bark('Three hundred and eighty-two steps. The heel counts them too, and says nothing.').catch(() => {}); } return n; }).catch(() => {}); });
      await s.meet(gale, 'Talk', 'The third village', 'You heard her from the second one'); await s.talk(gale, `gale: HA! He took the STAIRS! I took the bus!
        me: There is a bus?
        gale: There\u2019s always a bus! Now take my picture! In the AIR! I do NOT pose! Hold your hat!`);
      await windy(s, gale, P[2]); me.wind.set(0, 0, 0); await s.talk(gale, `gale{smile}: Steady as a harbour wall! Leg like that, I\u2019d give you a boat!
        me: How is Halifax?
        gale: LOUD! Downhill from here! Go on, let gravity work for once!`);
    }
    if (q === 3) { me.place(VX[2] + 6, P[2][1] + 0.1, P[2][2], 1.57); g.cam.follow(0); g.cam.behind(1.57); g.fadeTo(0, 0.2); }
    if (q < 4) {
      await go(3, 'Vernazza', 'Down to the harbour. Lean back a little'); await s.meet(gorge, 'Talk', 'The fourth village', 'Standing exactly where the path ends'); await s.talk(gorge, `gorge: Here the path stops. You remember I like a place where the path stops.
        me: No cable this time?
        gorge: I am the cable. There is a current off the rock. Swim where I swim.
        me: That\u2019s the whole question?
        gorge: You crossed alone last time. On a good leg. Anybody can do that. The water\u2019s warm.
        me: Is it?
        gorge: No.`); gorge.walk(road(VX[3] + 6, COVE[0] - 3), 6.2).then(() => gorge.walk([[COVE[0] - 0.4, tz(COVE[0]) + 0.4]], 4)).then(() => { gorge.face(me); });
    }
    if (q === 4) { gorge.at(COVE[0] - 0.4, ty(COVE[0]), tz(COVE[0]) + 0.4, -1.57); me.place(VX[3] + 6, P[3][1] + 0.1, P[3][2], 1.57); g.cam.follow(0); g.cam.behind(1.57); g.fadeTo(0, 0.2); }
    if (q < 5) {
      const end = [COVE[0] + 2, 0.4, tz(COVE[0]) + 0.4]; s.goal('Where the path runs out', end, 'You swim'); g._auto = tread(g, me, [...road(VX[3] + 6, COVE[0] - 4), [COVE[0] - 0.4, tz(COVE[0]) + 0.4], [COVE[0] + 5, tz(COVE[0]) + 1, 0.6], [281, tz(281) + 13], [290, tz(290) + 17], [303, tz(303) + 18], [314, tz(314) + 13], [322, tz(322) + 7], [333, tz(333) + 1]], { tol: 1.4 }); let sw = 0; st.w.toEnv(GOLD[0], GOLD[1], 40)?.catch?.(() => {});
      const wake = follow(s, gorge); await s.until(() => me.swimming || me.pos.x > COVE[1]); g.audio.muffle?.(1400); setTimeout(() => g.audio.muffle?.(false), 1300); s.goal('Stay in the Guardian\u2019s wake', gorge, 'Across the cove, round the big rock'); s.until(() => { if (!sw && me.pos.x > 292) { sw = 1; s.bark('Nobody is timing this either. You turn on your back for a bit and look at all five villages at once.').catch(() => {}); } return sw; }).catch(() => {}); await s.until(() => me.pos.x > COVE[1] + 5); s.goal('Monterosso', mirage, 'The last village'); await s.reach(P[4], 8, 5); g._auto = null; s.goal(null); wake.done = true; gorge.at(P[4][0] - 4.4, P[4][1], P[4][2] + 1.6, 1.2); gorge.pose('hips'); await s.talk(gorge, `me: You said it was warm.
        gorge: I said no. But you stayed behind me the whole way. That was the question.`); gorge.walk([[P[4][0] - 9.4, P[4][2] + 1]], 1.8).then(() => { gorge.face(P[4]); gorge.pose('folded'); });
      await s.meet(mirage, 'Talk', 'The last village', 'Hands behind the back. Of course'); await s.talk(mirage, `mirage: You swam. The professor said you would take the train.
        me: There is a TRAIN?
        mirage: Four minutes. Everybody else took it.
        mirage: One question left, then. Which one is me?`);
      await fight(4, { foe: mirage, id: 'k_mirage', name: 'Atlas Mirage', cap: 'Atlas Mirage, Monterosso', color: '#f0ac28', phases: [[[veil(st, mirage, 3), {}]], [as('Sirocco', 'wall', { n: 2, gap: 2.8, speed: 7.8, h: 1.7, mesh: wave('#d9bd8e', 1.7), sfx: 'whoosh' })]] });
    }
    // everyone on the beach
    await s.cine(async () => { await g.fadeTo(1, 0.6); st.w.setEnv(...GOLD); const y = (x, z) => g.level.T.at(x, z); const bx = 338, bz = tz(338) + 8.4; const row = [[judge, -2.7], [warden, -1.6], [gale, -0.5], [gorge, 1.7], [mirage, 2.8]]; for (const [a, dx] of row) { a.at(bx + dx, y(bx + dx, bz), bz, 0.1 * -dx); a.pose(a === judge ? 'cross' : null); a.mood({ smile: 1 }); a.lookAt = false; } me.place(bx + 0.6, y(bx + 0.6, bz), bz, 0); me.wantYaw = 0; g.cam.follow(0); s.shot({ p: [bx - 5.4, y(bx, bz) + 1.5, bz + 6.4], l: [bx, y(bx, bz) + 1.1, bz], f: 40 }, { p: [bx - 3.4, y(bx, bz) + 1.5, bz + 7], l: [bx, y(bx, bz) + 1.1, bz], f: 38 }, 16, { cut: true, e: 'io' }); await g.fadeTo(0, 0.9); await s.wait(0.6);
      await s.lines(`mirage: Correct. The real one is always the one with sand in the shoes.
        gale: GELATO! ALL ROUND! THE JUDGE IS PAYING!
        judge: The judge is not.
        me: You all came here. For one question each.
        gorge: You came everywhere. For one photograph each.
        warden: Somebody else is waiting further up. In the snow. That one, we can\u2019t help with.
        mirage: But you have met before. You know what the hourglass does when you don\u2019t run.
        judge: Everybody in. I will rate this photograph.`); const c = [bx, y(bx, bz) + 1.45, bz + 5.6]; for (const [a] of row) { a.lookAt = new THREE.Vector3(...c); } me.wantYaw = 0; me.heading = 0; warden.pose('hips'); gale.pose('cheer'); s.shot({ p: c, l: [bx, y(bx, bz) + 1.2, bz], f: 50 }, null, 4, { cut: true }); await s.wait(1); await s.memory('Five keepers, five villages', 'cinque', { p: c, l: [bx, y(bx, bz) + 1.2, bz], f: 50 }); await s.wait(1.6); await s.lines('judge: ...Ten. Do not tell the gelato.'); s.magnet('la_spezia', 'Cinque Terre', 'All five villages, none of them in a hurry.'); s.shot({ p: [bx - 46, 26, bz + 60], l: [bx - 30, 6, bz - 10], f: 48 }, { p: [bx - 90, 44, bz + 84], l: [bx - 90, 8, bz - 16], f: 50 }, 9, { cut: true, e: 'io' }); await s.wait(5); await g.fadeTo(1, 1); }, { release: false }); void VR;
  } };
export default cinque;

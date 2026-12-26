// A run against something other than a person: the sun, the tide, a warm bag of
// bagels. Gates in order, one clock, and nobody minds if you try again.
import * as THREE from 'three';
import { Build } from '../gfx/build.js';

/** The marker over the next gate: a wayfinding arrow and a band on the ground. */
export function marker(s) {
  const g = s.g; const grp = new THREE.Group(); const b = new Build(1); b.prism([[-0.5, 0.35], [0.5, 0.35], [0, -0.45]], 0.16, { color: '#f6c700', glow: 0.7, rough: 0.6 }); b.box(0.3, 0.42, 0.16, { at: [0, 0.35, 0], color: '#f6c700', glow: 0.7, rough: 0.6 }); const m = b.mesh({ cast: false }); grp.add(m); const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f6c700', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })); grp.add(ring); s.st.scene.add(grp); let ty = 0;
  return { grp, put(x, y, z, r = 2.6) { grp.position.set(x, y, z); ring.scale.setScalar(r); ring.position.y = 0.09; ty = 2.9; grp.visible = true; }, update() { m.position.y = ty + Math.sin(g.time * 4) * 0.16; m.rotation.y = g.time * 2.2; }, off() { grp.removeFromParent(); } };
}
export async function course(s, { start, pts, r = 3.2, time = 40, label = 'Run', sub = '', bike = null, tip = null, each = null, fail = null, onGate = null, count = true, skipAfter = 3, skipLabel = ['One more try', 'Skip the run'], skipLines = null, level = true, boost = 0, onStart = null, cam = null, y = null, quiet = false } = {}) {
  const g = s.g, me = s.me; const mk = marker(s); g._run = true; const gy = (x, z) => (y ? y(x, z) : g.phys.ground(x, me.pos.y + 6, z, 0, 60).y); let tries = 0;
  try {
    for (;;) {
      await g.fadeTo(1, 0.25); if (me.mode === 'bike' && !bike) me.dismount(); me.place(start[0], start.length > 3 ? start[1] : gy(start[0], start[start.length > 3 ? 2 : 1]), start[start.length > 3 ? 2 : 1], start[start.length - 1]); if (bike) { if (me.mode !== 'bike') me.mount(bike); me.bk.v = 0; } if (cam) g.cam.preset = { ...g.cam.preset, ...cam }; g.cam.follow(0); g.cam.behind(start[start.length - 1]); let i = 0, t = time; const put = () => { const p = pts[i]; const q = p.length > 2 ? p[1] : gy(p[0], p[1]); mk.put(p[0], q, p[p.length - 1], p.r || r); s.goal(label, [p[0], q + 1, p[p.length - 1]], sub); }; g.goalPos = null; await onStart?.(tries); put(); g.control(false); g.playing = false; await g.fadeTo(0, 0.25); if (tip) s.tip(...tip); g.audio.intensity(1.6);
      if (count) { for (const c of ['3', '2', '1']) { g.ui.call(c, '#f4f1ea'); g.audio.sfx('tick'); await s.wait(0.55); } g.ui.call('Go', '#f6c700'); g.audio.sfx('good'); } g.control(true); let lost = null; let warn = 0;
      const ok = await s.until((dt) => { t -= dt; g.ui.clock(Math.max(0, t)); mk.update(); if (t < 8 && Math.ceil(t) !== warn) { warn = Math.ceil(t); g.audio.sfx('tick'); } const e = each?.(dt, i, time - t); if (e) { lost = e; return 'lost'; } const p = pts[i]; const d = Math.hypot(me.pos.x - p[0], me.pos.z - p[p.length - 1]); if (d < (p.r || r) + 0.7) { onGate?.(i); i++; g.audio.sfx('good', { v: 0.7 }); g.fx.star(me.pos.clone().setY(me.pos.y + 1), 6); if (boost && me.bk) me.bk.v = Math.min(18, me.bk.v + boost); if (i >= pts.length) return 'won'; put(); } return t <= 0 ? 'late' : false; });
      g.ui.clock(null); g.audio.intensity(1); s.tip(null); if (ok === 'won') { s.goal(null); if (quiet) { g.audio.sfx('chime', { v: 0.5 }); return { won: true, left: t, tries }; } g.ui.call('Made it', '#f6c700'); g.audio.sfx('perfect'); g.fx.confetti({ x: me.pos.x, y: me.pos.y + 1.6, z: me.pos.z }, 40); return { won: true, left: t, tries }; }
      tries++; g.ui.call(ok === 'late' ? 'Too late' : 'Caught', '#f4f1ea'); g.audio.sfx('miss'); g.control(false); await s.wait(0.6); s.goal(null); const l = typeof lost === 'string' ? lost : Array.isArray(fail) ? fail[(tries - 1) % fail.length] : fail; if (l) await s.lines(l); if (tries >= skipAfter) { const c = await s.choice(null, skipLabel); if (c === 1) { if (skipLines) await s.lines(skipLines); return { won: false, tries }; } }
    }
  } finally { g._run = false; mk.off(); g.ui.clock(null); }
}

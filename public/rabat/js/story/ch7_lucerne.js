// Chapter 7: Lucerne. A walk. That is the entire scene, and it took two summers.
import { PTS, SEAT, DK } from '../levels/lucerne.js';
import { THREE } from '../levels/kit.js';

const Q = new URLSearchParams(location.search);
const LINES = ['The bridge smells of dust, lake and seven hundred years of people going to work.', null, null, 'Somebody has painted all of it. Every stop.', null, null, null, 'You can hear your own shoes. Both of them the same.'];
const lucerne = {
  id: 'c7_lucerne', ch: 7, level: 'lucerne', opt: { fake: Q.has('fake') }, can: { dash: false, jump: false, run: false }, async run(s) {
    const g = s.g, me = s.me, st = s.st, L = s.L, end = PTS[4], q = Q.get('at');
    const guide = st.npc('guide', [1.4, 1.5, 68], { ry: 0.6, pose: 'hips' }); s.cast({ guide }); s.music('alps', { level: 0.5, soft: true }); me.maxSpeed = 0.62;
    if (!q) {
      await s.cine(async () => {
        s.shot({ p: [52, 9, 46], l: [8, 6, 2], f: 44 }, { p: [44, 6, 36], l: [6, 6, 0], f: 42 }, 9, { cut: true, e: 'io' }); g.fadeTo(0, 1.4); s.title('Luzern', 'Kapellbr\u00fccke, since 1333'); await s.wait(5);
      });
      await s.meet(guide, 'Talk', 'The guide, off duty', 'By the old bridge');
      await s.talk(guide, `guide: You came down. Good. Most people only ask about going up.
        me: What is there to do in Lucerne?
        guide: Walk the old bridge. Slowly. It's older than you think.
        guide: Under the roof there are paintings. They change them, sometimes. Look up.`);
    }
    s.goal('Walk the Chapel Bridge', [end[0], DK, end[2]], 'No hurry. That is the instruction'); g.cam.preset = { dist: 3.5, pitch: -0.02, fov: 56 }; s.tip(['move', 'Walk']); s.wait(5).then(() => s.tip(null), () => {});
    // the test walker keeps to the middle of the boards
    const wp = Array.from({ length: 13 }, (_, i) => L.path(i / 12)); let wi = 0;
    if (q === 'end') { me.place(end[0] + 2, DK + 0.1, end[2] + 6, Math.PI); g.cam.follow(0); g.cam.behind(Math.PI); g.fadeTo(0, 0.3); wi = 12; }
    g._auto = () => { while (wi < 12 && Math.hypot(wp[wi][0] - me.pos.x, wp[wi][2] - me.pos.z) < 1.6) wi++; g._goal = { x: wp[wi][0], z: wp[wi][2] }; return false; };
    let shown = -1, n = 0;
    st.tick(() => {
      if (!g.playing || g.bars) return; const f = L.frames.find((e) => e.i > shown && Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z) < 5.2); if (!f) return;
      shown = f.i; const t = f.cap || LINES[n]; n++; if (t) s.bark(t).catch(() => {});
    });
    const looks = [];
    const look = async (f, me2) => {
      looks.forEach((u) => { u.on = false; }); g.control(false); g.dofOn = 0; me.lookAt = f.pos; const dx = Math.sin(f.a), dz = Math.cos(f.a);
      g.cam.shot({ p: [f.pos.x - dx * 2.9, DK + 3.3, f.pos.z - dz * 2.9], l: [f.pos.x, DK + 3.5, f.pos.z], f: 46 }, { p: [f.pos.x - dx * 2.5, DK + 3.42, f.pos.z - dz * 2.5], l: [f.pos.x, DK + 3.52, f.pos.z], f: 42 }, 6, { cut: false, e: 'io' });
      await s.wait(3.6); me.lookAt = null; g.cam.follow(0.9); g.dofOn = undefined; g.control(true); me2.seen = true; looks.forEach((u) => { u.on = !u.seen; });
    };
    for (const f of L.frames) { const u = st.use(new THREE.Vector3(f.pos.x, DK, f.pos.z), 'Look up', () => { look(f, u).catch(() => {}); }, { r: 1.5, h: 1.5 }); looks.push(u); }
    await s.until(() => me.pos.z < end[2] + 2.2); s.tip(null); looks.forEach((u) => { u.on = false; }); g._auto = null; g._goal = null; s.goal(null); g.cam.preset = {};
    await s.meetAt(SEAT, 'Sit', 'A bench with a view of all of it', { r: 1.8, h: 0.9 });
    await s.cine(async () => {
      const [x, y, z] = SEAT; me.place(x + 0.05, y, z, 1.05); me.heading = me.wantYaw = 1.05; me.poseY = true; me.pose('sit'); g.dofOn = 0.25;
      s.shot({ p: [x - 3.6, 3.3, z - 3.4], l: [x + 5, 3.4, z + 3.4], f: 42 }, { p: [x - 2.9, 3.2, z - 3.0], l: [x + 5, 3.5, z + 3.4], f: 38 }, 16, { cut: true, e: 'io' }); await s.wait(1.2);
      await s.lines('Old timber, warm under your shoes. You took the whole Chapel Bridge without hurrying once.'); await s.wait(1); L.steam.whistle = 3; g.audio.sfx('foghorn', { v: 0.35, r: 1.7 });
      s.shot({ p: [x + 3.4, 2.5, z + 3.4], l: [x, 2.4, z], f: 36 }, { p: [x + 3, 2.5, z + 3], l: [x, 2.45, z], f: 33 }, 9, { cut: true }); me.mood({ smile: 0.7 });
      await s.lines('The lake steamer whistles once across the water.'); s.magnet('lucerne', 'Lucerne', 'You walked the Chapel Bridge end to end.'); await s.wait(3.2);
      s.shot({ p: [-60, 12, -40], l: [0, 6, 0], f: 46 }, { p: [-66, 20, -36], l: [10, 6, 0], f: 48 }, 9, { cut: true, e: 'io' }); await s.lines('Last crossing of the morning. Then the airport bus, and south.'); await s.wait(1.6); await g.fadeTo(1, 1.2);
    }, { release: false });
    me.poseY = false; me.pose(null); me.maxSpeed = 1; g.dofOn = undefined;
  } };
export default lucerne;

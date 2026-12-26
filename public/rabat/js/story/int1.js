// Interlude one: three magnets, one television, and a lot of red tape.
import { pins } from './common.js';
import { mincut, NETS } from '../play/mincut.js';
import { TERM, PLAZA } from '../levels/ottawa.js';
import { K, Build, sign } from '../levels/kit.js';

export const homeIn = async (s, sub, shot) => { const me = s.me, g = s.g; me.place(-3.45, 0, 2.75, Math.PI); g.fadeTo(0, 1.6); s.title('Home', sub); s.shot({ p: [2.6, 1.7, 1.9], l: [-3.2, 1.2, 2.6], f: 44 }, { p: [1.9, 1.55, 1.5], l: [-3, 1.15, 2.2], f: 40 }, 6, { e: 'io' }); me.walk([[-2.6, 1.7]], 1.2); void shot; await s.wait(2.6); };
/** The news, on the living room television. */
export const tvShot = (s) => s.shot({ p: [0.2, 1.35, 1.35], l: s.L.tvPos, f: 40 }, { p: [0.5, 1.2, 1.9], l: s.L.tvPos, f: 36 }, 6);

const home = {
  id: 'i1_home', ch: 1, level: 'kitchen', opt: { time: 'autumn', mags: ['vancouver', 'nanaimo', 'tofino'], hold: ['vancouver', 'nanaimo', 'tofino'], at: [-3.45, 0, 2.6, Math.PI] }, look: 'youssefHome', can: { jump: false, dash: false, run: false }, async run(s) {
    const g = s.g, L = s.L; s.music('ottawa', { level: 0.45, soft: true });
    await s.cine(async () => { await homeIn(s, 'Ottawa, autumn'); await s.lines('Home. The air inside has been standing still for a week.'); });
    await pins(s, ['vancouver', 'nanaimo', 'tofino'], { goal: 'Put the magnets on the fridge', line: 'Each magnet pulls the last inch out of your fingers. Clack.' });
    await s.lines('One short row, top left. The rest of the door is still white.'); await s.wait(0.7);
    await s.cine(async () => { L.setTv(['TRAVEL', 'NEWS']); g.audio.sfx('flap'); s.me.face(L.tvPos); s.shot({ p: [1.4, 1.35, 0.6], l: L.tvPos, f: 42 }, { p: [1.15, 1.15, 1.6], l: L.tvPos, f: 38 }, 9, { cut: true }); await s.wait(1); await s.lines('The television has turned itself on.'); L.setTv(['ALL FLIGHTS', 'DELAYED'], { fg: '#ff6a4a' }); g.audio.sfx('flap'); await s.lines('Every flight on it is DELAYED. All of them. Even the ones that already landed.\nme: ...That is not how delays work.'); });
    await s.meetAt(L.door, 'Go and look', 'Go and see for yourself', { r: 1.7, h: 0.4 }); g.audio.sfx('open', { v: 0.4 }); await g.fadeTo(1, 0.8);
  } };

const flyers = (st) => { const R = [[0, 0], [1.4, 0.8], [-1.2, 1.1], [0.6, -1.6], [2.4, -0.6], [-2.1, -0.4], [3.2, 1.7]]; return st.prop((b) => R.forEach(([x, z], i) => { b.box(0.21, 0.006, 0.3, { at: [x, 0.01, z], ry: i * 1.3, color: '#f4f1ea', bevel: 0 }); b.box(0.17, 0.007, 0.06, { at: [x, 0.011, z], ry: i * 1.3, color: '#f0782a', bevel: 0 }); }), [50, 0, 20]); };
const term = {
  id: 'i1_term', ch: 1, level: 'ottawa', opt: { season: 'autumn', at: [30, null, 34, 2.2] }, async run(s) {
    const g = s.g, me = s.me, st = s.st, L = s.L; L.allDelayed(); const X = TERM[0] + 8, Z = TERM[1];
    const dee = st.npc('dee', [50, 21.5], { ry: Math.PI + 0.3 }), lay = st.npc('lay', [52, 20.6], { ry: Math.PI + 0.6 }); L.goose.pos.set(48.4, 0, 20); L.goose.wantYaw = -2.6; const at = st.npc('atlas', [TERM[0] - 1, 0, Z - 5.2], { ry: 1.5, pose: 'behind' }), lab = st.npc('lab', [TERM[0] + 1.6, 0, Z + 3.8], { ry: 1.5, pose: 'hips' }); s.cast({ dee, lay, atlas: at, lab, goose: L.goose }); s.music('ottawa', { level: 0.8 });
    // tape everywhere it does not need to be
    const wrap = st.prop((b) => { const W = (a, e) => b.beam(a, e, 0.012, 0.14, { color: '#d22f27', rough: 0.5 }); for (let i = 0; i < 9; i++) for (const q of [-1, 1]) { const z0 = q * (5.4 + i * 1.9); W([0, 0.4 + (i % 3) * 1.4, z0], [0, 4.6 - (i % 4), z0 + q * 3.6]); W([0.02, 5 - (i % 3), z0], [0.02, 0.6 + (i % 2), z0 + q * 3]); } }, [X - 0.1, 0, Z]);
    const back = st.prop((b) => { const W = (a, e) => b.beam(a, e, 0.012, 0.14, { color: '#d22f27', rough: 0.5 }); for (let i = 0; i < 7; i++) W([0, 0.5 + (i % 3) * 1.1, -4.8], [0, 0.4 + ((i * 2) % 5) * 0.75, 4.8]); }, [X + 2.2, 0.3, Z]); back.visible = false; const block = new Build(1); void block;
    const paper = flyers(st);
    await s.cine(async () => { me.place(30, null, 32, 2.0); g.fadeTo(0, 1.2); s.shot({ p: [20, 8, 46], l: [40, 3.4, 20], f: 50 }, { p: [22.5, 3.6, 38.5], l: [45, 2.8, 19], f: 46 }, 6, { e: 'io' }); await s.wait(3); await s.lines('Maples on fire all the way up the hill. And someone is giving out brochures.'); });
    s.goal('Something is up on the plaza', dee); await s.reach(dee, 4.6); s.goal(null);
    await s.cine(async () => { s.walk(me, [[48.6, 18.4]], 1.7).catch(() => {}); s.shot({ p: [46.4, 1.6, 17.2], l: [51, 1.1, 21], f: 38 }, null, 6); await s.wait(1); await s.talk(dee, `dee: Now boarding: your own living room.
      lay: Please fold your tray table and stay home. Free brochure.`, { wide: 0.6 }); L.goose.honk(); s.shot({ p: [47.4, 0.7, 18.6], l: L.goose, f: 34 }, null, 4, { cut: true }); await s.lines('goose: HONK.\n"Why go anywhere? Everywhere is DELAYED." One goose footprint, dead centre.'); dee.walk([[62, 14], [90, 34], [96, 60]], 5.2); lay.walk([[63, 15.4], [91, 36], [97, 62]], 4.9); g.fx.confetti({ x: 50.6, y: 1.8, z: 21 }, 40, ['#f4f1ea', '#f0782a', '#efe8d8']); s.shot({ p: [44, 1.5, 15], l: [60, 1, 17], f: 46 }, null, 5, { cut: true }); await s.wait(0.6); L.goose.walk([[62, 16], [90, 35]], 0.95); await s.lines('They throw the rest of the brochures in the air and run.\nThe goose does not run.'); }); void paper;
    await s.go('Check the terminal', [TERM[0] - 3, 0, Z], 5.4);
    await s.cine(async () => { s.walk(me, [[TERM[0] - 1.4, Z - 1]], 1.7).catch(() => {}); at.face([X + 3, 0, Z]); s.shot({ p: [TERM[0] - 9, 1.3, Z + 7], l: [X, 3.2, Z], f: 50 }, { p: [TERM[0] - 7, 1.5, Z + 4.4], l: [X, 3.4, Z], f: 46 }, 7, { e: 'io' }); await s.lines('Red tape criss-crosses the terminal doors. Every line on the board reads DELAYED.');
      const scr = sign(st, 'x', [X + 0.96, 5.75, Z], -Math.PI / 2, 8.2, 3.2, { w: 1312, h: 512, glow: 1, draw: (x, w, h) => { x.fillStyle = '#8a1f1a'; x.fillRect(0, 0, w, h); x.fillStyle = '#f4f1ea'; x.beginPath(); x.arc(300, 210, 92, 0, 7); x.fill(); x.fillRect(150, 330, 300, 182); x.fillStyle = '#141416'; x.fillRect(190, 88, 220, 62); x.fillRect(170, 138, 260, 20); x.fillStyle = '#f6c700'; x.fillRect(276, 98, 48, 34); x.fillStyle = '#141416'; for (const q of [262, 338]) x.fillRect(q - 14, 200, 28, 8); x.fillRect(268, 256, 64, 7); x.fillStyle = '#f6c700'; x.beginPath(); x.arc(520, 330, 74, 0, 7); x.fill(); x.fillStyle = '#141416'; x.beginPath(); x.arc(520, 330, 60, 0, 7); x.fill(); x.strokeStyle = '#f6c700'; x.lineWidth = 9; x.beginPath(); x.moveTo(520, 330); x.lineTo(520, 284); x.moveTo(520, 330); x.lineTo(552, 346); x.stroke(); x.fillStyle = '#f4f1ea'; x.font = '760 66px Archivo'; x.fillText('LT. FINAL CALL', 660, 200); x.font = '600 44px Archivo'; x.fillText('GROUND CONTROL', 660, 270); x.fillText('PLEASE REMAIN SEATED', 660, 380); } });
      g.audio.sfx('chime'); g.cam.shake(0.2); s.shot({ p: [TERM[0] + 0.4, 1.7, Z + 1.2], l: [X + 1, 5.6, Z], f: 44 }, { p: [TERM[0] + 1.6, 1.9, Z + 0.6], l: [X + 1, 5.7, Z], f: 38 }, 8, { cut: true }); await s.wait(1); await s.lines('The departures screen flickers. A uniform with a stopwatch fills the frame.\nfinalcall: Attention passengers. There are no passengers.\nfinalcall: All flights are held for your comfort. Home is the safest itinerary.');
      s.shot({ p: [TERM[0] + 1.2, 1.5, Z - 3.6], l: at, f: 34 }, { p: [TERM[0] + 1, 1.5, Z - 3.8], l: at, f: 31 }, 7, { cut: true }); await s.lines('Beside you, Prof. Atlas goes completely still for one second.'); await s.wait(1); await s.talk(at, 'atlas: ...hm. Nonsense. Nobody stays home forever.', { turn: false }); scr.removeFromParent(); });
    await s.meet(lab, 'Talk', 'Lab Mate has seen something'); await s.talk(lab, `lab: Hey! Look at how they wrapped the tape around the doors.
      lab: It's a flow network. Post to post, every strip holds up every other strip.
      lab: Don't cut it all. Find the bottleneck. Snip there, and it all drops.`);
    me.place(TERM[0] + 2, 0, Z + 1.6, Math.PI / 2); lab.at(TERM[0] + 1.6, 0, Z + 5.6, 1.4); const A = await mincut(s, { at: [X - 0.4, 0.2, Z], ry: -Math.PI / 2, w: 8.8, h: 3.5, net: NETS[0], hint: 'lab: Everything on the left has to squeeze through somewhere to reach the right. Two strips.' }); A.grp.removeFromParent(); g.audio.sfx('swish'); let k = 0; const pw = wrap.position.clone(); st.tick((dt) => { if (k >= 1) return; k = Math.min(1, k + dt * 0.9); wrap.position.y = pw.y - k * k * 5.2; wrap.rotation.z = k * 0.06; wrap.visible = k < 1; });
    await s.talk(lab, 'lab{smile}: Two snips. Beautiful. ...Oh. They did it twice.\nlab: Three this time. Ignore the pretty part on the ends.', { turn: false }); back.visible = false; me.place(X - 3.4, 0, Z + 1, Math.PI / 2);
    const B = await mincut(s, { at: [X + 2, 0.3, Z], ry: -Math.PI / 2, w: 9, h: 3.5, net: NETS[1], hint: 'lab: Three strips cross from the left half to the right half. Only three.' }); B.grp.removeFromParent();
    await s.cine(async () => { s.shot({ p: [TERM[0] + 1.4, 1.8, Z + 1.4], l: [X + 1, 5.6, Z], f: 44 }, null, 6, { cut: true }); for (const c of ['VANCOUVER', 'MONTREAL', 'HALIFAX', 'AMSTERDAM']) { L.flap(c, 'ON TIME'); await s.wait(0.4); } await s.wait(0.6); await s.lines('One line at the bottom does not flip back. RABAT. DELAYED.'); });
    lab.at(TERM[0] + 2.2, 0, Z + 2.6, -1.4); at.at(TERM[0] + 0.6, 0, Z - 2.4, 0.3); me.place(TERM[0] - 0.4, 0, Z + 0.4, 1.4); g.cam.follow(0); g.cam.behind();
    await s.talk(at, `lab{smile}: Q.E.D. Maximum flow, minimum fuss.
      atlas{smile}: Splendid. The next road runs east, by car. That half of my map is embarrassingly blank.
      me: By car. All right.
      atlas: Also, your friends are outside. Honking.`); const van = st.prop((b) => K.car(b, [0, 0, 0], 0, '#2f7f86', { van: true, roof: '#f1ece0' }), [84, 0, 38], { ry: -0.6 }); const c1 = st.npc('crew', [82.6, 36.2], { ry: 1 }), c2 = st.npc('crew2', [86.4, 36.4], { ry: 0.4, pose: 'wave' }); s.cast({ crew: c1, crew2: c2 }); void van; const h = st.tick(() => { if (Math.random() < 0.006) g.audio.sfx('horn', { p: van.position }); }); void h; g.audio.sfx('horn');
    await s.go('Find out who is honking', [84, 0, 35.4], 3.2); await s.talk(c1, `crew{smile}: Get in! Montréal by lunch, if nobody argues about the music.
      crew2: Somebody is going to argue about the music.`); await g.fadeTo(1, 1);
  } };
export default [home, term];

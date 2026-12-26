// Chapter 3: Paris, passing through. A rope, a board, a plan, and a man who races.
import { CAFE } from '../levels/paris.js';
import { K, Build, texMat, THREE } from '../levels/kit.js';
import { race } from '../play/race.js';

const PC = { b: [[0.001, 0], [0.024, 0], [0.026, 0.01], [0.012, 0.03], [0.011, 0.06], [0.02, 0.075], [0.013, 0.1], [0.001, 0.115]], r: [[0.001, 0], [0.026, 0], [0.026, 0.012], [0.016, 0.03], [0.016, 0.065], [0.024, 0.075], [0.024, 0.095], [0.001, 0.09]] };
/** A chess set you can plan a burglary with. */
export function board(st, at, ry = 0) { const root = st.prop((b) => { b.box(0.5, 0.03, 0.5, { color: '#5a3a24', bevel: 0.008 }); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) b.box(0.056, 0.004, 0.056, { at: [-0.196 + i * 0.056, 0.03, -0.196 + j * 0.056], color: (i + j) % 2 ? '#e9d8b4' : '#7a4a2a', bevel: 0 }); }, at, { ry }); const sq = (i, j) => [-0.196 + i * 0.056, 0.034, -0.196 + j * 0.056]; const piece = (k, i, j, c = '#f0e4c8') => { const b = new Build(2); if (k === 'n') { b.lathe([[0.001, 0], [0.025, 0], [0.026, 0.012], [0.013, 0.03], [0.012, 0.04], [0.001, 0.042]], { color: c, seg: 14, rough: 0.4 }); b.box(0.02, 0.05, 0.026, { at: [0, 0.036, -0.004], color: c, rx: -0.2, bevel: 0.006 }); b.box(0.018, 0.022, 0.044, { at: [0, 0.072, 0.012], color: c, rx: 0.35, bevel: 0.006 }); for (const s of [-1, 1]) b.box(0.005, 0.014, 0.008, { at: [s * 0.006, 0.09, -0.004], color: c }); } else if (k === 'p') b.lathe([[0.001, 0], [0.02, 0], [0.02, 0.01], [0.008, 0.024], [0.008, 0.04], [0.015, 0.052], [0.001, 0.066]], { color: c, seg: 12, rough: 0.4 }); else b.lathe(PC[k], { color: c, seg: 16, rough: 0.4 }); const m = b.mesh(); const g = new THREE.Group(); g.add(m); g.position.set(...sq(i, j)); root.add(g); g.to = null; return g; }; const move = (s, p, i, j) => { const a = p.position.clone(), e = new THREE.Vector3(...sq(i, j)); let t = 0; return s.until((dt) => { t = Math.min(1, t + dt * (s.skip ? 30 : 1.7)); const k = t * t * (3 - 2 * t); p.position.lerpVectors(a, e, k); p.position.y = e.y + Math.sin(k * Math.PI) * 0.06; if (t >= 1) { s.g.audio.sfx('piece'); return true; } return false; }); }; return { root, piece, move }; }

const paris = {
  id: 'c3_paris', ch: 3, level: 'paris', async run(s) {
    const g = s.g, me = s.me, st = s.st; const TY = 0.76; const reg = st.npc('regular', [CAFE[0] + 0.94, 0.02, 8.2], { ry: -Math.PI / 2, pose: 'sit' }), ace = st.npc('ace', [6, 0, -10], { ry: -0.6, pose: 'folded' }); ace.hide(); s.cast({ regular: reg, ace }); s.music('canals', { level: 0.7 }); const bd = board(st, [CAFE[0] + 0.02, TY, 8.2], Math.PI / 2); const P = {}; [['b', 2, 6], ['r', 5, 6], ['n', 3, 6]].forEach(([k, i, j]) => { P[k] = bd.piece(k, i, j); }); [[1, 1], [3, 1], [4, 2], [6, 1]].forEach(([i, j]) => bd.piece('p', i, j, '#2a211c')); const K0 = bd.piece('b', 4, 0, '#2a211c'); void K0;
    const cups = st.prop((b) => { for (const x of [-0.36, 0.36]) { b.cyl(0.055, 0.055, 0.008, { at: [x * 0.2 + 0.0, 0, x], color: '#f4f1ea', seg: 20 }); b.cyl(0.028, 0.036, 0.045, { at: [x * 0.2, 0.008, x], color: '#f4f1ea', seg: 18 }); b.cyl(0.032, 0.032, 0.003, { at: [x * 0.2, 0.05, x], color: '#2e1a10', seg: 16 }); } }, [CAFE[0], TY, 8.2]); void cups; const q = new URLSearchParams(location.search).get('at'); const mag = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), texMat(new THREE.TextureLoader().load('magnets/paris.webp', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; }), { transparent: true, glow: 0.4 })); mag.position.set(-19, 1.5, 9.7); mag.rotation.y = Math.PI; st.scene.add(mag);
    if (!q) {
      await s.cine(async () => { me.place(-8, 0, 2, -1.8); g.fadeTo(0, 1.4); s.title('Paris', 'Passing through'); s.shot({ p: [6, 1.6, 9], l: [-4, 24, -104], f: 56 }, { p: [4, 1.8, 6], l: [-2, 30, -104], f: 52 }, 8, { cut: true, e: 'io' }); await s.wait(3.6); await s.lines('You have forty minutes between trains and a very specific errand.'); });
      await s.go('There is something behind that rope', [-19, 0, 6.4], 2.4, 'The souvenir corner'); await s.cine(async () => { me.face([-19, 0, 10]); s.shot({ p: [-20.6, 1.7, 5.6], l: [-19, 1.35, 9.8], f: 40 }, { p: [-19.9, 1.6, 6.6], l: [-19, 1.35, 9.8], f: 32 }, 7, { cut: true }); await s.wait(0.7); await s.lines('One magnet. One brass rope. A card reading \u201cR\u00c9SERV\u00c9\u201d.\nme: Reserved for who?\n* Paris is on the list for another summer. The rope stays up.'); });
      await s.meet(reg, 'Sit down', 'Find the regular', 'Caf\u00e9 du Cavalier'); }
    else { me.place(CAFE[0] - 2, 0, 6, 1); g.fadeTo(0, 0.3); g.control(true); }
    if (q !== 'ace') await s.cine(async () => { me.place(CAFE[0] - 0.92, 0, 8.2, Math.PI / 2); me.pose('sit'); reg.pose('chess'); s.shot({ p: [CAFE[0] - 0.7, 1.4, 5.7], l: [CAFE[0] + 0.1, 1.0, 8.3], f: 44 }, { p: [CAFE[0] + 0.4, 1.35, 5.9], l: [CAFE[0] + 0.1, 1.0, 8.3], f: 42 }, 12, { cut: true }); await s.wait(0.6); await s.lines(`regular: A heist in Monaco? Sit down. You are blocking my sun.
      me: Who said anything about a heist?
      regular: You have been standing at a rope for five minutes with your hands behind your back. Sit.
      regular: Nobody steals anything properly before the Sicilian.`); const top = { p: [CAFE[0] - 0.42, 1.42, 8.2], l: [CAFE[0] + 0.04, TY, 8.2], f: 44 }; s.shot(top, { p: [CAFE[0] - 0.36, 1.36, 8.2], l: [CAFE[0] + 0.04, TY, 8.2], f: 42 }, 16, { cut: true }); await s.lines('regular: Bishop: the front door. Cannes hands out the gala invitations.'); await bd.move(s, P.b, 5, 3); await s.lines('regular: Rook: the high ground. Castle Hill, in Nice. Learn the guards.'); await bd.move(s, P.r, 5, 1); await s.lines('regular: Knight: the sea. The Cove Snorkeler will teach you to swim like one.'); await bd.move(s, P.n, 4, 4); await s.wait(0.2); await bd.move(s, P.n, 5, 2); await s.lines('regular: And this, in the corner, is a very fine yacht, full of things that are not his.'); s.shot({ p: [CAFE[0] - 1.5, 1.35, 7.1], l: [CAFE[0] + 0.8, 1.15, 8.2], f: 36 }, null, 9, { cut: true }); await s.lines(`me: And who takes the king?
      regular: You don't take the king. You let him discover he is alone on the board.
      regular{smile}: Watch the knight forks. And pay for the coffees.`); });
    s.flags.plan = 1; me.pose(null); ace.hide(false); ace.at(9, 0, -9, 0.6); await s.meet(ace, 'Talk', 'Head south, past the tower', 'Somebody is stretching on the lawn'); await s.talk(ace, `ace: Wait. Nobody told me there was a race to the Riviera!
      me: There isn't. How did you know I was...
      ace: You posted a croissant. Forty seconds ago. I can read a street sign.
      ace: To the tower. Best of one. Loser buys croissants!
      me: I am in a hurry.
      ace{smile}: Then you'd better hurry.`);
    const won = await race(s, ace, { start: [[-11.6, -10], [-13, -10]], heading: Math.PI, speed: 6.5, label: 'Under the tower', tip: 'Run', pts: [[-12.6, -34], [-12.6, -52], [-10, -70], [6, -78], [2, -100]] });
    await s.cine(async () => { s.shot({ p: [me.pos.x + 3, 0.5, me.pos.z + 5], l: [me.pos.x - 1, 26, me.pos.z - 6], f: 66 }, { p: [me.pos.x + 2.4, 0.6, me.pos.z + 4.4], l: [me.pos.x, 40, me.pos.z - 4], f: 66 }, 6, { cut: true }); await s.wait(1.6); await s.talk(ace, won ? `ace: Fine. Croissants on me. The scoreboard is updated. Mentally.
      me: What's the score?
      ace: Mentally.` : `ace: Croissants on YOU. Two. One for me, one for the scoreboard.
      me: I stopped to look at the tower.
      ace: Everybody stops to look at the tower. That's my whole strategy.`); await s.talk(ace, `ace: So who are we robbing?
      me: Nobody. We're un-robbing.
      ace{smile}: You go ahead. If I come, it stops being quiet. You know I can't be quiet.
      ace: Hey. Get your fridge back.`); await s.memory('Loser buys croissants', 'ace_paris', { p: [me.pos.x + 2.6, 1.0, me.pos.z + 3.2], l: [me.pos.x - 0.3, 2.1, me.pos.z - 1], f: 46 }); }); await g.fadeTo(1, 1); void K;
  } };
export default paris;

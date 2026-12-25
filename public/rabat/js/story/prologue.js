// Prologue: forty-seven items, one shot, one proof, one race, one lens cap.
import { shoot } from '../play/hoop.js';
import { race } from '../play/race.js';
import { TERM, LAB, PLAZA, HOOP } from '../levels/ottawa.js';

const home = {
  id: 'p_home', ch: 0, level: 'kitchen', opt: { pack: true, mags: [] }, look: 'youssefHome', can: { jump: false, dash: false, run: false, camera: false }, async run(s) {
    const g = s.g, me = s.me, L = s.L; let runners = false; s.music('ottawa', { level: 0.6 });
    await s.cine(async () => { me.place(2.75, 0, -1.75, Math.PI); g.fadeTo(0, 2); s.title('47 items', 'Ottawa, one summer morning', null, 3.4); s.shot({ p: [-3.2, 1.3, 2.4], l: [2.2, 1.2, -2.6], f: 40 }, { p: [-1.6, 1.45, 1.6], l: [2.5, 1.3, -2.8], f: 36 }, 8); await s.wait(3.6); await s.lines('Forty-seven things on the list. Three still lying around the house.'); s.shot({ p: [2.2, 1.55, -1.95], l: [2.78, 1.32, -3.0], f: 40 }, { p: [2.55, 1.45, -2.15], l: [2.78, 1.3, -3.0], f: 38 }, 7, { cut: true }); await s.lines('Twenty-four outlines on cold white steel. You know where the first one goes.'); });
    s.tip(['move', 'Walk'], ['look', 'Look around']); let n = 0; const left = new Set(['runners', 'camera', 'chess']); const cnt = () => s.goal('Pack the last three things', null, `${n} of 3`); cnt();
    const grab = async (k, pos, label, text, after) => { await s.use(pos, label, { r: 1.5, h: 0.35 }); g.audio.sfx('grab'); const it = L.items[k]; it.visible = false; g.fx.spark(it.position, 5); left.delete(k); n++; cnt(); after?.(); await s.lines(text); };
    s.wait(7).then(() => s.tip(null), () => {});
    await Promise.all([grab('runners', [-2.0, 0.25, 3.3], 'Trail runners', 'Item 45: trail runners, laced loose.', () => { runners = true; me.can.run = true; me.can.dash = true; }), grab('camera', [-4.15, 0.85, -1.05], 'The A7III', 'Item 46: the A7III. Battery full, strap frayed at one lug.', () => { me.can.camera = true; }), grab('chess', [-1.0, 0.85, 0.5], 'Travel chess set', 'Item 47 was supposed to be the chess set. Magnetic board, one pawn that never quite sticks.')]);
    void runners; s.goal(null); await s.wait(0.4); await s.lines('So the spare lens cap is item 48. It is already clipped to the camera strap. Nobody has to know.'); await s.use(L.door, 'Head out', { r: 1.7, h: 0.4 }).catch((e) => { throw e; }); g.audio.sfx('open', { v: 0.4 }); await g.fadeTo(1, 0.8);
  } };

const town = {
  id: 'p_town', ch: 0, level: 'ottawa', opt: { season: 'summer' }, async run(s) {
    const g = s.g, me = s.me, L = s.L, st = s.st; const at = st.npc('atlas', [PLAZA[0] - 6, PLAZA[1] - 5], { ry: -1.4 }), lab = st.npc('lab', [LAB[0] - 8.4, LAB[1] - 0.5], { ry: Math.PI + 0.3, pose: 'hips' }), ace = st.npc('ace', [48, 24], { ry: -2, pose: 'hips' }), dee = st.npc('dee', [TERM[0] + 4.6, 0, TERM[1] + 1.8], { ry: 1.5 }), lay = st.npc('lay', [TERM[0] + 4.4, 0, TERM[1] - 0.4], { ry: 1.5 }); ace.hide(); s.cast({ atlas: at, lab, ace, dee, lay, goose: { pos: L.goose.pos, face() {}, lookY: 0.8 } }); s.music('ottawa', { level: 1 });
    await s.cine(async () => { g.fadeTo(0, 1.2); s.shot({ p: [-116, 6.5, 14], l: [-103, 2, 29], f: 46 }, { p: [-110, 2.2, 21.5], l: [-103.5, 1.6, 28.5], f: 42 }, 5.5, { e: 'io' }); me.walk([[-105, 25.6]], 1.7); await s.wait(2); await s.lines('Out the door. Ottawa smells like cut grass and jet fuel.'); });
    const pick = await (async () => { await s.go('One last look at the driveway', [HOOP[0], 0, HOOP[2] - 5], 2.6); return s.choice('The driveway hoop. Orange rim, crooked net. One shot before the airport?', ['Take the shot', 'Maybe later']); })();
    if (pick === 0) { const r = await shoot(s, { rim: L.rim, from: [HOOP[0], HOOP[2] - 4.6] }); s.flags.firstShot = r.made; await s.lines(r.made ? 'Up on your toes, release. Net only.' : 'Back iron. The ball rolls under the car. You have a plane to catch.'); } else { s.flags.firstShot = false; await s.lines('The hoop will keep.'); }
    s.tip(['jump', 'Jump'], ['dash', 'Tap to dash, hold to run']); s.goal('Cross the bridge to Parliament', [22, 0, 2]); s.wait(10).then(() => s.tip(null), () => {}); await s.reach([18, 0, 6], 11);
    s.goal('Photograph the Hill'); s.tip(['aim', 'Raise the camera'], ['snap', 'Shutter']); await s.photo('parliament', [22, 26, -77], 'Parliament Hill, before', { far: 170, thru: true, wide: 1.5 }); s.tip(null); s.goal(null); await s.wait(1.1); await s.lines('Page one of the album.');
    await s.meet(at, 'Talk', 'Prof. Atlas is waiting on the plaza'); await s.talk(at, `atlas{smile}: There you are. I've had the west-coast pins out since breakfast.
      me: You brought the actual map.
      atlas: I brought the good map. Here. Your passport, and opinions.
      The yellowed corner of an old boarding pass sticks out of Atlas's coat pocket.
      me: What's that one?
      atlas: Hm? Old receipt. Never mind that.`);
    s.bark('atlas: The Graph Lab first, then the terminal. Your lab mate has been waving for a while.\natlas: There is a question on the landing card. Answer it honestly. I read them all.').catch(() => {});
    lab.pose('wave'); await s.meet(lab, 'Talk', 'Lab Mate is waving at you'); await s.talk(lab, `lab: One proof before you go. Loser brings croissants.
      me: What are we proving?
      lab: That I can move while you're holding a camera. Dodge, wait for the opening, then press the shutter when the ring closes.`);
    await s.duel({ foe: lab, id: 'lab', name: 'Lab Mate', cap: 'Q.E.D.', center: [LAB[0] - 9, 0, LAB[1] - 7], r: 7.6, pips: 3, hearts: 5, window: 1.4, near: 0.15, color: '#2f62b8', moves: [['ring', { n: 1 }], ['lanes', { n: 2, delay: 0.95 }], ['ring', { n: 2, gap: 1.15 }]], tip: [['jump', 'Jump over the ring']], tip2: [['snap', 'Shoot when the ring closes']], music: 'duel', after: 'ottawa', lines: ['lab: That was a lemma.', 'lab: Counter-example!'], double: false });
    await s.talk(lab, `lab{smile}: Q.E.D. Clean. Go collect data. I'll take an almond croissant.
      lab: Somebody came all the way from Toronto to see you off, by the way. Loudly.`);
    ace.hide(false); ace.at(LAB[0] - 14, 0, LAB[1] - 14, 0.6); await s.meet(ace, 'Talk', 'Someone is stretching on the plaza'); await s.talk(ace, `ace{smile}: Came up from Toronto just to beat you to the terminal.
      me: The terminal's right there.
      ace: Then it'll be a short, sad race. One backpack, zero bag fees. Ready?`);
    const won = await race(s, ace, { start: [[LAB[0] - 15, LAB[1] - 15], [LAB[0] - 12.6, LAB[1] - 16]], pts: [[56, 36], [64, 22], [78, 23], [90, 16], [TERM[0] - 4, TERM[1] + 3]], speed: 6.6, heading: 2.4, tip: 'Dash, and go over things' });
    await s.talk(ace, won ? `ace: One-zero you. I'm keeping score. See you at the next skyline.
      ace{smile}: ...Take pictures. Good ones.` : `ace{smile}: One-zero me. I'm keeping score. See you at the next skyline.
      ace: ...Take pictures. Good ones.`); s.flags.ace = won ? 1 : 0; ace.walk([[88, 30], [60, 42]], 2.2);
    await s.go('Head into the terminal', [TERM[0] + 1.5, 0, TERM[1] + 3.4], 3.2);
    await s.cine(async () => { s.music('ottawa', { level: 0.4 }); s.shot({ p: [TERM[0] - 1.5, 1.1, TERM[1] + 5], l: [TERM[0] + 6, 3, TERM[1]], f: 48 }, { p: [TERM[0] - 0.6, 1.2, TERM[1] + 3.6], l: [TERM[0] + 6, 2.6, TERM[1]], f: 46 }, 9); L.goose.pos.set(TERM[0] + 4.3, 0, TERM[1] + 0.75); L.goose.wantYaw = 1.5; await s.lines('Two figures in hi-vis vests squint up at the departures board. A Canada goose in a tiny lanyard stands between them, reading it too.\ndee: Looks tight. Too tight.\nlay: I\u2019ll just tap refresh.'); L.goose.honk(); await s.lines('goose: HONK.'); await s.walk(me, [[TERM[0] + 1.2, TERM[1] + 3.2]], 1.6); me.face([TERM[0] + 8, 0, TERM[1]]); s.shot({ p: [TERM[0] + 0.2, 0.55, TERM[1] + 1.4], l: [TERM[0] + 1.4, 0.95, TERM[1] + 3.1], f: 40 }, { p: [TERM[0], 0.5, TERM[1] + 1.7], l: [TERM[0] + 1, 0.8, TERM[1] + 3.1], f: 38 }, 5, { cut: true }); L.goose.walk([[TERM[0] + 1.75, TERM[1] + 2.5], [TERM[0] + 0.6, TERM[1] + 2.4], [TERM[0] - 8, TERM[1] - 6]], 1.25); await s.wait(2.3); g.audio.sfx('piece'); await s.lines('The goose steps past your bag. Something clicks off your camera strap.'); dee.walk([[TERM[0] - 6, TERM[1] - 6]], 1.6); lay.walk([[TERM[0] - 6.5, TERM[1] - 7.5]], 1.6); s.shot({ p: [TERM[0] + 2, 3.2, TERM[1] + 2], l: [TERM[0] + 9, 5.6, TERM[1]], f: 40 }, { p: [TERM[0] + 3.4, 4.2, TERM[1] + 1], l: [TERM[0] + 9, 5.7, TERM[1]], f: 34 }, 5.5, { cut: true }); await s.wait(1.4); L.flap('RABAT', 'DELAYED'); await s.wait(0.6); await s.lines('They stroll off. One line on the board flips from ON TIME to DELAYED.'); L.flap('VANCOUVER', 'BOARDING'); });
    s.goal('Gate 4: Vancouver, boarding', [TERM[0] + 18, 0, TERM[1]]); await s.reach([TERM[0] + 17.5, 0, TERM[1]], 4.5); g.audio.sfx('chime'); await g.fadeTo(1, 1); g.control(false); g.goalPos = null; s.goal(null);
    s.music('ottawa', { level: 0.35, soft: true }); g.audio.amb({ wind: 0.5 }); g.cam.shot({ p: [-900, 620, 500], l: [600, 560, -700], f: 46 }, { p: [-700, 620, 380], l: [600, 566, -700], f: 44 }, 40, { cut: true, sway: 0.4 }); await g.fadeTo(0, 1.4); await s.lines('Somewhere over the prairies, a landing card. The last question is in Atlas\u2019s handwriting.'); g.control(false);
    const c0 = await s.choice('What kind of traveller are you?', ['I go for the water', 'I go for the road', 'I go for the table']); s.flags.style = ['water', 'road', 'table'][c0]; await s.lines(['You tick the water. In the margin, already written: \u201cSalt air will suit you.\u201d', 'You tick the road. In the margin, already written: \u201cThen you will find the sharper angles.\u201d', 'You tick the table. In the margin, already written: \u201cWise. Tea steadies everything.\u201d'][c0] + '\nHe has filled in the same margin for all three.'); g.control(false); await g.fadeTo(1, 1);
  } };
export default [home, town];

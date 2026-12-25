// Chapter 3: Amsterdam. Empty hooks, seven bridges, and somebody with a very fast bicycle.
import { SHOP, LOCK, c1, c2 } from '../levels/amsterdam.js';
import { K } from '../levels/kit.js';
import { bridges } from '../play/bridges.js';
import { bikeRace, Rider } from '../play/bikerace.js';

const ams = {
  id: 'c3_ams', ch: 3, level: 'amsterdam', async run(s) {
    const g = s.g, me = s.me, st = s.st, L = s.L; const q = new URLSearchParams(location.search).get('at'); const sz = c1(SHOP[0]); const shop = st.npc('shopkeeper', [SHOP[0] + 0.4, 0, sz + 16.6], { ry: Math.PI, pose: 'folded' }); const racer = st.npc('racer', [LOCK[0] - 2, 0, c2(LOCK[0]) - 8.4], { ry: -1.5 }); s.cast({ shopkeeper: shop, racer }); s.music('canals', { level: 0.9 }); const bike = K.bike(st, [SHOP[0] + 5.2, 0, sz + 15.4], 1.8, '#1c1c20', true);
    if (!q) {
      await s.cine(async () => { me.place(-50, 0, c1(-50) + 9.6, -1.6); g.fadeTo(0, 1.6); s.title('Amsterdam', 'Spring 2025'); s.shot({ p: [-8, 15, c1(-8) - 3], l: [-60, 0, 26], f: 46 }, { p: [-16, 9, c1(-16) - 1], l: [-64, 1, 32], f: 44 }, 8, { cut: true, e: 'io' }); await s.wait(3.8); await s.lines('Amsterdam. Bike bells from every direction.\nThere is a gap on your fridge the size of this city, and somebody has already been to look for it.'); });
      await s.meet(shop, 'Talk', 'Find a magnet in Amsterdam', 'The souvenir shop'); await s.cine(async () => { s.shot({ p: [SHOP[0] - 1.6, 1.6, sz + 13.6], l: [SHOP[0] + 3.4, 1.3, sz + 18], f: 42 }, { p: [SHOP[0] - 0.8, 1.5, sz + 14], l: [SHOP[0] + 3.6, 1.2, sz + 18], f: 38 }, 7, { cut: true }); await s.lines('Every rack is empty. Just hooks, and a tag on the last one. \u201cSOLD. C.\u201d'); await s.talk(shop, `shopkeeper: Empty racks! A man in a linen suit bought every magnet in town last week.
        shopkeeper: Didn't even ask what the canal was called. Just checked a list.
        me: There's always one more. Someone always keeps one.
        shopkeeper: The Canal Racer might. She keeps everything. She'll be down at the lock.
        me: How do I find the lock?
        shopkeeper: Cross all seven bridges. Once each. They go up behind you, so no changing your mind.
        shopkeeper{smile}: Take my bicycle. Mind the red lane. The red lane is not for you, but mind it.`); });
      await s.meetAt([SHOP[0] + 5.2, 0.9, sz + 15.4], 'Get on', 'Borrow the bicycle', { r: 2.2, h: 0.3 }); me.mount(bike); me.place(SHOP[0] + 5.2, 0, sz + 13.4, 1.7); g.cam.behind(1.7); } else { me.mount(bike); me.place(-54, 0, c1(-54) + 9, 1.7); g.fadeTo(0, 0.4); g.control(true); }
    if (q !== 'race') { s.tip(['up', 'Pedal'], ['dash', 'Pedal harder'], ['jump', 'Hop']); s.wait(8).then(() => s.tip(null), () => {}); s.goal('Cross every bridge exactly once', null, 'They go up behind you'); const tries = await bridges(s); s.goal(null); s.flags.euler = tries; await s.lines(tries === 0 ? 'The last drawbridge rises behind you. First try. Somewhere, a dead Swiss mathematician nods.' : 'The last drawbridge rises behind you. Somewhere by the lock, a bicycle bell rings.'); }
    await s.go('The lock', [LOCK[0] - 5, 0, c2(LOCK[0]) - 8.4], 4.4); if (me.mode === 'bike') me.dismount(); await s.meet(racer, 'Talk', 'Find the Canal Racer'); await s.talk(racer, `racer: *TRING TRING!* Red lane is MY lane.
      me: It's a public...
      racer: You have the shopkeeper's bicycle. That bicycle has not gone above nine kilometres an hour since the guilder.
      me: I'm looking for a magnet. Amsterdam. The last one.
      racer{smile}: Beat me to the souvenir shop and we'll talk about what is in my saddlebag.`);
    await g.fadeTo(1, 0.4); for (const b of L.bridges) { b.raise(false, true); b.used = false; b.k = 0; b.pose(); } const H = -Math.PI / 2; const d = (x) => [x, c2(x) - 9], bk = (x) => [x, c2(x) + 9], a = (x) => [x, c1(x) + 9], cc = (x) => [x, c1(x) - 9]; const Y = L.bridges; const across = (b, s0) => [b.at(s0 * 6.4), b.at(-s0 * 6.4)];
    const gates = [d(24), d(-14), ...across(Y[4], -1).slice(1), bk(-24), [-8.6, -26], Y[3].at(7.4), [9, 2], cc(20), Y[2].at(8), a(14), a(-22), a(-56)]; const line = [d(40), d(10), d(-20), d(-36), Y[4].at(-7.5), Y[4].at(7.5), bk(-36), bk(-20), [-9.5, -27], [-9, -16], Y[3].at(-6.4), Y[3].at(6.4), [9.4, -2], [10, 8], cc(20), cc(30), Y[2].at(-7.4), Y[2].at(7.4), a(28), a(10), a(-22), a(-58)];
    const r = await bikeRace(s, racer, { start: [[LOCK[0] - 8, c2(LOCK[0] - 8) - 8.2], [LOCK[0] - 7, c2(LOCK[0] - 7) - 10]], heading: H, bike, pts: gates, line, speed: 10.4, label: 'Beat her to the shop', lines: ['racer: Keep up! Nobody brakes for a tram here!', 'racer: On your left! On your OTHER left!', 'racer: Bridge! Duck! Just kidding. Maybe duck.'] });
    r.R.on = false; await g.fadeTo(1, 0.3); r.R.off(); me.dismount(); me.place(-58, 0, c1(-58) + 9.4, 2.4); racer.at(-56.6, 0, c1(-56.6) + 10.6, -2.2); r.R.bike.root.position.set(-55.2, 0, c1(-55) + 9.6); g.cam.follow(0); g.cam.behind(1); g.fadeTo(0, 0.4); await s.talk(racer, r.won ? `racer: Clean line, no wobble.
      racer: On THAT bicycle. I am going to have to lie down in the red lane for a minute.` : `racer: Second. On THAT bicycle. Second is a miracle. I am giving it to you for the miracle.`); await s.talk(racer, `racer: That linen guy cleaned out my favourite shop too. Forty years of magnets. He asked for a receipt.
      racer: Last Amsterdam magnet in the city. Kept it in my saddlebag. Yours.`); s.magnet('amsterdam', 'Amsterdam', 'Seven bridges, once each, and one racer behind you.'); await s.wait(2.2); await s.talk(racer, `me: His name's the Collector. He took seven off my fridge. I'm going to Monaco to get them back.
      racer: You need a getaway rider? You need a getaway rider.
      racer: I'll ride south ahead. Find me at the harbour when you need a fast exit.
      racer{smile}: And talk to the regular at the caf\u00e9 in Paris. Nobody steals anything properly without the regular.`); await s.memory('Getaway rider', 'racer', { p: [racer.pos.x - 2.2, 1.5, racer.pos.z - 2.8], l: [racer.pos.x - 0.6, 1.25, racer.pos.z - 0.2], f: 32 }); racer.hide(false); const out = new Rider(s, racer, [[racer.pos.x, racer.pos.z], a(-40), a(-10), a(30), a(80)], { speed: 11, c: '#e2742a' }); r.R.bike.root.visible = false; out.on = true; g.audio.sfx('bell'); await s.wait(2.6); await g.fadeTo(1, 1);
  } };
export default ams;

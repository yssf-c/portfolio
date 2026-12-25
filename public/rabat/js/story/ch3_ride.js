// Chapter 3, the end: nobody is chasing you.
import { Y, PINK } from '../levels/riviera.js';
import { K, THREE } from '../levels/kit.js';
import { Rider } from '../play/bikerace.js';

const ride = {
  id: 'c3_ride', ch: 3, level: 'riviera', opt: { time: 'pink', guards: false, at: [-150, 2.2, -1.6, 1.57] }, async run(s) {
    const g = s.g, me = s.me, st = s.st; const racer = st.npc('racer', [-148.4, Y, -1.8], { ry: 1.57 }); s.cast({ racer }); s.music('canals', { level: 1 }); const bike = K.bike(st, [-150, Y, -1.4], 1.57, '#f07818', true); const cols = ['#c8483c', '#2f62b8', '#e8b83a', '#3f8a7a', '#7b5ea8', '#f4f1ea', '#d97a3a'];
    st.tick(() => { for (let i = 0; i < 2; i++) g.fx.emit({ x: me.pos.x + 10 + Math.random() * 40, y: Y + 1 + Math.random() * 9, z: me.pos.z - 14 + Math.random() * 40, vx: -3 - Math.random() * 3, vy: 0.2, vz: -1.2 - Math.random(), s: 0.17, s1: 0.17, life: 5, a: 1, type: 6, color: cols[Math.floor(Math.random() * 7)], grav: 0.004, wob: 1.6, vr: 2.4 }); });
    await s.cine(async () => { me.place(-151.6, Y, -1.0, 1.4); g.fadeTo(0, 1.6); s.title('The Promenade', 'The next evening'); s.shot({ p: [-146.4, Y + 1.7, 1.6], l: [-150.4, Y + 1.2, -1.6], f: 44 }, { p: [-147, Y + 1.7, 1.4], l: [-150.4, Y + 1.2, -1.6], f: 42 }, 8, { cut: true }); await s.wait(3); await s.lines(`Seven warm magnets rattle in your pocket.
      racer: *TRING!* There you are. Hop on!
      me: How did you get from Amsterdam to here?
      racer: How do you think?
      racer{smile}: Sea breeze is blowing the whole collection back to the shops. You want to see it from the front.`); });
    racer.hide(); const rb = K.bike(st, [-147, Y, -2.2], 1.57, '#1c1c20', false); void rb; me.mount(bike); me.place(-150, Y, -0.8, 1.57); g.cam.behind(1.57); racer.hide(false); let R = null; try { R = new Rider(s, racer, Array.from({ length: 22 }, (_, i) => [-146 + i * 9.4, -2.0 + Math.sin(i * 0.8) * 0.5]), { c: '#1c1c20', speed: 8.4 }); R.on = true; } catch (e) { void e; } if (rb.root) rb.root.visible = false;
    s.goal('Ride', null, 'Nobody is chasing you'); s.tip(['up', 'Ride'], ['jump', 'Ring, sort of']); g._goal = { x: 54, y: Y, z: -1.4 }; s.reach([-90, Y, -1.4], 9).then(() => s.bark('racer: No race today.\nme: You sure?\nracer: ...Ask me again at the lights.'), () => {}); s.reach([-20, Y, -1.4], 9).then(() => s.bark('Dusk turns the Promenade pink. One last bell ring along the water.'), () => {}); await s.reach([48, Y, -1.4], 7); s.goal(null); s.tip(null); g._goal = null; me.bk.v *= 0.3; g.playing = false; await s.wait(0.8); me.dismount(); if (R) { R.on = false; R.off?.(); } racer.hide(false); racer.at(me.pos.x + 1.6, Y, me.pos.z + 0.2, -1.57);
    await s.cine(async () => { s.shot({ p: [me.pos.x - 3, Y + 1.5, me.pos.z - 2.6], l: [me.pos.x + 1.6, Y + 1.5, me.pos.z + 3], f: 48 }, { p: [me.pos.x - 3.4, Y + 1.6, me.pos.z - 2.9], l: [me.pos.x + 1.6, Y + 1.6, me.pos.z + 4], f: 50 }, 9, { cut: true }); await s.lines(`racer: So that's it? All seven?
      me: All seven. And four new ones.
      racer: And no list.
      me: There was a list?
      racer{smile}: Seven magnets, one fridge, zero list. Tot ziens, tourist!`); g.audio.sfx('bell'); await s.memory('Zero list', 'promenade', { p: [me.pos.x - 2.2, Y + 1.3, me.pos.z - 2.4], l: [me.pos.x + 1.2, Y + 1.5, me.pos.z + 2], f: 46 }); racer.walk([[me.pos.x - 24, -2.4]], 4); await s.wait(1.4); s.shot({ p: [me.pos.x + 2.4, Y + 1.5, me.pos.z - 5], l: [me.pos.x - 1, Y + 1.6, me.pos.z + 20], f: 46 }, { p: [me.pos.x + 2.4, Y + 5, me.pos.z - 9], l: [me.pos.x - 4, Y + 3, me.pos.z + 30], f: 46 }, 9, { cut: true, e: 'io' }); me.face([me.pos.x, 0, me.pos.z + 10]); await s.lines('The sea takes the last of the light and doesn\u2019t give a receipt.\nme: Okay.\nme: Spain.'); await s.wait(1.6); }); await g.fadeTo(1, 1.4); void THREE; void PINK;
  } };
export default ride;

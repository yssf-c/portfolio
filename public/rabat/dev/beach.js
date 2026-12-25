import * as THREE from 'three';
import { Gfx } from '../js/gfx/gfx.js'; import { World } from '../js/gfx/world.js'; import { Terrain } from '../js/gfx/terrain.js'; import { makeGrass } from '../js/gfx/grass.js'; import { Water } from '../js/gfx/water.js'; import { plant } from '../js/gfx/foliage.js'; import { Build } from '../js/gfx/build.js'; import { G } from '../js/gfx/globals.js'; import { fbm, noise2, smooth, rng, lerp } from '../js/core/math.js';
export default async function (canvas, q) {
  const t0 = performance.now(); const gfx = new Gfx(canvas, q.get('q') || 'high'); gfx.auto = false; const w = new World(gfx); window.w = w; window.gfx = gfx; window.G = G;
  const H = (x, z) => { const shore = 20 + 8 * noise2(z * 0.012, 3) ; const d = x - shore; let y = d < 0 ? d * 0.055 : d * 0.03; y += smooth(20, 60, d) * (3 + 6 * fbm(x * 0.02, z * 0.02, 4)); y += smooth(80, 260, d) * 60 * (0.6 + fbm(x * 0.006, z * 0.006, 5)); y += 0.12 * fbm(x * 0.1, z * 0.1, 3); return Math.max(y, -14); };
  const T = new Terrain({ size: 280, res: 256, height: H, far: 6, farRes: 90, layers: [{ pat: 'felt', a: '#4d5a2c', b: '#3f4a26', scale: 0.1 }, { pat: 'sand', a: '#c9b48c', b: '#b39d78', rough: 0.95 }, { pat: 'sand', a: '#8a7a60', b: '#7a6a54', rough: 0.35 }], rock: { pat: 'rock', a: '#6f6a62', b: '#5a564f' }, paint: (x, z, y) => [smooth(2.6, 1.6, y + noise2(x * 0.2, z * 0.2) * 0.5), smooth(0.45, 0.15, y), 0, 0], trail: 1, trailColor: '#a89a86' });
  T.group.userData.static = true; T.group.children.forEach((c) => (c.userData.static = true)); w.scene.add(T.group);
  w.addWater(new Water({ terrain: T, waves: [[0.1, 0.34, 26, 0.9], [0.32, 0.18, 14, 0.9], [-0.25, 0.12, 9, 0.8], [0.6, 0.05, 4.2, 0.7]], shallow: '#5fae9f', deep: '#0d3b4c' }));
  w.scene.add(makeGrass(T, { density: (x, z, y) => [smooth(1.9, 3.2, y), 0.6 + 0.4 * noise2(x * 0.05, z * 0.05), smooth(4, 2, y) * 0.8, 0.4], q: gfx.q.grass }));
  const R = rng(4); const spots = []; for (let i = 0; i < 900; i++) { const x = R.range(48, 135), z = R.range(-130, 130); if (R() > smooth(46, 70, x)) continue; spots.push({ x, z, y: T.at(x, z), s: R.range(0.7, 1.35) }); } const tr = plant('conifer', { h: 21, r: 3.6 }, spots, {}); w.scene.add(tr);
  const f = []; for (let i = 0; i < 260; i++) { const x = R.range(44, 110), z = R.range(-60, 60); f.push({ x, z, y: T.at(x, z), s: R.range(0.7, 1.5) }); } w.scene.add(plant('fern', {}, f, { cast: false }));
  const b = new Build(3); for (let i = 0; i < 26; i++) { const x = R.range(-14, 34), z = R.range(-60, 60); b.rock([R.range(0.6, 2.6), R.range(0.5, 2.8), R.range(0.6, 2.4)], { at: [x, T.at(x, z) + 0.1, z], color: '#5d5a55', ry: R() * 6 }); }
  b.at([30, T.at(30, 6), 6], () => { b.with({ color: '#b08a5c', pat: 'boardsV' }, () => { b.box(5, 3, 4); b.gable(5, 1.7, 4, { at: [0, 3, 0], color: '#5a4a40', pat: 'shingle', wall: '#a07c50', wallPat: 'boardsV' }); }); b.box(1.2, 1.2, 0.1, { at: [1.2, 1.1, 2.0], color: '#33404a', pat: 'window', rough: 0.1, glow: 2 }); });
  const m = b.mesh(); m.userData.static = true; w.scene.add(m);
  const presets = {
    day: [{ sunAz: 3.6, sunEl: 0.75, sun: '#fff2dc', sunInt: 3.6, haze: 0.0009, clouds: 0.5, fogH: 0.0015, sky: { cover: 0.5, cirrus: 0.4 } }, {}],
    gold: [{ sunAz: 3.35, sunEl: 0.11, sun: '#ff9a52', sunInt: 3.4, haze: 0.0011, fogH: 0.003, fogFall: 0.12, sky: { art: 0.8, rayleigh: 1, mie: 0.5, horizon: '#f29a5e', zenith: '#4a5f9c', cover: 0.46, cirrus: 0.8, cloudLight: 0.8, cloudDark: '#6a5f86', cloudCol: '#ffe2c8', exposure: 0.8 } }, { vol: 0.8, exposure: 0.95 }],
    night: [{ sunAz: 0.8, sunEl: 0.6, sun: '#9db8ff', sunInt: 0.35, haze: 0.001, stars: 1, moon: 1, disc: 0, amb: 1.2, sky: { rayleigh: 0, mie: 0, night: '#0a1428', cover: 0.15, cloudLight: 0.12, cloudDark: '#0d1420', cirrus: 0 } }, { exposure: 1.5 }],
  }; const P = presets[q.get('e') || 'day']; await w.setEnv(...P); w.bakeFar(150);
  const cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.15, 4000); const c = (q.get('c') || '14,3.2,22,30,3,-6').split(',').map(Number); cam.position.set(c[0], c[1], c[2]); cam.lookAt(c[3], c[4], c[5]); cam.updateMatrixWorld();
  console.log('build', performance.now() - t0); let n = 0; const foc = new THREE.Vector3(c[0], 1, c[2]); let last = performance.now(); window.fts = [];
  const loop = () => { const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now; fts.push(dt * 1000); G.uTime.value += dt; w.update(dt, foc, cam); gfx.draw(w, cam); if (++n < 400) requestAnimationFrame(loop); }; loop();
}

import * as THREE from 'three';
// One set of uniform objects shared by reference across every material.
const blackTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blackTex.needsUpdate = true;
export const G = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.3).normalize() }, uSunCol: { value: new THREE.Color(1, 1, 1) },
  uCam: { value: new THREE.Vector3() }, uSky: { value: blackTex }, uSkyGain: { value: 1 },
  uFog: { value: new THREE.Vector4(0.0006, 0.05, 0, 10) }, uFog2: { value: new THREE.Vector4(0, 1, 1, 4) }, uFogTint: { value: new THREE.Color(1, 1, 1) },
  uFarMap: { value: blackTex }, uFarMat: { value: new THREE.Matrix4() }, uFarInfo: { value: new THREE.Vector4(0, 0, 0, 40) },
  uCloudSh: { value: new THREE.Vector4(0, 0.006, 0.006, 0.003) },
  uPL: { value: Array.from({ length: 24 }, () => new THREE.Vector4(0, -999, 0, 1)) }, uPC: { value: Array.from({ length: 24 }, () => new THREE.Vector4()) }, uPN: { value: 0 },
  // rain wetness, snow cover, wind strength, night window glow
  uWeather: { value: new THREE.Vector4(0, 0, 1, 0) },
  // a dry, snowless box (x0, z0, x1, z1) for rooms with weather outside
  uIn: { value: new THREE.Vector4(0, 0, 0, 0) },
  uWindDir: { value: new THREE.Vector2(0.8, 0.6) },
  uTrail: { value: blackTex }, uTrailRect: { value: new THREE.Vector4(0, 0, 1, 0) },
  // tree detail: 1 normally, 0 while the level-wide shadow map is drawn
  uLodK: { value: 1 },
  uHero: { value: new THREE.Vector4(0, -999, 0, 0.6) },
};
export const pick = (...names) => Object.fromEntries(names.map((n) => [n, G[n]]));
export const COMMON = ['uTime', 'uSunDir', 'uSunCol', 'uCam', 'uSky', 'uSkyGain', 'uFog', 'uFog2', 'uFogTint', 'uFarMap', 'uFarMat', 'uFarInfo', 'uCloudSh', 'uPL', 'uPC', 'uPN', 'uWeather', 'uIn'];
export const commonUniforms = () => pick(...COMMON);

/** Small unshadowed lamps (lanterns, bonfires, windows): cheap, 24 at most, nearest win. */
export const lamps = {
  list: [],
  add(x, y, z, r, color, k = 1, flicker = 0) { const l = { p: new THREE.Vector3(x, y, z), r, c: new THREE.Color(color), k, flicker, on: true, seed: this.list.length * 7.13 }; this.list.push(l); return l; },
  clear() { this.list.length = 0; },
  update(cam, t) {
    const live = this.list.filter((l) => l.on && l.k > 0.001);
    if (live.length > 24) { for (const l of live) l._d = l.p.distanceToSquared(cam) / (l.r * l.r); live.sort((a, b) => a._d - b._d); live.length = 24; }
    G.uPN.value = live.length;
    live.forEach((l, i) => {
      const f = l.flicker ? 1 - l.flicker * (0.5 + 0.5 * Math.sin(t * 11 + l.seed) * Math.sin(t * 7.3 + l.seed * 2) + 0.3 * Math.sin(t * 23 + l.seed)) : 1;
      G.uPL.value[i].set(l.p.x, l.p.y, l.p.z, l.r); G.uPC.value[i].set(l.c.r * l.k * f, l.c.g * l.k * f, l.c.b * l.k * f, 1);
    });
  },
};

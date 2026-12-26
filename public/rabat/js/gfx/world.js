// A world = scene + sun + sky + look. Levels build into it; the engine draws it.
import * as THREE from 'three';
import { G, lamps } from './globals.js';
import { LOOK } from './pipeline.js';
import { SKY_DEFAULT } from './sky.js';
import { lerp, clamp } from '../core/math.js';

export const ENV = { sunAz: 0.6, sunEl: 0.7, sun: '#fff1dc', sunInt: 3.2, amb: 1, skyGain: 1, haze: 0.0006, hazeStart: 12, fogH: 0, fogFall: 0.08, fogY: 0, fogMax: 0.98, fogTint: '#ffffff', fogBlur: 4, glow: 1, wet: 0, snow: 0, wind: 1, night: 0, windAng: 0.6, clouds: 0, stars: 0, moon: 0, disc: 1, aurora: 0 };
const isCol = (v) => typeof v === 'string' && v[0] === '#'; const ca = new THREE.Color(), cb = new THREE.Color();
const mixv = (a, b, t) => (isCol(a) && isCol(b) ? '#' + ca.set(a).lerp(cb.set(b), t).getHexString() : typeof a === 'number' && typeof b === 'number' ? lerp(a, b, t) : b);

export class World {
  constructor(gfx) {
    this.gfx = gfx; this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.env = { ...ENV }; this.look = LOOK(); this.skyP = { ...SKY_DEFAULT };
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; const q = gfx.q; this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.035; this.sun.shadow.radius = 2.2; this.shadowR = 34; this.scene.add(this.sun, this.sun.target);
    this.scene.add(gfx.sky.dome); gfx.sky.target = this.scene; this.scene.environment = gfx.sky.env?.texture || null; this.tween = null; this.water = null; this.waters = []; this.lods = []; lamps.clear(); G.uIn.value.set(0, 0, 0, 0); this.apply();
  }
  /** Apply env values at once. */
  apply() {
    const e = this.env; const d = G.uSunDir.value.set(Math.cos(e.sunEl) * Math.cos(e.sunAz), Math.sin(e.sunEl), Math.cos(e.sunEl) * Math.sin(e.sunAz)); this.sunDir = d; this.sun.color.set(e.sun); this.sun.intensity = e.sunInt; G.uSunCol.value.set(e.sun).multiplyScalar(e.sunInt); G.uSkyGain.value = e.skyGain; this.scene.environmentIntensity = e.amb * e.skyGain;
    /* clear air: thin haze is thinned further, real fog is left alone */ const hz = e.haze < 0.0035 ? e.haze * lerp(0.34, 1, (e.haze / 0.0035) ** 2) : e.haze; G.uFog.value.set(hz, e.fogFall, e.fogY, e.hazeStart); G.uFog2.value.set(e.fogH < 0.012 ? e.fogH * 0.42 : e.fogH, e.glow * 0.5, e.fogMax, e.fogBlur); G.uFogTint.value.set(e.fogTint); G.uWeather.value.set(e.wet, e.snow, e.wind, e.night); G.uWindDir.value.set(Math.cos(e.windAng), Math.sin(e.windAng)); G.uCloudSh.value.x = e.clouds;
    const u = this.gfx.sky.dome.material.uniforms; u.uStars.value = e.stars; u.uMoon.value = e.moon; u.uDisc.value = e.disc; u.uAurora.value = e.aurora;
  }
  async setEnv(env = {}, look = {}) { const { sky, ...e } = env; Object.assign(this.env, e); Object.assign(this.look, look); this.skyP = { ...SKY_DEFAULT, sunAz: this.env.sunAz, sunEl: this.env.sunEl, sun: this.env.sun, ...sky }; this.apply(); await this.gfx.sky.bake(this.skyP); this.scene.environment = this.gfx.sky.env.texture; }
  /** Drift to another time of day over `sec` seconds. */
  async toEnv(env = {}, look = {}, sec = 6) {
    const { sky, ...e } = env; const from = { ...this.env }, to = { ...this.env, ...e }; const lf = {}, lt = {}; for (const k in look) { lf[k] = this.look[k]; lt[k] = look[k]; }
    this.tween = { t: 0, sec, from, to, lf, lt }; const p = new Promise((ok) => { this.tween.done = ok; }); this.skyP = { ...this.skyP, sunAz: to.sunAz, sunEl: to.sunEl, sun: to.sun, ...sky }; const b = this.gfx.sky.bake(this.skyP, { fade: Math.max(0.6, sec * 0.75) }); await Promise.all([p, b]); this.scene.environment = this.gfx.sky.env.texture; this.bakeFar();
  }
  addWater(w) { this.waters.push(w); this.water ||= w; this.scene.add(w.mesh); return w; }
  /** Render everything marked static into one level-wide shadow map. */
  bakeFar(r = this.farR || 0, cx = this.farC?.x || 0, cz = this.farC?.z || 0, cy = 0) {
    if (!r) { G.uFarInfo.value.x = 0; return; } this.farR = r; this.farC = { x: cx, z: cz }; const S = this.gfx.q.far; if (!this.farRT) { this.farRT = new THREE.WebGLRenderTarget(S, S, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.farRT.depthTexture = new THREE.DepthTexture(S, S, THREE.FloatType); this.farRT.depthTexture.minFilter = this.farRT.depthTexture.magFilter = THREE.NearestFilter; }
    const cam = new THREE.OrthographicCamera(-r, r, r, -r, 1, r * 6); const d = this.sunDir; cam.position.set(cx + d.x * r * 3, cy + d.y * r * 3, cz + d.z * r * 3); cam.up.set(0, 1, 0); cam.lookAt(cx, cy, cz); cam.updateMatrixWorld(); const re = this.gfx.renderer; const dep = (this.depMat ||= new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
    const vis = []; const swap = []; this.scene.traverse((o) => { if (!o.isMesh) return; const ok = o.userData.static || o.parent?.userData.static; if (!ok || !o.castShadow) { if (o.visible) { vis.push(o); o.visible = false; } } else { swap.push([o, o.material]); o.material = o.customDepthMaterial || dep; } });
    const old = re.getRenderTarget(); const au = re.shadowMap.autoUpdate; re.shadowMap.autoUpdate = false; G.uLodK.value = 0; const hid = []; const shown = []; for (const l of this.lods) { for (const o of l.near) if (o.visible) { o.visible = false; hid.push(o); } for (const o of l.low) if (!o.visible && o.castShadow) { o.visible = true; shown.push(o); } } re.setRenderTarget(this.farRT); re.clear(); re.render(this.scene, cam); G.uLodK.value = 1; for (const o of hid) o.visible = true; for (const o of shown) o.visible = false; re.setRenderTarget(old); re.shadowMap.autoUpdate = au; for (const [o, m] of swap) o.material = m; for (const o of vis) o.visible = true;
    G.uFarMap.value = this.farRT.depthTexture; G.uFarMat.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); G.uFarInfo.value.set(1, 1.2 / S, 0.0022 * (120 / r) ** 0.5, this.shadowR);
  }
  update(dt, focus, cam) {
    if (this.tween) { const w = this.tween; w.t = Math.min(1, w.t + dt / w.sec); const k = w.t * w.t * (3 - 2 * w.t); for (const n in w.to) this.env[n] = mixv(w.from[n], w.to[n], k); for (const n in w.lt) this.look[n] = mixv(w.lf[n], w.lt[n], k); this.apply(); if (w.t >= 1) { this.tween = null; w.done(); } }
    // near shadow box: follows the action, snapped to texels so edges never crawl
    const R = this.shadowR, d = this.sunDir; const s = this.sun.shadow; const c = s.camera; if (c.right !== R) { c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 260; c.updateProjectionMatrix(); G.uFarInfo.value.w = R; }
    const f = (this._f ||= new THREE.Vector3()); const look = cam.getWorldDirection((this._d ||= new THREE.Vector3())); f.copy(focus); f.x += look.x * R * 0.45; f.z += look.z * R * 0.45; const z = this._z ||= new THREE.Vector3(), x = this._x ||= new THREE.Vector3(), y = this._y ||= new THREE.Vector3(); z.copy(d); x.set(0, 1, 0).cross(z).normalize(); y.crossVectors(z, x); const tx = (2 * R) / s.mapSize.x; const a = Math.round(f.dot(x) / tx) * tx, b = Math.round(f.dot(y) / tx) * tx, e = f.dot(z); f.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, e); this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(d, 130); this.sun.target.updateMatrixWorld(); this.sun.updateMatrixWorld();
    for (const l of this.lods) { const on = l.c.distanceTo(cam.position) - l.r < l.d; for (const o of l.near) o.visible = on; for (const o of l.low) o.visible = !on; }
    lamps.update(cam.position, G.uTime.value); for (const w of this.waters) w.update(cam);
  }
  dispose() { this.scene.traverse((o) => { if (o === this.gfx.sky.dome) return; if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); this.scene.remove(this.gfx.sky.dome); this.farRT?.depthTexture.dispose(); this.farRT?.dispose(); this.sun.shadow.map?.dispose(); for (const w of this.waters) { w.mat.dispose(); w.rt?.dispose(); } lamps.clear(); G.uFarInfo.value.x = 0; }
}
export { clamp };

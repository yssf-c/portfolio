// Renderer owner: quality tiers, adaptive resolution, one draw() per frame.
import * as THREE from 'three';
import { Pipeline } from './pipeline.js';
import { Sky } from './sky.js';
import { G } from './globals.js';
import { loadSurfaces } from './tex.js';
import { clamp } from '../core/math.js';

export const TIERS = {
  low: { name: 'low', lod: 14, sky: 3072, tex: 512, ss: 0.85, cap: 1100000, shadow: 1024, far: 1024, msaa: 2, ao: false, vol: false, grass: 0.35, mirror: false, trees: 0.6 },
  medium: { name: 'medium', lod: 26, sky: 4096, tex: 512, ss: 1, cap: 2400000, shadow: 2048, far: 2048, msaa: 2, ao: true, vol: true, grass: 0.65, mirror: true, trees: 0.85 },
  high: { name: 'high', lod: 40, sky: 6144, tex: 1024, ss: 1.5, cap: 5200000, shadow: 2048, far: 2048, msaa: 4, ao: true, vol: true, grass: 1, mirror: true, trees: 1 },
  ultra: { name: 'ultra', lod: 75, sky: 8192, tex: 1024, ss: 2, cap: 9000000, shadow: 4096, far: 4096, msaa: 4, ao: true, vol: true, grass: 1.4, mirror: true, trees: 1 },
};

export class Gfx {
  constructor(canvas, tier = 'high') {
    this.q = TIERS[tier] || TIERS.high; const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.setPixelRatio(1); r.info.autoReset = false; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.pipe = new Pipeline(r); this.pipe.opts.msaa = this.q.msaa; this.pipe.opts.ao = this.q.ao; this.pipe.opts.vol = this.q.vol; this.sky = new Sky(r, this.q.sky); this.surfaces = loadSurfaces(r, this.q.tex, (k) => { this.surfK = k; }); this.adapt = 1; this.ft = 16; this.auto = true; this.resize();
  }
  /** The canvas always matches the screen; `scale` is how much finer (or coarser) we draw than that. */
  resize() {
    const w = innerWidth, h = innerHeight, q = this.q; let d = Math.min(devicePixelRatio || 1, 2); d = Math.min(d, Math.sqrt((3840 * 2160) / (w * h))); const ow = Math.round(w * d), oh = Math.round(h * d), px = ow * oh; this.w = w; this.h = h;
    this.maxS = Math.min(q.ss, Math.sqrt(q.cap / px)); this.minS = Math.min(0.55, this.maxS); this.scale = clamp(this.scale ?? 1, this.minS, this.maxS);
    if (this.renderer.domElement.width !== ow || this.renderer.domElement.height !== oh) this.renderer.setSize(ow, oh, false); this.pipe.resize(ow * this.scale, oh * this.scale, ow, oh); this.adapt = this.scale;
  }
  /** Time the graphics card itself, so spare power goes into a finer picture and a slow one gets relief. */
  _time() {
    const gl = this.renderer.getContext(); if (this._tx === undefined) this._tx = gl.getExtension('EXT_disjoint_timer_query_webgl2'); const x = this._tx; if (!x) return null; this._qs ||= [];
    while (this._qs.length && gl.getQueryParameter(this._qs[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this._qs.shift(); if (!gl.getParameter(x.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; if (ms > 0.2 && ms < 200) this.gpu = this.gpu ? this.gpu + (ms - this.gpu) * 0.12 : ms; } gl.deleteQuery(q); }
    if (this._qs.length > 3) return null; const q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q); return () => { gl.endQuery(x.TIME_ELAPSED_EXT); this._qs.push(q); };
  }
  tune(dt) {
    this.ft += (dt * 1000 - this.ft) * 0.05; if (!this.auto) return; this._t = (this._t || 0) + dt; if (this._t < 1) return; let s = this.scale; const goal = 12.2;
    if (this.gpu) { const k = Math.sqrt(goal / this.gpu); if (this.gpu > 14.6 || this.ft > 20) s *= Math.max(0.8, Math.min(0.95, k)); else if (k > 1.09 && this.ft < 18 && this._t > (this._up || 2)) s *= Math.min(1.15, k * 0.98); }
    else if (this.ft > 20) { if (s > 1) this._lid = s * 0.9; s *= 0.9; } else if (this.ft < 17.4 && this._t > 3) s *= 1.08;
    s = clamp(Math.round(s * 20) / 20, this.minS, Math.min(this.maxS, this._lid || 9)); if (s !== this.scale) { this._up = s < this.scale ? 8 : 2; this.scale = s; this._t = 0; this.gpu = 0; this.resize(); }
  }
  /** Draw one of each material by itself, a frame apart, so new shaders build without freezing the loading screen. */
  async precompile(scene, cam) {
    const r = this.renderer, all = [], one = new Map(), did = (this._did ||= new Set()); scene.traverse((o) => { if (!(o.isMesh || o.isPoints || o.isLine) || !o.visible) return; all.push(o); if (Array.isArray(o.material)) return; const id = (o.material.customProgramCacheKey?.() || '') + o.material.type + o.material.side + (o.isInstancedMesh ? (o.instanceColor ? 'c' : 'i') : '') + (o.receiveShadow ? 's' : '') + (o.material.map ? 'm' : '') + (o.material.isShaderMaterial ? o.material.uuid : ''); if (!did.has(id)) one.set(id, o); });
    if (one.size > 2) { for (const o of all) o.visible = false; const old = r.getRenderTarget(); for (const [id, o] of one) { const f = o.frustumCulled; o.visible = true; o.frustumCulled = false; r.setRenderTarget(this.pipe.main); try { r.render(scene, cam); } catch { /* the real draw will say */ } o.visible = false; o.frustumCulled = f; did.add(id); await new Promise((k) => requestAnimationFrame(() => setTimeout(k))); } r.setRenderTarget(old); for (const o of all) o.visible = true; }
  }
  draw(world, cam, target = null) { const end = this._time(); const r = this.renderer; r.info.reset(); G.uCam.value.copy(cam.position); if (this.q.mirror) for (const w of world.waters) if (w.reflect && w.mesh.visible) w.mirror(r, world.scene, cam, this.pipe.w, this.pipe.h); this.pipe.render(world.scene, cam, world.sun, world.look, target); end?.(); }
}

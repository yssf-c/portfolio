// Renderer owner: quality tiers, adaptive resolution, one draw() per frame.
import * as THREE from 'three';
import { Pipeline } from './pipeline.js';
import { Sky } from './sky.js';
import { G } from './globals.js';
import { clamp } from '../core/math.js';

export const TIERS = {
  low: { name: 'low', px: 0.72, shadow: 1024, far: 1024, msaa: 2, ao: false, vol: false, grass: 0.35, mirror: false, trees: 0.6 },
  medium: { name: 'medium', px: 0.85, shadow: 2048, far: 2048, msaa: 2, ao: true, vol: true, grass: 0.65, mirror: true, trees: 0.85 },
  high: { name: 'high', px: 1, shadow: 2048, far: 2048, msaa: 4, ao: true, vol: true, grass: 1, mirror: true, trees: 1 },
  ultra: { name: 'ultra', px: 1.5, shadow: 4096, far: 4096, msaa: 4, ao: true, vol: true, grass: 1.4, mirror: true, trees: 1 },
};

export class Gfx {
  constructor(canvas, tier = 'high') {
    this.q = TIERS[tier] || TIERS.high; const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.setPixelRatio(1); r.info.autoReset = false; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.pipe = new Pipeline(r); this.pipe.opts.msaa = this.q.msaa; this.pipe.opts.ao = this.q.ao; this.pipe.opts.vol = this.q.vol; this.sky = new Sky(r); this.adapt = 1; this.ft = 16; this.auto = true; this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight; const dpr = Math.min(devicePixelRatio || 1, 2); const cap = this.q.name === 'ultra' ? 2560 * 1440 : this.q.name === 'low' ? 1280 * 720 : 1920 * 1200; let s = dpr * Math.min(1, this.q.px / Math.max(1, dpr > 1 ? 1.15 : 1)) * (dpr > 1 && this.q.px >= 1 ? 1 : 1); s = Math.min(s, Math.sqrt(cap / (w * h)));
    this.w = w; this.h = h; this.base = s; this.out = Math.min(dpr, 2); this.renderer.setSize(Math.round(w * Math.min(this.out, Math.max(1, s))), Math.round(h * Math.min(this.out, Math.max(1, s))), false); this.pipe.resize(w * s * this.adapt, h * s * this.adapt); }
  /** Keep the frame time under budget by easing the internal resolution. */
  tune(dt) { if (!this.auto) return; this.ft += (dt * 1000 - this.ft) * 0.05; this._t = (this._t || 0) + dt; if (this._t < 1.2) return; const was = this.adapt; if (this.ft > 21) this.adapt = clamp(this.adapt - 0.08, 0.5, 1); else if (this.ft < 17.3) this.adapt = clamp(this.adapt + 0.04, 0.5, 1); if (was !== this.adapt) { this._t = 0; this.resize(); } }
  draw(world, cam, target = null) { const r = this.renderer; r.info.reset(); G.uCam.value.copy(cam.position); if (this.q.mirror) for (const w of world.waters) if (w.reflect && w.mesh.visible) w.mirror(r, world.scene, cam, this.pipe.w, this.pipe.h); this.pipe.render(world.scene, cam, world.sun, world.look, target); }
}

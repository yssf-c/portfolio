// Height-field ground with up to five painted surface layers, plus the live
// footprint map (sand and snow remember where you walked).
import * as THREE from 'three';
import { hook, PAT } from './materials.js';
import { G } from './globals.js';
import { clamp, lerp, ridge, smooth } from '../core/math.js';

const half = THREE.DataUtils.toHalfFloat;

export class Terrain {
  /**
   * height(x,z) → y; paint(x,z,y,slope) → [r,g,b,a] weights of layers 1..4 over layer 0;
   * layers: [{pat, a, b, rough}] (a/b are two tones mixed by noise).
   */
  constructor({ size = 240, res = 256, cx = 0, cz = 0, height, paint = null, layers, far = 0, farRes = 96, mapRes = 512, rock = null, rockSlope = [0.62, 0.8], trail = 0, trailColor = null, uvScale = 1, crag = 1, wood = 1, capes = null }) {
    Object.assign(this, { size, res, cx, cz, fn: height, crag, wood, capes }); const n = res + 1; this.n = n; this.step = size / res; this.x0 = cx - size / 2; this.z0 = cz - size / 2;
    const H = (this.h = new Float32Array(n * n)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = height(this.x0 + i * this.step, this.z0 + j * this.step);
    this.group = new THREE.Group();
    // textures for the GPU side
    const mr = mapRes; const hd = new Uint16Array(mr * mr), wd = new Uint8Array(mr * mr * 4);
    for (let j = 0; j < mr; j++) for (let i = 0; i < mr; i++) {
      const x = this.x0 + ((i + 0.5) / mr) * size, z = this.z0 + ((j + 0.5) / mr) * size; const y = this.at(x, z); hd[j * mr + i] = half(clamp(y, -6000, 6000));
      if (paint) { const e = 0.6; const sl = 1 / Math.hypot((this.at(x + e, z) - this.at(x - e, z)) / (2 * e), 1, (this.at(x, z + e) - this.at(x, z - e)) / (2 * e)); const w = paint(x, z, y, sl); for (let k = 0; k < 4; k++) wd[(j * mr + i) * 4 + k] = clamp(w[k] || 0) * 255; }
    }
    this.hTex = new THREE.DataTexture(hd, mr, mr, THREE.RedFormat, THREE.HalfFloatType); this.wTex = new THREE.DataTexture(wd, mr, mr); for (const t of [this.hTex, this.wTex]) { t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; }
    this.rect = new THREE.Vector4(this.x0, this.z0, 1 / size, 1 / size);
    // near mesh
    const pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3); let o = 0; const s = this.step;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, o += 3) { const x = this.x0 + i * s, z = this.z0 + j * s; pos[o] = x; pos[o + 1] = H[j * n + i]; pos[o + 2] = z; const l = H[j * n + Math.max(0, i - 1)], r = H[j * n + Math.min(res, i + 1)], u = H[Math.max(0, j - 1) * n + i], d = H[Math.min(res, j + 1) * n + i]; const nx = l - r, nz = u - d, ny = 2 * s, k = 1 / Math.hypot(nx, ny, nz); nor[o] = nx * k; nor[o + 1] = ny * k; nor[o + 2] = nz * k; }
    // chunked so the frustum can drop most of it
    if (typeof rockSlope === 'number') rockSlope = [rockSlope - 0.08, rockSlope + 0.08]; const L = this._mat({ layers, rock, rockSlope, trail, trailColor, uvScale }); const C = Math.max(1, Math.round(res / 64)); const cs = res / C; const pA = new THREE.BufferAttribute(pos, 3), nA = new THREE.BufferAttribute(nor, 3);
    for (let cj = 0; cj < C; cj++) for (let ci = 0; ci < C; ci++) {
      const ix = []; for (let j = Math.round(cj * cs); j < Math.round((cj + 1) * cs); j++) for (let i = Math.round(ci * cs); i < Math.round((ci + 1) * cs); i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if ((i + j) & 1) ix.push(a, c, b, b, c, d); else ix.push(a, c, d, a, d, b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', pA); g.setAttribute('normal', nA); g.setIndex(ix); let lo = 1e9, hi = -1e9; for (const k of ix) { const y = pos[k * 3 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; }
      const x = this.x0 + (ci + 0.5) * cs * s, z = this.z0 + (cj + 0.5) * cs * s; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, (lo + hi) / 2, z), Math.hypot((cs * s) / Math.SQRT2 + s, (hi - lo) / 2)); const m = new THREE.Mesh(g, L); m.receiveShadow = true; m.castShadow = true; this.group.add(m);
    }
    if (far) this._far(far, farRes, L);
  }
  /** Height beyond the walkable square: the level's own shape with gullies and spurs cut into the high ground. */
  /** Headlands out at sea, past the walkable square: [x, z, half length, half width, height, turn]. */
  cape(x, z) { let y = -99; for (const [cx, cz, L, W, h, r = 0] of this.capes) { const a = x - cx, b = z - cz, c = Math.cos(r), s = Math.sin(r), e = 1 - Math.hypot((a * c + b * s) / L, (b * c - a * s) / W) + (ridge(x * 0.011, z * 0.011, 4) - 0.4) * 0.5; if (e > 0) y = Math.max(y, -9 + (h + 9) * Math.pow(Math.min(1, e), 0.95) * (0.66 + 0.5 * ridge(x * 0.006 + 5, z * 0.006, 5))); } return y; }
  out(x, z) { const y = this.fn(x, z), k = this.capes ? this.cape(x, z) : -99; if (k > y) return k; if (!this.crag || y < 14) return y; const d = Math.max(Math.abs(x - this.cx), Math.abs(z - this.cz)) - this.size / 2; if (d <= 0) return y; const A = Math.min(75, (y - 14) * 0.42) * this.crag * smooth(0, 90, d); return y + (ridge(x * 0.0052 + 3.1, z * 0.0052 - 7.7, 6) - 0.36) * A * 1.7; }
  _far(mult, fr0, mat) {
    // rows bunch up around the middle, where the eye can tell
    const S = (this.size * mult) / 2, fr = Math.min(380, Math.max(120, Math.round(fr0 * 2.4))), m = fr + 1, K = 0.42; const w = Float32Array.from({ length: m }, (_, i) => { const u = (i / fr) * 2 - 1; return S * (K * u + (1 - K) * u * u * u); }); const pos = new Float32Array(m * m * 3), ix = []; const hs = this.size / 2; const gap = (S * 2 * K) / fr;
    for (let j = 0, o = 0; j < m; j++) for (let i = 0; i < m; i++, o += 3) { const x = this.cx + w[i], z = this.cz + w[j]; const inside = Math.abs(w[i]) < hs && Math.abs(w[j]) < hs; const deep = Math.max(Math.abs(w[i]), Math.abs(w[j])) < hs - gap * 4; pos[o] = x; pos[o + 1] = deep ? -50 : inside ? this.fn(x, z) - 1.5 - gap * 0.1 : this.out(x, z); pos[o + 2] = z; }
    for (let j = 0; j < fr; j++) for (let i = 0; i < fr; i++) { const far = Math.max(Math.min(Math.abs(w[i]), Math.abs(w[i + 1])), Math.min(Math.abs(w[j]), Math.abs(w[j + 1]))); if (far < hs - gap * 2.5) continue; const a = j * m + i; if ((i + j) & 1) ix.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); else ix.push(a, a + m, a + m + 1, a, a + m + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const me = new THREE.Mesh(g, mat); me.receiveShadow = true; this.far = me; this.group.add(me);
  }
  _mat({ layers, rock, rockSlope, trail, trailColor, uvScale }) {
    const all = [...layers]; while (all.length < 5) all.push(layers[0]); if (rock) all.push(rock); else all.push(layers[0]); const col = (c) => new THREE.Color(c); /* 'felt' on open ground means turf, or fallen leaves when it is painted red */ const ground = (l) => { if (l.pat !== 'felt') return typeof l.pat === 'string' ? PAT[l.pat] : l.pat || 0; const h = {}; col(l.a).getHSL(h); return h.h < 0.09 ? PAT.litter : h.h < 0.145 ? PAT.meadow : PAT.lawn; };
    const u = { uLA: { value: all.map((l) => col(l.a)) }, uLB: { value: all.map((l) => col(l.b || l.a)) }, uLP: { value: all.map((l) => new THREE.Vector4(ground(l), l.rough ?? 0.95, l.relief ?? 1, l.scale ?? 0.12)) }, uW: { value: this.wTex }, uHt: { value: this.hTex }, uRect: { value: this.rect }, uRock: { value: new THREE.Vector3(rock ? 1 : 0, rockSlope[0], rockSlope[1]) }, uTrail: G.uTrail, uTrailRect: G.uTrailRect, uTrailK: { value: trail }, uTrailC: { value: col(trailColor || '#000000') }, uWood: { value: this.wood ?? 1 }, uCape: { value: this.capes ? 1 : 0 }, uJ: { value: new THREE.Vector4(...[1, 2, 3, 4].map((i) => (/slabs|cobble|asphalt|zellige|ashlar|deck|boards/.test(layers[i]?.pat || '') ? 0.12 : 1))) } };
    this.uniforms = u;
    return hook(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), {
      key: 'terrain', data: false, uniforms: u,
      fHead: `uniform vec3 uLA[6],uLB[6]; uniform vec4 uLP[6]; uniform sampler2D uW; uniform vec4 uRect; uniform vec3 uRock; uniform sampler2D uTrail; uniform vec4 uTrailRect; uniform float uTrailK,uWood; uniform vec4 uJ; uniform float uCape; uniform vec3 uTrailC;
        vec2 tT; void layer(int k,float w,vec3 p,vec3 n,inout vec3 C,inout float R,inout float H,inout vec3 E){ if(w<.004) return; vec4 lp=uLP[k]; float nz=fbm2(p.xz*lp.w+float(k)*13.); vec3 c=mix(uLA[k],uLB[k],smoothstep(.3,.7,nz)); float ro=lp.y,me=0.; vec3 em=vec3(0); gT=vec2(0); vec3 tr=gTri; gTri=vec3(0); pattern(int(lp.x+.5),p,n,c,ro,me,em,0.); C+=c*w; R+=ro*w; H+=gH*lp.z*w; tT+=gT*w; gTri=tr+gTri*w; E+=em*w; }`,
      fSurface: `{ vec2 muv=(vW.xz-uRect.xy)*uRect.zw; vec4 w4=muv.x>0.&&muv.x<1.&&muv.y>0.&&muv.y<1.?texture(uW,muv):texture(uW,clamp(muv,.002,.998)); if(uCape>0.&&(muv.x<0.||muv.x>1.||muv.y<0.||muv.y>1.)) w4*=smoothstep(3.5,1.,vW.y); px(vW); float j=((fbm2(vW.xz*1.3)-.5)*.55+(vn2(vW.xz*6.)-.5)*.2)*(1.-smoothstep(.15,.7,gPx))+(fbm2(vW.xz*.09)-.5)*.5*smoothstep(.15,.7,gPx); w4=smoothstep(vec4(.32),vec4(.68),w4+j*uJ*step(vec4(.01),w4)*step(w4,vec4(.99))); float rk=uRock.x*(1.-smoothstep(uRock.y,uRock.z,wN.y+(fbm2(vW.xz*mix(.4,.07,smoothstep(.4,1.6,gPx)))-.5)*mix(.16,.42,smoothstep(.3,1.4,gPx)))); w4*=1.-rk; float used=0.; vec4 q=w4; q.b*=1.-q.a; q.g*=1.-max(q.b,q.a); q.r*=1.-max(max(q.g,q.b),q.a); float base=max(0.,1.-rk-q.r-q.g-q.b-q.a);
        vec3 uN=vec3(0,1,0); txStart(vW,vec3(0,1,0),wN); tT=vec2(0); vec3 C=vec3(0),E=vec3(0); vec3 tG=vec3(0); float R=0.,H=0.; float lw[6]=float[6](base,q.r,q.g,q.b,q.a,rk); for(int k=0;k<6;k++) layer(k,lw[k],vW,k==5?wN:uN,C,R,H,E);
        if(uTrailK>0.){ vec2 tu=(vW.xz-uTrailRect.xy)*uTrailRect.z; if(tu.x>.01&&tu.x<.99&&tu.y>.01&&tu.y<.99){ float t=texture(uTrail,tu).r; float k=uTrailK*smoothstep(.02,.1,min(min(tu.x,tu.y),min(1.-tu.x,1.-tu.y))); H-=t*.06*k; C=mix(C,C*uTrailC,smoothstep(.15,.9,t)*k); E*=1.-t; } }
        
        // far slopes: a canopy of trees over the green, thinning out with height
        float fd=smoothstep(110.,330.,distance(vW,uCam)); if(fd>0.&&uWood>0.){ float green=smoothstep(1.04,1.2,C.g/max(C.r,.001))*smoothstep(1.2,1.6,C.g/max(C.b,.001)); float hold=green*smoothstep(4.,14.,vW.y)*smoothstep(.34,.52,fbm2(vW.xz*.011)+.12*smoothstep(.95,.7,wN.y))*fd*uWood; if(hold>.01){ float l=1.-smoothstep(2.5,9.,gPx); vec2 tp=vW.xz*.17+(vec2(fbm2(vW.xz*.05),fbm2(vW.xz*.05+31.))-.5)*2.6; vec2 ci=floor(tp),cf=fract(tp); float cd=9.,ch=0.; vec2 cv=vec2(0); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 o=h22(ci+g); float e=length(g+o-cf)*mix(.78,1.5,h21(ci+g+3.)); if(e<cd){ cd=e; cv=cf-g-o; ch=h21(ci+g+7.); } } float dome=1.-min(cd*cd*1.2,1.); vec3 tc=mix(vec3(.030,.062,.024),vec3(.070,.112,.034),ch)*mix(.62,1.,mix(.6,.35+.75*dome,l)); tc*=.72+.62*fbm2(vW.xz*.021+4.); C=mix(C,tc,hold*.92); tG=vec3(cv.x,0.,cv.y)*.6*l*hold; R=mix(R,.95,hold); } }
        diffuseColor.rgb=C; roughnessFactor=R; emX=E; if(H!=0.) normal=bumpN(-vViewPosition,normal,H,1.); gT=tT*(1.-smoothstep(.0,.6,length(tG))); gTri=gTri+tG; normal=reliefN(-vViewPosition,normal); wN=normalize((vec4(normal,0.)*viewMatrix).xyz); }`,
      pattern: 'only',
    });
  }
  /** Ground height, matching the rendered triangles closely. */
  at(x, z) {
    const fx = (x - this.x0) / this.step, fz = (z - this.z0) / this.step; if (fx < 0 || fz < 0 || fx >= this.res || fz >= this.res) return this.out(x, z);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, n = this.n, H = this.h; const a = H[j * n + i], b = H[j * n + i + 1], c = H[(j + 1) * n + i], d = H[(j + 1) * n + i + 1]; return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  normal(x, z, out = new THREE.Vector3()) { const e = 0.35; return out.set(this.at(x - e, z) - this.at(x + e, z), 2 * e, this.at(x, z - e) - this.at(x, z + e)).normalize(); }
}

/** Footprints: a small texture that follows the player and remembers pressed ground. */
export class Trail {
  constructor(renderer, size = 40, px = 768) {
    this.r = renderer; this.size = size; this.px = px; const rt = () => new THREE.WebGLRenderTarget(px, px, { type: THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: false }); this.a = rt(); this.b = rt(); this.cx = this.cz = 0; this.cam = new THREE.Camera(); this.fade = 0; this.queue = []; this.on = true;
    this.shift = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, o_: { value: new THREE.Vector2() }, k: { value: 1 } }, vertexShader: 'out vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; in vec2 u; out vec4 o; uniform sampler2D t; uniform vec2 o_; uniform float k; void main(){ vec2 p=u+o_; o=(p.x<0.||p.x>1.||p.y<0.||p.y>1.)?vec4(0):texture(t,p)*k; }' });
    this.stamp = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { c: { value: new THREE.Vector4() }, s: { value: new THREE.Vector2(0.06, 0.13) }, k: { value: 1 } }, vertexShader: 'uniform vec4 c; uniform vec2 s; out vec2 u; void main(){ u=position.xy; vec2 p=position.xy*s*1.4; float a=c.z; p=vec2(p.x*cos(a)+p.y*sin(a),-p.x*sin(a)+p.y*cos(a)); gl_Position=vec4(c.xy+p*c.w,0.,1.); }', fragmentShader: 'precision highp float; in vec2 u; out vec4 o; uniform float k; void main(){ vec2 p=u*1.4; float r=length(vec2(p.x*(1.+.25*step(p.y,0.)),p.y)); o=vec4(smoothstep(1.05,.7,r)*k); }' });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.shift); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); this.apply();
  }
  apply() { G.uTrail.value = this.a.texture; G.uTrailRect.value.set(this.cx - this.size / 2, this.cz - this.size / 2, 1 / this.size, 0); }
  step(x, z, ang, w = 0.065, l = 0.14, k = 1) { this.queue.push([x, z, ang, w, l, k]); if (this.queue.length > 64) this.queue.shift(); }
  clear() { const o = this.r.getRenderTarget(); for (const t of [this.a, this.b]) { this.r.setRenderTarget(t); this.r.clearColor(); } this.r.setRenderTarget(o); this.queue.length = 0; }
  update(x, z) {
    if (!this.on) return; const old = this.r.getRenderTarget(), ac = this.r.autoClear; this.r.autoClear = false; const cell = this.size / this.px;
    if (Math.hypot(x - this.cx, z - this.cz) > this.size * 0.22) { const nx = Math.round(x / cell) * cell, nz = Math.round(z / cell) * cell; this.shift.uniforms.t.value = this.a.texture; this.shift.uniforms.o_.value.set((nx - this.cx) / this.size, (nz - this.cz) / this.size); this.q.material = this.shift; this.r.setRenderTarget(this.b); this.r.render(this.s, this.cam); [this.a, this.b] = [this.b, this.a]; this.cx = nx; this.cz = nz; this.apply(); }
    if (this.queue.length) { this.q.material = this.stamp; this.r.setRenderTarget(this.a); for (const [px, pz, a, w, l, k] of this.queue) { const u = this.stamp.uniforms; u.c.value.set(((px - this.cx) / this.size) * 2, ((pz - this.cz) / this.size) * 2, a, 1); u.s.value.set((w / this.size) * 2, (l / this.size) * 2); u.k.value = k; this.r.render(this.s, this.cam); } this.queue.length = 0; }
    this.r.setRenderTarget(old); this.r.autoClear = ac;
  }
}

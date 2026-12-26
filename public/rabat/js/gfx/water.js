// Water: a sum of Gerstner waves shared by the shader and the CPU (so boats and
// swimmers ride it), depth-tinted from the terrain, foam on shores and crests,
// sky or mirror reflections.
import * as THREE from 'three';
import { G, commonUniforms } from './globals.js';
import { NOISE, SKYUV, GLOBALS, FOGFN, SHADOWFN } from './glsl.js';
import { rng, TAU } from '../core/math.js';

let tile = null;
/** Tiling 512² texture: R foam lace, G soft noise, BA ripple normal. */
export function rippleTex() {
  if (tile) return tile; const n = 512, r = rng(99), d = new Uint8Array(n * n * 4); const pts = []; const c = 26; for (let i = 0; i < c * c; i++) pts.push([r(), r()]);
  const ws = Array.from({ length: 26 }, () => { const k = [Math.round(r.range(-14, 14)), Math.round(r.range(-14, 14))]; const m = Math.hypot(...k) || 1; return { k, a: 1 / (m ** 1.15), p: r() * TAU }; });
  const H = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let h = 0; for (const w of ws) h += w.a * Math.sin(TAU * ((x / n) * w.k[0] + (y / n) * w.k[1]) + w.p); H[y * n + x] = h; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const wx = x + H[y * n + x] * 13, wy = y + H[((y + 64) % n) * n + x] * 13; const u = ((wx / n) * c + c * 4) % c, v = ((wy / n) * c + c * 4) % c; const xi = Math.floor(u), yi = Math.floor(v); let a = 9, b = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = pts[((yi + j + c) % c) * c + ((xi + i + c) % c)]; const e = Math.hypot(xi + i + p[0] - u, yi + j + p[1] - v); if (e < a) { b = a; a = e; } else if (e < b) b = e; }
    const o = (y * n + x) * 4; const wob = 0.5 + 0.5 * Math.sin(H[((y + 200) % n) * n + ((x + 90) % n)] * 2.6); const e = Math.max(0, 1 - (b - a) * (1.7 + 2.2 * wob)); d[o] = 255 * Math.min(1, e ** 1.6 * (0.55 + 0.6 * wob)); d[o + 1] = 127 + 60 * H[y * n + x]; const gx = H[y * n + ((x + 1) % n)] - H[y * n + ((x + n - 1) % n)], gy = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]; d[o + 2] = 127.5 + gx * 420; d[o + 3] = 127.5 + gy * 420;
  }
  tile = new THREE.DataTexture(d, n, n); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.minFilter = THREE.LinearMipmapLinearFilter; tile.magFilter = THREE.LinearFilter; tile.generateMipmaps = true; tile.anisotropy = 8; tile.needsUpdate = true; return tile;
}

export class Water {
  /**
   * waves: [[angle, amplitude, wavelength, steepness], …]; `calm` lowers ripples;
   * shore: depth (m) over which waves die out at the beach.
   */
  constructor({ y = 0, terrain = null, waves = [], shallow = '#3f9c94', deep = '#0c3a52', sss = '#2fb39a', foam = 1, clarity = 1.6, ripple = 0.35, scale = 1, size = 2600, shore = 3, reflect = false, flow = [0, 0], rect = null, foamCol = '#f2f6f4', glitter = 1 }) {
    this.y = y; this.terrain = terrain; this.waves = waves; this.shore = shore; this.reflect = reflect;
    const W = Array.from({ length: 6 }, (_, i) => { const w = waves[i]; return w ? new THREE.Vector4(Math.cos(w[0]) * (TAU / w[2]), Math.sin(w[0]) * (TAU / w[2]), w[1], w[3] ?? 0.6) : new THREE.Vector4(1, 0, 0, 0); });
    const dummy = new THREE.DataTexture(new Uint16Array([THREE.DataUtils.toHalfFloat(-60)]), 1, 1, THREE.RedFormat, THREE.HalfFloatType); dummy.needsUpdate = true;
    this.u = { ...commonUniforms(), uWv: { value: W }, uY: { value: y }, uHt: { value: terrain ? terrain.hTex : dummy }, uRect: { value: terrain ? terrain.rect : new THREE.Vector4(-1e4, -1e4, 5e-5, 5e-5) }, uTile: { value: rippleTex() }, uShal: { value: new THREE.Color(shallow) }, uDeep: { value: new THREE.Color(deep) }, uSss: { value: new THREE.Color(sss) }, uFoamC: { value: new THREE.Color(foamCol) }, uK: { value: new THREE.Vector4(foam, clarity, ripple, scale) }, uK2: { value: new THREE.Vector4(shore, reflect ? 1 : 0, glitter, terrain ? 1 : 0) }, uFlow: { value: new THREE.Vector2(...flow) }, tRefl: { value: null }, uRefM: { value: new THREE.Matrix4() }, uAmp: { value: 1 }, uSunK: { value: 1 }, uBoat: { value: new THREE.Vector4(0, -999, 0, 0) } };
    let g; if (rect) { g = new THREE.PlaneGeometry(rect[2], rect[3], Math.min(200, Math.ceil(rect[2] / 1.2)), Math.min(200, Math.ceil(rect[3] / 1.2))); g.rotateX(-Math.PI / 2); g.translate(rect[0], 0, rect[1]); } else {
      const rings = 150, seg = 160, P = [0, 0, 0], I = []; for (let i = 1; i <= rings; i++) { const t = i / rings; const R = 0.9 * i * 0.55 + (size - 80) * t ** 6; for (let k = 0; k < seg; k++) { const a = (k / seg) * TAU; P.push(Math.cos(a) * R, 0, Math.sin(a) * R); } }
      for (let k = 0; k < seg; k++) I.push(0, 1 + ((k + 1) % seg), 1 + k); for (let i = 0; i < rings - 1; i++) for (let k = 0; k < seg; k++) { const a = 1 + i * seg + k, b = 1 + i * seg + ((k + 1) % seg), c = a + seg, d = b + seg; I.push(a, b, c, b, d, c); } g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); this.follow = true; }
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthWrite: true, side: THREE.DoubleSide, uniforms: this.u, lights: false,
      vertexShader: /* glsl */`uniform float uTime,uY,uAmp; uniform vec4 uWv[6]; uniform sampler2D uHt; uniform vec4 uRect,uK2; out vec3 vW; out vec2 vO; out float vC; out float vDep;
        void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vO=p.xz; vec2 u=(p.xz-uRect.xy)*uRect.zw; float dep=20.; if(uK2.w>0.&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) dep=uY-textureLod(uHt,u,0.).r; vDep=dep; float at=smoothstep(-.2,uK2.x,dep)*uAmp*smoothstep(420.,160.,distance(p.xz,cameraPosition.xz)); float y=0.; vec2 h=vec2(0); float c=0.;
          for(int i=0;i<6;i++){ vec4 w=uWv[i]; if(w.z<=0.) continue; float k=length(w.xy); vec2 d=w.xy/k; float ph=dot(w.xy,p.xz)-sqrt(9.81*k)*uTime; float s=sin(ph),cs=cos(ph); y+=w.z*s*at; h+=d*w.w*w.z*cs*at; c+=w.z*max(0.,s); } p.y=uY+y; p.xz+=h; vC=y; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */`precision highp float; in vec3 vW; in vec2 vO; in float vC; in float vDep; out vec4 o; ${GLOBALS}${NOISE}${SKYUV}${FOGFN}${SHADOWFN}
        uniform float uY,uAmp,uSunK; uniform vec4 uWv[6]; uniform sampler2D uTile,uHt,tRefl; uniform vec4 uRect,uK,uK2,uBoat; uniform vec3 uShal,uDeep,uSss,uFoamC; uniform vec2 uFlow; uniform mat4 uRefM;
        void main(){ vec3 V=normalize(uCam-vW); float dist=length(uCam-vW); vec2 u=(vO-uRect.xy)*uRect.zw; float in_=uK2.w*step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.); vec2 ed2=min(u,1.-u); float ed=smoothstep(0.,.16,min(ed2.x,ed2.y)); float ground=in_>0.?textureLod(uHt,u,0.).r:uY-40.; ground=mix(min(ground,uY-40.),ground,ed); in_*=ed; float dep=max(0.,vW.y-ground); float sd=uY-ground;
          float at=smoothstep(-.2,uK2.x,sd)*uAmp*smoothstep(420.,160.,dist); vec3 N=vec3(0,1,0); float J=0.; for(int i=0;i<6;i++){ vec4 w=uWv[i]; if(w.z<=0.) continue; float k=length(w.xy); float ph=dot(w.xy,vO)-sqrt(9.81*k)*uTime; N.xz-=w.xy*w.z*cos(ph)*at; J+=w.w*w.z*k*sin(ph)*at; N.y-=w.w*w.z*k*sin(ph)*at*.6; }
          vec2 q=vO/uK.w; vec2 fl=uFlow*uTime; vec2 n1=texture(uTile,(q-fl)*.055+uTime*vec2(.011,.007)).ba-.5, n2=texture(uTile,(q-fl)*.17-uTime*vec2(.016,-.012)).ba-.5, n3=texture(uTile,(q-fl)*.013+uTime*.0025).ba-.5; float rl=uK.z*mix(1.,.45,smoothstep(30.,260.,dist)); N.xz+=(n1*.9*mix(1.,.5,smoothstep(60.,320.,dist))+n2*.7*mix(1.,.15,smoothstep(30.,140.,dist))+n3*.8)*rl; N=normalize(N); if(!gl_FrontFacing) N=-N; vec3 NR=normalize(mix(vec3(0,1,0),N,mix(1.,.35,smoothstep(20.,400.,dist))));
          float nv=max(dot(N,V),0.); float F=.02+.98*pow(1.-max(dot(NR,V),.0),5.); vec3 R=reflect(-V,NR); R.y=abs(R.y); vec3 refl=textureLod(uSky,skyUV(R),mix(1.5,3.5,smoothstep(20.,300.,dist))).rgb*uSkyGain;
          if(uK2.y>0.){ vec4 rp=uRefM*vec4(vW.x,uY,vW.z,1.); vec2 ru=rp.xy/rp.w*.5+.5; ru+=N.xz*vec2(.05,.09)*(1.+2./max(dist*.15,1.)); vec4 rt=texture(tRefl,clamp(ru,.002,.998)); refl=rt.rgb; }
          float sh=farShadow(vW)*uSunK; float path=dep/max(V.y,.22); vec3 ab=exp(-path/uK.y*vec3(1.35,.62,.5)); vec3 skyA=textureLod(uSky,skyUV(vec3(0,1,0)),7.).rgb*uSkyGain; vec3 amb=skyA*.55+uSunCol*max(uSunDir.y,0.)*.22*sh; float shal=exp(-sd/(uK.y*3.2)); vec3 body=mix(uDeep,uShal,shal)*amb*1.5;
          float cr=smoothstep(.0,1.,vC*1.1+.15); body+=uSss*uSunCol*sh*(pow(max(dot(-V,uSunDir),0.),3.)*.65+.10)*cr*at*.9;
          vec3 Hh=normalize(V+uSunDir); vec3 gN=normalize(N+vec3((texture(uTile,q*.9+uTime*.03).ba-.5),0.).xzy*.5*uK.z); float nh=max(dot(gN,Hh),0.); float sp=pow(nh,1100.)*13.+pow(nh,180.)*.6; vec3 spec=min(uSunCol*sp*sh*uK2.z*F*4.*smoothstep(-.02,.08,uSunDir.y),vec3(2.4));
          for(int i=0;i<24;i++){ if(i>=uPN) break; vec3 L=uPL[i].xyz-vW; float d2=dot(L,L); float r=uPL[i].w*2.4; if(d2>r*r) continue; vec3 H2=normalize(V+normalize(L)); spec+=uPC[i].rgb*pow(max(dot(gN,H2),0.),240.)*3.*(1.-d2/(r*r)); }
          float lace=texture(uTile,(q-fl*1.4)*.13+N.xz*.03).r*.62+texture(uTile,(q-fl*1.2)*.37-uTime*.012).r*.42+(texture(uTile,q*.9).g-.4)*.35; float nz=vn2(vO*.35+uTime*.15); float wob=sd+(nz-.5)*.35; float band=in_*(smoothstep(.55,.0,wob)*.95+smoothstep(.16,.0,abs(fract(wob*.72-uTime*.16+nz*.4)-.5)*(.9+wob))*smoothstep(1.9,.15,wob)*.75); float cap=smoothstep(.34,.85,J*1.15+(nz-.5)*.35)*at; float bw=0.; if(uBoat.w>0.){ vec2 b=vO-uBoat.xz; bw=smoothstep(uBoat.w,0.,length(b))*.8; }
          float fm=clamp((band+cap+bw)*uK.x,0.,1.); fm=smoothstep(1.-fm,1.35-fm*.55,lace+fm*.42)*step(.01,fm); vec3 foamL=uFoamC*(amb*1.05+uSunCol*sh*max(uSunDir.y,.1)*.42)*(.82+.25*lace);
          float vis=1.-(ab.r+ab.g+ab.b)/3.; float a=clamp(vis+F,0.,1.); a=mix(a,1.,1.-in_); vec3 c=mix(body,refl,F)+spec; if(!gl_FrontFacing){ c=uShal*amb*1.6; a=.55; } c=mix(c,foamL,fm); a=max(a,fm); a*=smoothstep(.0,.05,dep+fm*.02); c=applyFog(c,vW); o=vec4(min(c,vec3(60.)),a); }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10;
    if (reflect) { this.rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 0 }); this.u.tRefl.value = this.rt.texture; this.mc = new THREE.PerspectiveCamera(); }
  }
  /** Surface height and slope at a point, matching the shader. */
  at(x, z, out = {}) {
    const t = G.uTime.value; let y = 0, dx = 0, dz = 0; let att = this.u.uAmp.value; if (this.terrain) { const d = this.y - this.terrain.at(x, z); const k = Math.min(1, Math.max(0, (d + 0.2) / (this.shore + 0.2))); att *= k * k * (3 - 2 * k); }
    for (const v of this.u.uWv.value) { if (v.z <= 0) continue; const k = Math.hypot(v.x, v.y); const ph = v.x * x + v.y * z - Math.sqrt(9.81 * k) * t; y += v.z * Math.sin(ph) * att; dx += v.x * v.z * Math.cos(ph) * att; dz += v.y * v.z * Math.cos(ph) * att; } out.y = this.y + y; out.dx = dx; out.dz = dz; return out;
  }
  update(cam) { if (this.follow) this.mesh.position.set(Math.round(cam.position.x / 2) * 2, 0, Math.round(cam.position.z / 2) * 2); }
  /** Mirror pass for canals and lakes. */
  mirror(renderer, scene, cam, w, h) {
    if (!this.reflect || cam.position.y < this.y) return; const mc = this.mc, W = Math.max(2, Math.round(w * 0.5)), H = Math.max(2, Math.round(h * 0.5)); if (this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H);
    const f = cam.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); mc.position.set(cam.position.x, 2 * this.y - cam.position.y, cam.position.z); mc.up.set(up.x, -up.y, up.z); mc.lookAt(mc.position.x + f.x, mc.position.y - f.y, mc.position.z + f.z); mc.updateMatrixWorld(); mc.projectionMatrix.copy(cam.projectionMatrix);
    // the mirrored basis flips handedness; flip x back in clip space
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.y + 0.03).applyMatrix4(mc.matrixWorldInverse.copy(mc.matrixWorld).invert()); const c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), pm = mc.projectionMatrix.elements; const q = new THREE.Vector4((Math.sign(c.x) + pm[8]) / pm[0], (Math.sign(c.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]); c.multiplyScalar(2 / c.dot(q)); pm[2] = c.x; pm[6] = c.y; pm[10] = c.z + 1; pm[14] = c.w;
    this.u.uRefM.value.multiplyMatrices(mc.projectionMatrix, mc.matrixWorldInverse); const L = this.lods || []; const hide = [...(this.hide || [])]; for (const l of L) { hide.push(...l.near); } const back = []; for (const l of L) for (const o of l.low) if (!o.visible) { o.visible = true; back.push(o); } G.uLodK.value = 0; this.mesh.visible = false; for (const o of hide) { o.userData._v = o.visible; o.visible = false; } const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; const old = renderer.getRenderTarget(); const cs = G.uCam.value.clone(); G.uCam.value.copy(mc.position); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, mc); renderer.setRenderTarget(old); G.uCam.value.copy(cs); G.uLodK.value = 1; for (const o of back) o.visible = false; renderer.shadowMap.autoUpdate = au; this.mesh.visible = true; for (const o of hide) o.visible = o.userData._v;
  }
}

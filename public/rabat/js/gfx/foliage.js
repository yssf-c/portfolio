// Trees, bushes, ferns, palms. Every leaf is a scanned one: twigs were built and
// lit-shaded ahead of time (tex/leaf), then hung here on real limbs. Crowns shade
// like soft volumes, let the sun through, sway on the GPU, and swap to a lighter
// build with distance, tree by tree.
import * as THREE from 'three';
import { hook, solid } from './materials.js';
import { Build } from './build.js';
import { G } from './globals.js';
import { LF, leafA, leafN } from './tex.js';
import { rng, TAU, lerp, clamp } from '../core/math.js';

const WINDV = `attribute vec3 aFol; attribute vec3 aLf; varying vec3 vFol; varying vec3 vLf; uniform vec2 uWindDir; uniform vec4 uWeather; uniform vec2 uLod; uniform float uLodK; float hw(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); } float nw(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hw(i),hw(i+vec2(1,0)),f.x),mix(hw(i+vec2(0,1)),hw(i+1.),f.x),f.y); }
vec3 sway(vec3 wp, float k, float ph){ float g=nw(wp.xz*.045-uWindDir*uTime*.55); float w=uWeather.z; wp.xz+=uWindDir*k*k*(g*g*1.1+.12*sin(uTime*1.2+wp.x*.2))*w*.55; vec3 f=vec3(sin(uTime*2.6+ph*6.28+wp.y*1.7),sin(uTime*3.1+ph*9.),cos(uTime*2.3+ph*7.+wp.x*1.3)); return wp+f*k*.045*(.4+g)*w; }
bool lodCut(vec3 c){ if(uLodK<.5) return uLod.y>0.; return (distance(c,uCam)-uLod.x)*uLod.y>0.; }`;
const INST = `
#ifdef USE_INSTANCING
 vec3 ioc=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
#else
 vec3 ioc=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;
#endif
`;
const CUT = `float uAk=vLf.z>5.5&&vLf.z<7.5?.13:.22; vec4 lt=texture(tLA,vLf); { vec2 ts=vLf.xy*float(textureSize(tLA,0).x); vec2 dx=dFdx(ts),dy=dFdy(ts); float ml=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); lt.a*=1.+ml*uAk; }`;
let mats = null;
/** [near, far]: same look, opposite sides of the swap distance. */
export function leafMats(lod = 40) {
  if (mats) { mats.lod.value.x = lod; mats.lod2.value.x = lod; return mats; } const lodN = { value: new THREE.Vector2(lod, 1) }, lodF = { value: new THREE.Vector2(lod, -1) };
  const mk = (l) => {
    const m = hook(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.62, alphaToCoverage: true }), {
      key: 'leaf', data: false, pattern: false, defines: { NO_WEATHER: 1 }, uniforms: { uWindDir: G.uWindDir, uLodK: G.uLodK, uLod: l, tLA: leafA, tLN: leafN }, vHead: WINDV, vBody: 'vFol=aFol; vLf=aLf;', vWorld: `${INST} wp=sway(wp,aFol.x,aFol.y); if(lodCut(ioc)) wp=vec3(0.,-9999.,0.);`,
      fHead: 'varying vec3 vFol; varying vec3 vLf; uniform mediump sampler2DArray tLA,tLN; vec3 cardN; float lfAO;',
      fSurface: `{ ${CUT} float ca=clamp((lt.a-.5)/max(fwidth(lt.a),.0001)+.5,0.,1.); if(ca<.12) discard; diffuseColor.a=ca; diffuseColor.rgb*=lt.rgb*lt.rgb*2.5;
        vec3 pn=texture(tLN,vLf).rgb; lfAO=mix(.32,1.,pn.b); vec3 p1=dFdx(-vViewPosition),p2=dFdy(-vViewPosition); vec2 d1=dFdx(vLf.xy),d2=dFdy(vLf.xy); vec3 cn=normalize(cross(p1,p2)); vec3 t=normalize(p1*d2.y-p2*d1.y+1e-9),b=normalize(p2*d1.x-p1*d2.x+1e-9)*sign(d1.x*d2.y-d2.x*d1.y); t*=sign(d1.x*d2.y-d2.x*d1.y); vec2 q=pn.rg*2.-1.; cn=normalize(cn*.8+t*q.x-b*q.y); cardN=normalize((vec4(cn,0.)*viewMatrix).xyz);
        vec3 gN=normalize(vNormal); normal=normalize(gN*1.15+cn*.75); wN=normalize((vec4(normal,0.)*viewMatrix).xyz); lWrap=.5; float ao=mix(.28,1.,vFol.z)*lfAO; diffuseColor.rgb*=ao*vec3(.84,.9,.86); roughnessFactor=.6; if(uWeather.y>0.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.97),uWeather.y*smoothstep(.1,.7,wN.y)*.85); }`,
      fLight: 'reflectedLight.directSpecular*=.3; reflectedLight.indirectSpecular*=.25*vFol.z; float th=clamp(-dot(cardN,uSunDir)*.75+.3,0.,1.); float fw=pow(max(dot(-V,uSunDir),0.),4.); reflectedLight.directDiffuse+=uSunCol*diffuseColor.rgb*mix(vec3(1.),diffuseColor.rgb/max(max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),.001),.55)*vec3(1.08,1.,.62)*th*(.1+.34*fw)*vFol.z*farShadow(vW);',
    });
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    d.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uTime: G.uTime, uWindDir: G.uWindDir, uWeather: G.uWeather, uCam: G.uCam, uLodK: G.uLodK, uLod: l, tLA: leafA }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec3 uCam;\n' + WINDV).replace('#include <project_vertex>', `vFol=aFol; vLf=aLf; vec4 w4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n w4=instanceMatrix*w4;\n#endif\n w4=modelMatrix*w4; w4.xyz=sway(w4.xyz,aFol.x,aFol.y); vec4 mvPosition=viewMatrix*w4; gl_Position=projectionMatrix*mvPosition;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFol; varying vec3 vLf; uniform mediump sampler2DArray tLA;').replace('#include <alphatest_fragment>', `${CUT} if(lt.a<.5) discard;`); };
    d.customProgramCacheKey = () => 'leafdepth2'; m.userData.depth = d; return m;
  };
  mats = [mk(lodN), mk(lodF)]; mats.lod = lodN; mats.lod2 = lodF; return mats;
}
export const leafMat = () => leafMats()[0];

const V3 = THREE.Vector3;
/** Collects leaf cards into one geometry. */
export class Cards {
  constructor(seed) { this.P = []; this.N = []; this.L = []; this.C = []; this.F = []; this.I = []; this.r = rng(seed); this.n = 0; }
  /**
   * One twig: base point, direction it grows, width axis, length, width; `sag`
   * bends it over its length. nrm(p) gives the crown's soft normal.
   */
  card(kind, o, dir, side, len, wid, nrm, col, wind, ao, { sag = 0, cell = -1, segs = 1 } = {}) {
    const r = this.r, i0 = this.n; const cl = cell < 0 ? Math.floor(r() * 4) : cell; const cu = (cl & 1) * 0.5, cv = cl >> 1 ? 0 : 0.5; const ph = r(); const fl = r() < 0.5 ? 1 : 0; const D = _d.set(dir[0], dir[1], dir[2]).normalize(), S = _s.set(side[0], side[1], side[2]).normalize(); let px = o[0], py = o[1], pz = o[2]; const L = LF[kind];
    for (let j = 0; j <= segs; j++) {
      const v = j / segs; if (j) { px += (D.x * len) / segs; py += (D.y * len) / segs; pz += (D.z * len) / segs; } for (const u of [0, 1]) { const k = (u - 0.5) * wid; const p = [px + S.x * k, py + S.y * k, pz + S.z * k]; this.P.push(...p); this.N.push(...(typeof nrm === 'function' ? nrm(p) : nrm)); this.L.push(cu + 0.003 + (fl ? 1 - u : u) * 0.494, cv + 0.5 - 0.003 - v * 0.494, L); this.C.push(col[0], col[1], col[2]); this.F.push((typeof wind === 'function' ? wind(p) : wind) * (0.75 + 0.35 * v), ph, clamp(ao * (0.86 + 0.14 * v))); }
      if (j < segs) { const a = i0 + j * 2; this.I.push(a, a + 1, a + 3, a, a + 3, a + 2); D.y -= sag / segs; D.normalize(); }
    } this.n += (segs + 1) * 2;
  }
  geo() { const g = new THREE.BufferGeometry(); const f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.P, 3)); g.setAttribute('normal', f(this.N, 3)); g.setAttribute('aLf', f(this.L, 3)); g.setAttribute('color', f(this.C, 3)); g.setAttribute('aFol', f(this.F, 3)); g.setIndex(this.I); return g; }
}
const _d = new V3(), _s = new V3();
const lin = (c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
const vary = (c, r, a = 0.18) => { const v = 1 + (r() - 0.5) * a * 2, w = 1 + (r() - 0.5) * a * 0.6; return [c[0] * v * w, c[1] * v, c[2] * v / w]; };
const norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** width axis for a card growing along d, rolled at random around it */
const roll = (d, r, amt = 1) => { const n = norm(d); let s = norm(cross(n, Math.abs(n[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])); const u = cross(s, n); const a = (r() - 0.5) * Math.PI * amt; return [s[0] * Math.cos(a) + u[0] * Math.sin(a), s[1] * Math.cos(a) + u[1] * Math.sin(a), s[2] * Math.cos(a) + u[2] * Math.sin(a)]; };
/** crown normal: away from a low core, lifted a little to the sky */
const crown = (c, up = 0.3) => (p) => { const n = [p[0] - c[0], p[1] - c[1] + up, p[2] - c[2]]; return norm(n); };

// Each kind returns { trunk, low, leaves, leavesFar, r }: Build trunks, leaf geometries.
export const TREES = {
  broad(seed, { h = 8, r = 3, color = '#6f9440', bark = '#6b5b4a', leaf = 'broad', dens = 1, trunk = 0.2 } = {}) {
    const R = rng(seed); const b = new Build(seed), b2 = new Build(seed); const c = new Cards(seed + 1), f = new Cards(seed + 2); const col = lin(color); const lean = R.range(-0.3, 0.3), lz = R.range(-0.25, 0.25); const small = h < 4.5; const th = h * (small ? 0.3 : 0.36); const cy = h * 0.65, ry = h * 0.35; const core = [lean, h * 0.52, lz]; const nr = crown(core, r * 0.25); const st = { color: bark, pat: 'bark', rough: 0.95 };
    const T = [[0, -0.4, 0], [lean * 0.15 + 0.04, th * 0.5, 0.05], [lean * 0.5, th, lz * 0.4], [lean, h * 0.62, lz], [lean * 1.1, h * 0.86, lz]]; const tr = (t) => trunk * (0.7 * Math.exp(-t * 16) + 1.05 - t * 0.98) + 0.012; for (const [q, sg, sp] of [[b, 10, 18], [b2, 5, 6]]) q.with(st, () => q.tube(T, tr, { seg: sg, steps: sp }));
    const onT = (y) => { const k = clamp((y + 0.4) / (h * 0.86 + 0.4)); return [lerp(0, lean, k ** 1.3), y, lerp(0.02, lz, k ** 1.3)]; }; const leafy = dens > 0.15; const amt = Math.min(1.25, leafy ? 0.55 + dens * 0.45 : dens); const size = r * 0.5 * (small ? 1.15 : 1); const wind = (p) => clamp((p[1] - th * 0.8) / h + 0.25);
    const put = (p, out, s, n) => { const e = [(p[0] - core[0]) / r, (p[1] - core[1]) / (h * 0.5), (p[2] - core[2]) / r]; const q = Math.min(1, Math.hypot(...e)); const ao = clamp(0.18 + 0.82 * q ** 1.6 * (0.78 + 0.22 * clamp(e[1] + 0.5))); for (let i = 0; i < n; i++) { if (R() > amt) continue; const d = norm([out[0] + R.range(-0.75, 0.75), out[1] + R.range(-0.45, 0.8), out[2] + R.range(-0.75, 0.75)]); const L = s * R.range(0.8, 1.2); c.card(leaf, [p[0] - d[0] * L * 0.25, p[1] - d[1] * L * 0.25, p[2] - d[2] * L * 0.25], d, roll(d, R, 1), L, L * 0.98, nr, vary(col, R), wind, ao, { sag: R.range(0, 0.35) }); } };
    const limbs = small ? 6 : 9; for (let i = 0; i < limbs; i++) {
      const a = i * 2.39996 + R() * 0.7, el = lerp(-0.12, 1.25, i / (limbs - 1)) + R.range(-0.12, 0.12); const y0 = lerp(th * 0.92, h * 0.66, i / limbs); const p0 = onT(y0); const k = R.range(0.72, 0.9); const e = [core[0] + Math.cos(a) * Math.cos(el) * r * k, cy + Math.sin(el) * ry * 0.86 - 0.05 * h, core[2] + Math.sin(a) * Math.cos(el) * r * k]; const m = [lerp(p0[0], e[0], 0.5), lerp(p0[1], e[1], 0.62) + 0.03 * h, lerp(p0[2], e[2], 0.5)]; const rad = trunk * lerp(0.52, 0.28, i / limbs); const pts = [p0, m, e];
      b.with(st, () => b.tube(pts, (t) => rad * (1 - t * 0.86) + 0.008, { seg: 5, steps: 6, solid: false })); b2.with(st, () => b2.tube(pts, (t) => rad * (1 - t * 0.86) + 0.012, { seg: 3, steps: 2, solid: false }));
      const subs = small ? 3 : 5; for (let j = 0; j < subs; j++) { const t = lerp(0.42, 0.98, j / (subs - 1)); const s = t < 0.5 ? [lerp(p0[0], m[0], t * 2), lerp(p0[1], m[1], t * 2), lerp(p0[2], m[2], t * 2)] : [lerp(m[0], e[0], t * 2 - 1), lerp(m[1], e[1], t * 2 - 1), lerp(m[2], e[2], t * 2 - 1)]; const o = norm([s[0] - core[0], (s[1] - core[1]) * 0.8, s[2] - core[2]]); const sd = j % 2 ? 1 : -1; const d = norm([o[0] * 0.8 - Math.sin(a) * sd * 0.8 * (j < subs - 1 ? 1 : 0.1), o[1] * 0.7 + R.range(0.05, 0.6), o[2] * 0.8 + Math.cos(a) * sd * 0.8 * (j < subs - 1 ? 1 : 0.1)]); const L = r * R.range(0.3, 0.46); const q = [s[0] + d[0] * L, s[1] + d[1] * L, s[2] + d[2] * L]; b.with(st, () => b.tube([s, [lerp(s[0], q[0], 0.5), lerp(s[1], q[1], 0.5) + L * 0.06, lerp(s[2], q[2], 0.5)], q], (v) => rad * 0.36 * (1 - v * 0.8) + 0.005, { seg: 3, steps: 3, solid: false }));
        if (!leafy) for (let z = 0; z < 4; z++) { const g = 0.4 + z * 0.2, w = norm([d[0] + R.range(-0.9, 0.9), d[1] + R.range(-0.2, 0.9), d[2] + R.range(-0.9, 0.9)]); const a0 = [lerp(s[0], q[0], g), lerp(s[1], q[1], g), lerp(s[2], q[2], g)]; const l2 = L * R.range(0.45, 0.8); b.with(st, () => b.tube([a0, [a0[0] + w[0] * l2 * 0.5, a0[1] + w[1] * l2 * 0.5 + 0.02, a0[2] + w[2] * l2 * 0.5], [a0[0] + w[0] * l2, a0[1] + w[1] * l2 + 0.05, a0[2] + w[2] * l2]], (v) => 0.012 * (1 - v * 0.7), { seg: 3, steps: 2, solid: false })); }
        put([lerp(s[0], q[0], 0.35), lerp(s[1], q[1], 0.35), lerp(s[2], q[2], 0.35)], d, size, 2); put([lerp(s[0], q[0], 0.8), lerp(s[1], q[1], 0.8), lerp(s[2], q[2], 0.8)], d, size, 3); put(q, d, size * 0.92, 3); }
      if (leafy) put(e, norm([e[0] - core[0], e[1] - core[1], e[2] - core[2]]), size, 2);
    }
    // a lighter crown for the distance: fewer, larger sprays on the same outline
    const n2 = Math.round(86 * amt); for (let i = 0; i < n2; i++) { const u = 1 - (2 * (i + 0.5)) / n2, a = i * 2.39996, q = Math.sqrt(1 - u * u); const lump = 0.78 + 0.2 * Math.sin(a * 1.7 + u * 5) + R.range(-0.08, 0.08); const e = [Math.cos(a) * q, u, Math.sin(a) * q]; const p = [core[0] + e[0] * r * lump, cy + e[1] * ry * lump, core[2] + e[2] * r * lump]; const d = norm([e[0] + R.range(-0.5, 0.5), e[1] * 0.8 + R.range(-0.2, 0.7), e[2] + R.range(-0.5, 0.5)]); const L = r * 0.72 * R.range(0.85, 1.15); f.card(leaf, [p[0] - d[0] * L * 0.55, p[1] - d[1] * L * 0.55, p[2] - d[2] * L * 0.55], d, roll(d, R, 1), L, L, nr, vary(col, R), wind, clamp(0.5 + 0.5 * lump * (0.7 + 0.3 * u))); }
    return { trunk: b, low: b2, leaves: c.geo(), leavesFar: f.geo(), r: trunk * 1.6 };
  },
  conifer(seed, { h = 18, r = 3, color = '#3d6136', bark = '#5b4535', trunk = 0, start = 0.16, layers = 0, per = 8, droop = 0.3, leaf = 'fir' } = {}) {
    trunk ||= h * 0.0165 + 0.04; const R = rng(seed); const b = new Build(seed), b2 = new Build(seed); const c = new Cards(seed + 1), f = new Cards(seed + 2); const col = lin(color).map((v) => v * 1.25); const st = { color: bark, pat: 'bark', rough: 0.95 }; const T = [[0, -0.6, 0], [0, h * 0.3, 0], [0.05, h * 0.7, 0.05], [0, h * 0.985, 0]]; for (const [q, sg, sp] of [[b, 10, 14], [b2, 5, 5]]) q.with(st, () => q.tube(T, (t) => trunk * (0.7 * Math.exp(-t * 26) + 1 - t * 0.97) + 0.012, { seg: sg, steps: sp }));
    const nl = Math.max(14, Math.round(((h * (1 - start)) / (r * 0.21)) * 0.95)); const go = (C, N, P, near) => { for (let l = 0; l < N; l++) { const t = l / (N - 1); const y = lerp(h * start, h * 0.965, t ** 0.93); const env = r * (1 - t) ** 0.86 * (t < 0.08 ? 0.72 + t * 3.5 : 1) + 0.16; const n = Math.max(3, Math.round(P * (1 - t * 0.5))); for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + l * 2.4 + R() * 0.55; const L = env * R.range(0.78, 1.14); const dy = -droop * (1 - t) - R() * 0.16 + t * 0.55; const d = norm([Math.cos(a), dy, Math.sin(a)]); const sd = [-Math.sin(a), 0, Math.cos(a)]; const tw = R.range(-0.28, 0.28); const s1 = [sd[0] * Math.cos(tw), Math.sin(tw), sd[2] * Math.cos(tw)]; const o = [d[0] * 0.02, y + R.range(-0.1, 0.1), d[2] * 0.02]; const nm = (p) => norm([p[0], 0.62 * L + (p[1] - y) * 0.6, p[2]]); const w = (p) => 0.08 + 0.4 * (Math.hypot(p[0], p[2]) / r) + t * 0.45; const cv = vary(col, R, 0.14).map((v) => v * lerp(0.86, 1.14, t)); const ao = 0.5 + 0.5 * t;
      if (!near) { C.card(leaf, o, d, s1, L * 1.1, L * 0.95, nm, cv, w, ao, { sag: -0.3 }); C.card(leaf, [d[0] * L * 0.2, o[1] + d[1] * L * 0.2, d[2] * L * 0.2], [d[0], d[1] - 0.45, d[2]], [sd[0] * 0.6, 0.8, sd[2] * 0.6], L * 0.85, L * 0.6, nm, cv.map((v) => v * 0.8), w, ao * 0.8); continue; }
      // a bough: twigs in pairs along it, longest at the root, drooping, with a tip
      const pairs = Math.max(1, Math.min(4, Math.round(L / 0.62))); let ty = 0; for (let j = 0; j < pairs; j++) { const q = (j + 0.35) / (pairs + 0.35); const c0 = [d[0] * L * q, y + (d[1] + 0.22 * q) * L * q, d[2] * L * q]; ty = c0[1]; const tl = L * (0.62 - 0.26 * q) * (pairs === 1 ? 1.1 : 1) * R.range(0.85, 1.15) + 0.12; for (const sg of [-1, 1]) { const sp = R.range(0.75, 1.05); const dd = norm([d[0] * 0.9 + sd[0] * sg * sp, d[1] * 0.5 - R.range(0.05, 0.3), d[2] * 0.9 + sd[2] * sg * sp]); C.card(leaf, c0, dd, roll(dd, R, 0.5), tl, tl * 0.72, nm, vary(cv, R, 0.08), w, ao * (0.55 + 0.45 * q), { sag: 0.25 }); } } void ty; C.card(leaf, [d[0] * L * 0.45, y + (d[1] + 0.12) * L * 0.45, d[2] * L * 0.45], [d[0], d[1] + 0.3, d[2]], s1, L * 0.62, L * 0.44, nm, cv, w, Math.min(1, ao * 1.15), { sag: -0.1 });
    } } for (let k = 0; k < 3; k++) C.card(leaf, [0, h * 0.93, 0], [0, 1, 0], [Math.cos(k * 1.05), 0, Math.sin(k * 1.05)], h * 0.055 + 0.28, 0.24 + h * 0.01, [0, 1, 0], col, 0.6, 1); };
    go(c, nl, per, true); go(f, Math.round(nl * 0.55), Math.max(5, per - 2), false); return { trunk: b, low: b2, leaves: c.geo(), leavesFar: f.geo(), r: trunk * 1.3 };
  },
  cypress(seed, { h = 9, r = 0.85, color = '#37512f' } = {}) {
    const R = rng(seed); const b = new Build(seed); const c = new Cards(seed + 1), f = new Cards(seed + 2); const col = lin(color).map((v) => v * 1.2); b.with({ color: '#5a4838', pat: 'bark' }, () => b.cyl(0.16, 0.05, h * 0.9, { at: [0, -0.2, 0], seg: 6 }));
    const go = (C, n, s) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const y = lerp(0.15, h * 0.93, t); const w = r * Math.sin(Math.PI * (0.13 + 0.87 * (1 - t))) ** 0.7; const a = i * 2.39996; const k = w * R.range(0.35, 0.72); const d = norm([Math.cos(a) * 0.34, 1, Math.sin(a) * 0.34]); const L = Math.max(0.45, w * 1.5) * s * R.range(0.85, 1.15); C.card('cedar', [Math.cos(a) * k, y - L * 0.35, Math.sin(a) * k], d, roll(d, R, 0.9), L, L * 0.72, (p) => norm([p[0], 0.3, p[2]]), vary(col, R, 0.14), t * 0.8, 0.45 + 0.55 * R()); } }; go(c, 120, 1); go(f, 40, 1.7); return { trunk: b, leaves: c.geo(), leavesFar: f.geo(), r: 0.4 };
  },
  umbrella(seed, { h = 11, r = 4.2, color = '#4c6b35', bark = '#8a6048' } = {}) {
    const R = rng(seed); const b = new Build(seed), b2 = new Build(seed); const c = new Cards(seed + 1), f = new Cards(seed + 2); const col = lin(color).map((v) => v * 1.15); const l = R.range(-1, 1); const st = { color: bark, pat: 'bark' }; const T = [[0, -0.4, 0], [l * 0.4, h * 0.4, 0], [l, h * 0.76, 0.2]]; for (const [q, sg, sp] of [[b, 9, 12], [b2, 5, 4]]) q.with(st, () => q.tube(T, (t) => 0.27 * (1 - t * 0.45) + 0.12 * Math.exp(-t * 14), { seg: sg, steps: sp })); const core = [l, h * 0.68, 0.2], nr = crown(core, r * 0.4); const top = (q) => h * 0.86 + (1 - q * q) * h * 0.12;
    for (let i = 0; i < 9; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.6) / 9) * 0.9; const e = [l + Math.cos(a) * r * q, top(q) - 0.25, 0.2 + Math.sin(a) * r * q]; const pts = [[l * 0.93, h * lerp(0.6, 0.74, i / 9), 0.18], [lerp(l, e[0], 0.42), h * 0.79, lerp(0.2, e[2], 0.42)], e]; b.with(st, () => b.tube(pts, (t) => 0.13 * (1 - t * 0.8), { seg: 5, steps: 6, solid: false })); b2.with(st, () => b2.tube(pts, (t) => 0.13 * (1 - t * 0.8), { seg: 3, steps: 2, solid: false })); }
    const go = (C, n, s) => { for (let i = 0; i < n; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / n); const under = i % 4 === 3; const lump = 0.12 * Math.sin(a * 2.3) + 0.1 * Math.sin(q * 13 + a); const p = [l + Math.cos(a) * r * q, top(q) + lump * r * 0.5 - (under ? 0.5 : 0), 0.2 + Math.sin(a) * r * q]; const d = norm([Math.cos(a) * (0.3 + q * 0.9) + R.range(-0.4, 0.4), under ? -0.05 : R.range(0.5, 1.1), Math.sin(a) * (0.3 + q * 0.9) + R.range(-0.4, 0.4)]); const L = r * 0.34 * s * R.range(0.8, 1.2); C.card('fir', [p[0] - d[0] * L * 0.4, p[1] - d[1] * L * 0.4, p[2] - d[2] * L * 0.4], d, roll(d, R, 1), L, L, nr, vary(col, R, 0.15), 0.55, under ? 0.35 : 0.72 + 0.28 * R()); } }; go(c, 280, 1); go(f, 90, 1.75); return { trunk: b, low: b2, leaves: c.geo(), leavesFar: f.geo(), r: 0.45 };
  },
  palm(seed, { h = 8, color = '#5f8a3c', bark = '#8b7358', fronds = 30 } = {}) {
    const R = rng(seed); const b = new Build(seed), b2 = new Build(seed); const c = new Cards(seed + 1); const col = lin(color); const lx = R.range(-1, 1), lz = R.range(-1, 1); const st = { color: bark, pat: 'bark' }; const T = [[0, -0.4, 0], [lx * 0.25, h * 0.35, lz * 0.25], [lx, h, lz]]; b.with(st, () => { b.tube(T, (t) => 0.2 * (0.9 * Math.exp(-t * 12) + 1 - t * 0.25) * (1 + 0.07 * Math.abs(Math.sin(t * h * 9))) + (t > 0.93 ? 0.09 * Math.sin(((t - 0.93) / 0.07) * 3.1) : 0), { seg: 10, steps: Math.round(h * 7) }); b.ball(0.26, { at: [lx, h, lz], seg: 8, color: '#7a6340', pat: 0 }); }); b2.with(st, () => b2.tube(T, (t) => 0.2 * (1.1 - t * 0.25), { seg: 5, steps: 5 }));
    for (let i = 0; i < fronds; i++) {
      const t0 = i / (fronds - 1); const a = i * 2.39996 + R() * 0.3; let e = lerp(1.32, -0.75, t0 ** 0.85) + R.range(-0.1, 0.1); const L = (2.75 - 0.5 * t0) * R.range(0.88, 1.12) * (h < 6.5 ? 0.88 : 1); const dead = i > fronds - 5; const base = dead ? [0.42, 0.29, 0.13] : col; const v = vary(base, R, 0.14); let px = lx, py = h + 0.12, pz = lz; const segs = 7, w = 0.52; const cell = R() < 0.5 ? 0 : 1; let prev = null; const side = [-Math.sin(a), 0, Math.cos(a)]; const tw = R.range(-0.35, 0.35);
      for (let s = 0; s <= segs; s++) { const t = s / segs; const V = 0.16 + 0.1 * t; const sx = side[0] * Math.cos(tw * t), sy = Math.sin(tw * t), sz = side[2] * Math.cos(tw * t); const row = [[px + sx * w, py + sy * w - V, pz + sz * w], [px, py, pz], [px - sx * w, py - sy * w - V, pz - sz * w]]; const nn = norm([-Math.cos(a) * Math.sin(e) * 0.7, 0.45 + Math.cos(e) * 0.55, -Math.sin(a) * Math.sin(e) * 0.7]); if (prev) for (let k = 0; k < 2; k++) { const i0 = c.n; [[prev.row[k], prev.t, k], [row[k], t, k], [row[k + 1], t, k + 1], [prev.row[k + 1], prev.t, k + 1]].forEach(([p, vv, u]) => { c.P.push(...p); const q = u === 1 ? 0 : u ? -0.45 : 0.45; c.N.push(...norm([nn[0] + side[0] * q, nn[1], nn[2] + side[2] * q])); c.L.push(cell * 0.5 + 0.004 + u * 0.246, 0.996 - vv * 0.985, LF.frond); c.C.push(...v); c.F.push(0.3 + vv * 1.0, (i * 0.37) % 1, dead ? 0.6 : clamp(0.45 + 0.4 * vv + 0.25 * (1 - t0))); }); c.I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); c.n += 4; } prev = { row, t }; px += (Math.cos(a) * Math.cos(e) * L) / segs; pz += (Math.sin(a) * Math.cos(e) * L) / segs; py += (Math.sin(e) * L) / segs; e -= (0.2 + t * 0.16) * (1 - 0.3 * t0); }
    } const g = c.geo(); return { trunk: b, low: b2, leaves: g, r: 0.3 };
  },
  bush(seed, { r = 0.9, color = '#58783a', leaf = 'box', bloom = false } = {}) {
    const c = new Cards(seed + 1), f = new Cards(seed + 2); const R = rng(seed); const hs = {}; new THREE.Color(color).getHSL(hs); const flow = bloom || hs.h > 0.72 || (hs.h < 0.02 && hs.s > 0.5 && hs.l > 0.45); const petal = lin(color).map((v) => v * 1.15); const col = flow ? lin('#4d7434') : lin(color); if (!flow && hs.h < 0.12) leaf = 'maple'; const nr = crown([0, -0.1, 0], r * 0.3);
    const go = (C, n, s) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const u = 1 - t * 1.02, q = Math.sqrt(Math.max(0, 1 - u * u)), a = i * 2.39996; const lump = 0.86 + 0.16 * Math.sin(a * 1.9 + t * 7) + R.range(-0.06, 0.06); const e = [Math.cos(a) * q * lump, Math.max(0.02, u * 0.82 * lump), Math.sin(a) * q * lump]; const d = norm([e[0] + R.range(-0.4, 0.4), e[1] + R.range(0.05, 0.7), e[2] + R.range(-0.4, 0.4)]); const L = r * 0.62 * s * R.range(0.8, 1.2); const p = [e[0] * r - d[0] * L * 0.6, e[1] * r - d[1] * L * 0.6 + 0.04, e[2] * r - d[2] * L * 0.6]; C.card(leaf, p, d, roll(d, R, 1), L, L, nr, vary(col, R), 0.3 * u + 0.08, clamp(0.35 + 0.65 * (e[1] * 0.9 + 0.35))); if (flow && (i * 7) % 10 < 7) { const w = r * 0.36 * s * R.range(0.75, 1.2); const s1 = roll(d, R, 2); const up = cross(norm(d), norm(s1)); C.card('bloom', [e[0] * r * 1.04 - up[0] * w * 0.5, e[1] * r * 1.04 + 0.05 - up[1] * w * 0.5, e[2] * r * 1.04 - up[2] * w * 0.5], up, s1, w, w, nr, vary(petal, R, 0.12), 0.3 * u + 0.08, clamp(0.6 + 0.4 * e[1])); } } }; go(c, 64, 1); go(f, 20, 1.7); return { trunk: null, leaves: c.geo(), leavesFar: f.geo(), r: 0 };
  },
  fern(seed, { r = 0.7, color = '#4f7d38' } = {}) { const c = new Cards(seed + 1); const R = rng(seed); const col = lin(color).map((v) => v * 1.15); for (let i = 0; i < 9; i++) { const a = i * 2.39996 + R() * 0.4; const L = r * R.range(1.05, 1.5); const up = i < 3 ? 1.6 : 0.95; c.card('fern', [Math.cos(a) * 0.03, 0.02, Math.sin(a) * 0.03], [Math.cos(a), up, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)], L, L * 0.72, (p) => norm([p[0] * 0.6, 0.7, p[2] * 0.6]), vary(col, R, 0.14), (p) => clamp(p[1] / r) * 0.35, 0.9, { sag: 1.5, segs: 4 }); } return { trunk: null, leaves: c.geo(), r: 0 }; },
};

const protoCache = new Map();
/**
 * Plant many of one kind. spots: [{x,y,z,s,ry,tint}]. Grouped into cells so
 * off-screen woods cost nothing. Returns a group; pushes trunk colliders.
 */
export function plant(kind, opts, spots, { variants = 4, cell = 64, cast = true, colliders = null, seed = 5, lod = 40 } = {}) {
  const grp = new THREE.Group(); const key = kind + JSON.stringify(opts) + seed; let ps = protoCache.get(key); if (!ps) { ps = Array.from({ length: variants }, (_, i) => { const t = TREES[kind](seed + i * 101, opts); return { ...t, trunkGeo: t.trunk ? t.trunk.geometry() : null, lowGeo: t.low ? t.low.geometry() : null }; }); protoCache.set(key, ps); }
  const M = leafMats(lod); const cells = new Map(); spots.forEach((s, i) => { const k = `${Math.floor(s.x / cell)},${Math.floor(s.z / cell)},${i % variants}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(s); }); const lods = []; const rnd = rng(seed * 31 + spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
  for (const [k, list] of cells) {
    const p = ps[+k.split(',')[2]]; const tints = list.map((s) => { const w = 0.9 + rnd() * 0.2, h = (rnd() - 0.5) * 0.12; c.set(s.tint || '#fff'); return [c.r * w * (1 + h), c.g * w, c.b * w * (1 - h)]; });
    const mk = (geo, mat, dep) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((s, i) => { const sz = s.s ?? 1; m.compose(v.set(s.x, s.y, s.z), q.setFromAxisAngle(up, s.ry ?? i * 2.4), sc.set(sz, sz * (s.sy ?? 1), sz)); im.setMatrixAt(i, m); if (dep) im.setColorAt(i, c.setRGB(...tints[i])); }); im.castShadow = cast; im.receiveShadow = true; if (dep) im.customDepthMaterial = dep; im.computeBoundingSphere(); im.userData.static = true; grp.add(im); return im; };
    const near = [], low = []; if (p.trunkGeo) { const t = mk(p.trunkGeo, solid()); if (p.lowGeo) { near.push(t); low.push(mk(p.lowGeo, solid())); } }
    let big; if (p.leavesFar) { const n = mk(p.leaves, M[0], M[0].userData.depth); n.castShadow = false; near.push(n); big = mk(p.leavesFar, M[1], M[1].userData.depth); } else { big = mk(p.leaves, M.one ||= one(M), M.one.userData.depth); }
    if (near.length) lods.push({ c: big.boundingSphere.center.clone(), r: big.boundingSphere.radius, d: lod, near, low });
    if (colliders && p.r) for (const s of list) colliders.push({ x: s.x, z: s.z, y: s.y, r: p.r * (s.s ?? 1), h: 4 * (s.s ?? 1) });
  }
  grp.userData.lods = lods; return grp;
}
/** Kinds with a single build: the far material with its swap distance at zero, so it always shows. */
function one(M) { const m = M[1].clone(); m.defines = { ...M[1].defines }; const u = { value: new THREE.Vector2(-1, -1) }; const wrap = (src, dst) => { dst.onBeforeCompile = (s, r) => { src.onBeforeCompile(s, r); s.uniforms.uLod = u; }; dst.customProgramCacheKey = src.customProgramCacheKey; }; wrap(M[1], m); m.alphaToCoverage = true; const d = M[1].userData.depth.clone(); wrap(M[1].userData.depth, d); m.userData = { depth: d }; return m; }
export { lin };

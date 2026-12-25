// The sky: single-scattering atmosphere plus ray-marched volumetric clouds,
// baked in strips into one texture, then reused by the dome, the fog, the water
// and image-based lighting. Expensive once, free afterwards.
import * as THREE from 'three';
import { G, pick } from './globals.js';
import { NOISE, SKYUV } from './glsl.js';

const W = 2048, H = 1024;

function noiseVolume(n = 48) {
  // tileable Perlin-Worley-ish volume: R shape, G/B/A finer worley octaves
  const data = new Uint8Array(n * n * n * 4);
  const cells = [4, 8, 16].map((c) => { const p = new Float32Array(c * c * c * 3); for (let i = 0; i < p.length; i++) { const s = Math.sin(i * 12.9898 + c * 78.233) * 43758.5453; p[i] = s - Math.floor(s); } return { c, p }; });
  const wor = ({ c, p }, x, y, z) => {
    x *= c; y *= c; z *= c; const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let m = 9;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const a = (xi + dx + c) % c, b = (yi + dy + c) % c, e = (zi + dz + c) % c; const i = (e * c * c + b * c + a) * 3;
      const ex = xi + dx + p[i] - x, ey = yi + dy + p[i + 1] - y, ez = zi + dz + p[i + 2] - z; const d = ex * ex + ey * ey + ez * ez; if (d < m) m = d;
    }
    return 1 - Math.min(1, Math.sqrt(m));
  };
  let o = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, w = z / n; const a = wor(cells[0], u, v, w), b = wor(cells[1], u, v, w), c = wor(cells[2], u, v, w);
    data[o++] = 255 * Math.min(1, a * 0.625 + b * 0.25 + c * 0.125 + 0.12); data[o++] = 255 * a; data[o++] = 255 * b; data[o++] = 255 * c;
  }
  const t = new THREE.Data3DTexture(data, n, n, n); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

const bakeFrag = /* glsl */`
precision highp float; precision highp sampler3D;
in vec2 vUv; out vec4 o;
uniform sampler3D uVol; uniform vec3 uSun; uniform vec3 uTint, uHorizon, uZenith, uGround, uCloudCol, uCloudDark, uNight; uniform vec4 uP; uniform vec4 uC; uniform vec4 uC2; uniform vec3 uSunC;
// uP: rayleigh, mie, art mix, exposure   uC: cover, density, base km, thickness km   uC2: scale, seed, cirrus, cloud light
${NOISE}
const float R0=6371., R1=6431.;
vec2 rsi(vec3 o_,vec3 d,float r){ float b=dot(o_,d), c=dot(o_,o_)-r*r, h=b*b-c; if(h<0.) return vec2(1e5,-1e5); h=sqrt(h); return vec2(-b-h,-b+h); }
vec3 atmos(vec3 rd){ vec3 ro=vec3(0,R0+.2,0); vec2 t=rsi(ro,rd,R1); vec2 g=rsi(ro,rd,R0); float e=t.y; if(g.x>0.) e=min(e,g.x);
  vec3 bR=vec3(5.8e-3,13.5e-3,33.1e-3)*uP.x, bO=vec3(.65e-3,1.88e-3,.085e-3); float bM=4.e-3*uP.y; const int N=20; float ds=e/float(N); vec3 od=vec3(0), sR=vec3(0), sM=vec3(0);
  for(int i=0;i<N;i++){ vec3 p=ro+rd*ds*(float(i)+.5); float h=length(p)-R0; vec3 dn=vec3(exp(-h/8.),exp(-h/1.2),max(0.,1.-abs(h-25.)/15.))*ds; od+=dn;
    vec2 tl=rsi(p,uSun,R1); vec2 gl=rsi(p,uSun,R0*.9985); float sh=gl.x>0.?0.:1.; float dl=tl.y/6.; vec3 ol=vec3(0); for(int j=0;j<6;j++){ vec3 q=p+uSun*dl*(float(j)+.5); float hq=length(q)-R0; ol+=vec3(exp(-hq/8.),exp(-hq/1.2),max(0.,1.-abs(hq-25.)/15.))*dl; }
    vec3 tau=bR*(od.x+ol.x)+bM*1.1*(od.y+ol.y)+bO*(od.z+ol.z); vec3 a=exp(-tau)*sh; sR+=a*dn.x; sM+=a*dn.y; }
  float mu=dot(rd,uSun), g1=.76; float pR=.0597*(1.+mu*mu); float pM=.1194*((1.-g1*g1)*(1.+mu*mu))/((2.+g1*g1)*pow(1.+g1*g1-2.*g1*mu,1.5));
  return 22.*(sR*bR*pR+sM*bM*pM); }
float dens(vec3 p,float lod){ float h=(p.y-uC.z)/uC.w; if(h<0.||h>1.) return 0.; vec3 q=p*uC2.x+vec3(uC2.y,0,uC2.y*1.7);
  float cov=fbm2(q.xz*.32+3.); cov=smoothstep(1.-uC.x-.12,1.-uC.x+.28,cov); if(cov<=0.) return 0.; float prof=smoothstep(0.,.12,h)*smoothstep(1.,.25+.4*cov,h);
  vec4 n=texture(uVol,q*vec3(.42,.6,.42)); float d=n.r*prof*cov-(.36); if(d<=0.) return 0.;
  if(lod<1.){ vec4 m=texture(uVol,q*2.3+n.g*.15); d-=(1.-m.g*.55-m.b*.45)*.34*(1.-d*.8); vec4 m2=texture(uVol,q*6.1+m.g*.1); d-=(1.-m2.g)*.10*(1.-d); } return max(0.,d)*uC.y; }
vec4 clouds(vec3 rd,vec3 sky){ if(rd.y<.012||uC.x<=.001) return vec4(0); float t0=uC.z/rd.y, t1=(uC.z+uC.w)/rd.y; t1=min(t1,t0+uC.w*7.); float n=84.; float ds=(t1-t0)/n; float jit=h21(gl_FragCoord.xy); float t=t0+ds*jit; float T=1.; vec3 L=vec3(0); float mu=dot(rd,uSun); vec3 sd=normalize(vec3(uSun.x,max(uSun.y,.06),uSun.z));
  float ph=mix(.9/pow(1.+.64-1.6*mu,1.5)*.36,.55,.55)+.35*pow(max(mu,0.),24.); float far=0.;
  for(float i=0.;i<n;i++){ vec3 p=rd*t; float d=dens(p,0.); if(d>.001){ float s=0.; float st=uC.w*.07; vec3 q=p; for(int j=0;j<6;j++){ q+=sd*st; s+=dens(q,float(j)-1.)*st; st*=1.55; }
      float h=clamp((p.y-uC.z)/uC.w,0.,1.); float be=exp(-s*7.); float pw=1.-exp(-d*12.); float sunUp=smoothstep(-.12,.12,uSun.y); vec3 li=uCloudCol*uSunC*(be*1.5+exp(-s*1.7)*.55)*ph*uC2.w*(0.45+.55*pw)*1.9*sunUp+(uCloudDark*.62+sky*.28)*(.45+.75*h);
      float a=exp(-d*ds*14.); L+=T*(1.-a)*li; if(far==0.) far=t; T*=a; if(T<.01) break; } t+=ds; }
  float fade=exp(-max(0.,far-6.)*.035); return vec4(mix(sky*(1.-T),L,fade),(1.-T)*1.); }
void main(){ float v=vUv.y*2.-1.; float el=sign(v)*v*v*1.5707963; float az=(vUv.x-.5)*6.2831853; vec3 rd=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)); vec3 r2=vec3(rd.x,max(rd.y,.002),rd.z); r2=normalize(r2);
  vec3 c=atmos(r2)*uTint; float e=clamp(r2.y,0.,1.); vec3 art=mix(uHorizon,uZenith,pow(e,.42)); float mu=max(dot(r2,uSun),0.); art+=uSunC*(pow(mu,5.)*.16*exp(-e*2.5)+pow(mu,60.)*.35); c=mix(c,art,uP.z)+uNight*mix(1.6,.7,pow(e,.4));
  // thin high cloud
  if(uC2.z>0.&&rd.y>.01){ vec2 q=rd.xz/(rd.y+.12)*1.1+uC2.y; float w=fbm2(q*vec2(1.2,.5)+fbm2(q*1.4)*1.6); float ci=smoothstep(.48,.95,w)*uC2.z*smoothstep(.01,.2,rd.y); c=mix(c,uCloudCol*uSunC*(.55+.9*pow(mu,8.))*uC2.w*.8+c*.3,ci*.6); }
  vec4 cl=clouds(rd,c); c=c*(1.-cl.a)+cl.rgb;
  if(rd.y<0.){ vec3 g=uGround; c=mix(c,g,smoothstep(0.,-.25,rd.y)); }
  c=max(c,vec3(0))*uP.w; float mx=max(c.r,max(c.g,c.b)); c*=(mx>1.2?(1.2+(mx-1.2)/(1.+(mx-1.2)*.55))/mx:1.); o=vec4(c,1.); }`;

const domeFrag = /* glsl */`
precision highp float; in vec3 vD; out vec4 o; uniform sampler2D uSky,uSkyB; uniform float uMix; uniform vec3 uSunDir,uSunCol; uniform float uSkyGain,uTime,uStars,uDisc,uMoon,uDrift,uAurora; uniform vec3 uMoonDir;
${NOISE}${SKYUV}
vec3 star(vec3 d){ vec3 c=vec3(0); for(int k=0;k<2;k++){ float s=k==0?140.:260.; vec3 p=d*s; vec3 i=floor(p); vec3 f=fract(p)-.5; float h=h31(i+float(k)*17.); if(h>.968){ vec3 o_=(vec3(h31(i+1.3),h31(i+2.7),h31(i+4.1))-.5)*.5; float r=length(f-o_); float tw=.75+.25*sin(uTime*(1.+h31(i+9.)*3.)+h*400.); float m=pow(h31(i+5.),5.); c+=mix(vec3(.75,.85,1.),vec3(1.,.86,.7),h31(i+7.))*exp(-r*r*(k==0?110.:160.))*(.45+3.2*m)*tw; } } return c; }
void main(){ vec3 d=normalize(vD); vec2 uv=skyUV(d); vec3 c=mix(textureLod(uSky,uv,0.).rgb,textureLod(uSkyB,uv,0.).rgb,uMix)*uSkyGain;
  float lum=dot(c,vec3(.3,.6,.1)); if(uStars>0.&&d.y>-.02){ float a=uStars*smoothstep(-.02,.25,d.y); float mw=fbm3(d*3.+vec3(0,uDrift,0)); float band=exp(-pow(dot(d,normalize(vec3(.5,.35,-.8)))*3.2,2.)); float dust=smoothstep(.35,.75,fbm3(d*7.)); c+=a*((star(d)*1.6+star(d.zxy*1.31+.17)*.9)*(1.+band*2.6)+vec3(.13,.14,.21)*band*(.25+1.3*mw)*(1.-.7*dust)*.8+vec3(.16,.11,.08)*pow(band,3.)*(1.-dust)*.5)*smoothstep(.5,.12,lum); }
  if(uAurora>0.){ float el=d.y; float az=atan(d.z,d.x); float w=fbm2(vec2(az*2.2+uTime*.02,uTime*.03)); float cur=exp(-pow((el-.32-w*.25)*5.,2.))*(.4+.6*vn2(vec2(az*22.+w*8.,uTime*.3))); c+=uAurora*cur*mix(vec3(.1,.9,.55),vec3(.5,.25,.9),smoothstep(.3,.7,el)); }
  float mu=dot(d,uSunDir); c+=uSunCol*uDisc*(smoothstep(.99985,.99994,mu)*9.+pow(max(mu,0.),900.)*1.2)*smoothstep(-.02,.01,d.y);
  if(uMoon>0.){ float m=dot(d,uMoonDir); vec3 cr=normalize(d-uMoonDir*m); float r=acos(clamp(m,-1.,1.))/.022; if(r<1.){ float t=fbm3(d*160.); c=mix(c,vec3(.95,.94,.88)*(1.1-.55*smoothstep(.45,.7,t))*uMoon*1.6,smoothstep(1.,.93,r)); } c+=vec3(.6,.7,.95)*uMoon*exp(-max(r-1.,0.)*.42)*.13; }
  o=vec4(min(c,vec3(40.)),1.); }`;

const quadVert = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

export const SKY_DEFAULT = {
  sunAz: 0.6, sunEl: 0.6, rayleigh: 1, mie: 1, art: 0.6, zenith: '#3570ba', horizon: '#cbdeea', tint: '#ffffff', ground: '#5a5648', night: '#000000', exposure: 1,
  cover: 0.45, density: 1, cloudBase: 1.6, cloudThick: 1.5, cloudScale: 0.55, seed: 1, cirrus: 0.25, cloudLight: 1, cloudCol: '#ffffff', cloudDark: '#7d8ca3', sun: '#fff1dc',
};

export class Sky {
  constructor(renderer) {
    this.r = renderer; this.vol = noiseVolume();
    const rt = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false });
    this.a = rt(); this.b = rt(); this.cur = this.a;
    const c = () => ({ value: new THREE.Color() }), v4 = () => ({ value: new THREE.Vector4() });
    this.bakeMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: quadVert, fragmentShader: bakeFrag, depthTest: false, depthWrite: false,
      uniforms: { uVol: { value: this.vol }, uSun: { value: new THREE.Vector3() }, uTint: c(), uHorizon: c(), uZenith: c(), uGround: c(), uCloudCol: c(), uCloudDark: c(), uNight: c(), uSunC: c(), uP: v4(), uC: v4(), uC2: v4() } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bakeMat); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, depthTest: true,
      uniforms: { ...pick('uSunDir', 'uSunCol', 'uSkyGain', 'uTime'), uSky: { value: this.a.texture }, uSkyB: { value: this.b.texture }, uMix: { value: 0 }, uStars: { value: 0 }, uDisc: { value: 1 }, uMoon: { value: 0 }, uMoonDir: { value: new THREE.Vector3(-0.5, 0.45, -0.6).normalize() }, uDrift: { value: 0 }, uAurora: { value: 0 } },
      vertexShader: 'out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; gl_Position.z=p.w*.99999; }', fragmentShader: domeFrag }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 900;
    this.pm = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene(); this.envMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: { uSky: { value: null }, uGain: { value: 1 } }, vertexShader: 'out vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `precision highp float; in vec3 vD; out vec4 o; uniform sampler2D uSky; uniform float uGain; ${SKYUV} void main(){ o=vec4(min(textureLod(uSky,skyUV(normalize(vD)),2.).rgb*uGain,vec3(24.)),1.); }` });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), this.envMat)); this.env = null; this.job = null;
  }
  _uniforms(s) {
    const u = this.bakeMat.uniforms; const p = { ...SKY_DEFAULT, ...s };
    u.uSun.value.set(Math.cos(p.sunEl) * Math.cos(p.sunAz), Math.sin(p.sunEl), Math.cos(p.sunEl) * Math.sin(p.sunAz));
    u.uTint.value.set(p.tint); u.uHorizon.value.set(p.horizon); u.uZenith.value.set(p.zenith); u.uGround.value.set(p.ground); u.uCloudCol.value.set(p.cloudCol); u.uCloudDark.value.set(p.cloudDark); u.uNight.value.set(p.night); u.uSunC.value.set(p.sun);
    u.uP.value.set(p.rayleigh, p.mie, p.art, p.exposure); u.uC.value.set(p.cover, p.density, p.cloudBase, p.cloudThick); u.uC2.value.set(p.cloudScale, p.seed, p.cirrus, p.cloudLight);
    return p;
  }
  _strip(rt, i, n) {
    const r = this.r, old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false;
    const y0 = Math.floor((H * i) / n), y1 = Math.floor((H * (i + 1)) / n); rt.scissorTest = true; rt.scissor.set(0, y0, W, y1 - y0); rt.texture.generateMipmaps = i === n - 1;
    r.setRenderTarget(rt); r.render(this.qs, this.qc); rt.scissorTest = false; r.setRenderTarget(old); r.autoClear = ac;
  }
  /** Bake a sky; resolves when done. With `fade` seconds it cross-fades from the current one. */
  async bake(s, { fade = 0, strips = 16, frame = () => new Promise((ok) => requestAnimationFrame(ok)) } = {}) {
    while (this.job) await this.job; let done; this.job = new Promise((ok) => { done = ok; });
    try {
      const next = this.cur === this.a ? this.b : this.a; const n = fade ? strips * 3 : strips;
      for (let i = 0; i < n; i++) { this._uniforms(s); this._strip(next, i, n); if (i % (fade ? 1 : 4) === 0) await frame(); }
      const u = this.dome.material.uniforms; const toB = next === this.b;
      if (fade) { const t0 = performance.now(); for (;;) { const t = Math.min(1, (performance.now() - t0) / 1000 / fade); u.uMix.value = toB ? t : 1 - t; if (t >= 1) break; await frame(); } }
      u.uMix.value = toB ? 1 : 0; this.cur = next; G.uSky.value = next.texture; this.refreshEnv();
    } finally { this.job = null; done(); }
  }
  refreshEnv() { this.envMat.uniforms.uSky.value = this.cur.texture; const e = this.pm.fromScene(this.envScene, 0, 0.1, 50); this.env?.dispose(); this.env = e; if (this.target) this.target.environment = e.texture; }
}

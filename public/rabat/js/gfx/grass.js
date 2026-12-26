// GPU grass. Three wrapped clouds that sit where the camera looks: single blades
// close by, scanned-looking tufts out to the far meadow, and wildflowers in
// drifts. Every blade takes its colour from the ground it stands on, so turf and
// grass are one thing. Height and density come from the terrain's textures.
import * as THREE from 'three';
import { hook } from './materials.js';
import { NOISE } from './glsl.js';
import { G } from './globals.js';
import { LEAVES, leafA, leafN } from './tex.js';
import { rng } from '../core/math.js';

function cloud(count, seg, seed, card, clump = 7, spread = 0.006) {
  const g = new THREE.InstancedBufferGeometry(); const P = [], I = [];
  if (card) { for (let i = 0; i <= seg; i++) P.push(-0.5, i / seg, 0, 0.5, i / seg, 0); for (let i = 0; i < seg; i++) { const a = i * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
  else { for (let i = 0; i <= seg; i++) { const t = i / seg; const w = 1 - t * t * 0.8; if (i === seg) P.push(0, 1, 0); else P.push(-w, t, 0, w, t, 0); } for (let i = 0; i < seg - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const l = (seg - 1) * 2; I.push(l, l + 1, l + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const r = rng(seed); const a = new Float32Array(count * 4), b = new Float32Array(count * 4); const cl = []; for (let i = 0; i < count; i++) { if (i % clump === 0 || !cl.length) { cl[0] = r(); cl[1] = r(); cl[2] = r(); } a.set([(cl[0] + (r() - 0.5) * spread + 1) % 1, (cl[1] + (r() - 0.5) * spread + 1) % 1, r() * 6.283, r()], i * 4); b.set([r(), r(), cl[2], r()], i * 4); }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = count; return g;
}

const HEAD = `attribute vec4 aA,aB; uniform sampler2D uGr,uHt,uW; uniform vec4 uRect; uniform vec4 uRg; uniform vec2 uSz,uWindDir; uniform vec4 uHero,uWeather; uniform vec3 uLo,uHi,uDry,uF[3],uLA[6],uLB[6]; uniform vec4 uLP[6]; varying vec3 vG; varying float vT; varying vec3 vC; varying vec4 vK; varying vec3 vTn;
${NOISE}
// the ground's own tone here: same layers, same noise as the terrain material
vec3 turf(vec2 p,vec2 uv){ vec4 w=textureLod(uW,uv,0.); int k=w.a>.5?4:w.b>.5?3:w.g>.5?2:w.r>.5?1:0; vec4 lp=uLP[k]; vec3 c=mix(uLA[k],uLB[k],smoothstep(.3,.7,fbm2(p*lp.w+float(k)*13.))); return c*mix(.84,1.12,vn2(p*.37)*.6+vn2(p*1.1)*.4); }`;
const PLACE = `
 vec2 fw=-vec2(viewMatrix[0][2],viewMatrix[2][2]); fw/=max(length(fw),.2); vec2 mid=uCam.xz+fw*uRg.x*.3; vec2 gx=mid+(fract(aA.xy-mid/uRg.x+.5)-.5)*uRg.x; vec2 uvg=(gx-uRect.xy)*uRect.zw; bool inn=uvg.x>0.&&uvg.x<1.&&uvg.y>0.&&uvg.y<1.; vec4 gr=inn?textureLod(uGr,uvg,0.):vec4(0);
 float dc=distance(gx,uCam.xz); float edge=smoothstep(uRg.x*.5,uRg.x*.4,distance(gx,mid))*smoothstep(uRg.y-.01,uRg.y+uRg.z,dc+aB.w*uRg.z*.8);`;
const WIND = `float g1=nz(gx*.07-uWindDir*uTime*.9),g2=nz(gx*.6-uWindDir*uTime*2.1); float wnd=(g1*g1*1.5+g2*.35)*uWeather.z; float gy=textureLod(uHt,uvg,0.).r; vec2 e=vec2(1.2*uRect.z,0.); vec3 tn=normalize(vec3(gy-textureLod(uHt,uvg+e.xy,0.).r,1.2,gy-textureLod(uHt,uvg+e.yx,0.).r));
 vec2 hd=gx-uHero.xz; float hr=length(hd); float push=smoothstep(uHero.w,uHero.w*.2,hr)*smoothstep(1.2,.0,abs(uHero.y-gy));`;
const TONE = `vec3 gc=turf(gx,uvg); float pn=nz(gx*.11+7.); bool grn=gc.g>gc.r*1.03; vec3 lo=grn?gc:mix(uLo,uHi,.45), hi=grn?mix(gc*1.75,uHi,.3):uHi*1.1; vec3 dr=uDry*mix(.8,1.1,aB.y); float dry=clamp(gr.b*.55*smoothstep(.25,.85,pn+(aB.x-.5)*.7),0.,.8);`;

/**
 * density(x,z,y) → [amount 0..1, height scale, dryness 0..1, flowers 0..1]
 */
export function makeGrass(terrain, { density, low = '#2f4a1e', high = '#86a644', dry = '#c2ab62', height = 0.42, mapRes = 384, flowers = ['#f2efe6', '#e2452c', '#8a62c8'], bloom = 1, q = 1 }) {
  const mr = mapRes, d = new Uint8Array(mr * mr * 4); for (let j = 0; j < mr; j++) for (let i = 0; i < mr; i++) { const x = terrain.x0 + ((i + 0.5) / mr) * terrain.size, z = terrain.z0 + ((j + 0.5) / mr) * terrain.size; const v = density(x, z, terrain.at(x, z)); for (let k = 0; k < 4; k++) d[(j * mr + i) * 4 + k] = Math.max(0, Math.min(1, v[k] || 0)) * 255; }
  const tex = new THREE.DataTexture(d, mr, mr); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; const grp = new THREE.Group(); const tu = terrain.uniforms; const C = (c) => new THREE.Color(c);
  const base = { uGr: { value: tex }, uHt: { value: terrain.hTex }, uW: tu.uW, uLA: tu.uLA, uLB: tu.uLB, uLP: tu.uLP, uRect: { value: terrain.rect }, uLo: { value: C(low) }, uHi: { value: C(high) }, uDry: { value: C(dry) }, uF: { value: flowers.map(C) }, uWindDir: G.uWindDir, uHero: G.uHero, uWeather: G.uWeather };
  const add = (geo, mat, cnt) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.userData.full = cnt; grp.add(m); return m; };
  const LIT = 'reflectedLight.directSpecular*=.45; reflectedLight.indirectSpecular*=.35*vT; float bk=pow(max(dot(-V,uSunDir),0.),4.); reflectedLight.directDiffuse+=uSunCol*diffuseColor.rgb*vec3(1.1,1.15,.6)*(.1+bk*.6)*vT*farShadow(vW);'; const SNOW = 'if(uWeather.y>0.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.89,.96),uWeather.y*smoothstep(.2,.8,vT)*.8);';

  // single blades, only where you can count them
  { const n = Math.round(150000 * q); const mat = hook(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), { key: 'blade', data: false, pattern: false, defines: { NO_WEATHER: 1 }, uniforms: { ...base, uRg: { value: new THREE.Vector4(24, 0, 0.01, 0) }, uSz: { value: new THREE.Vector2(0.0062, height * 0.92) } }, vHead: HEAD + '\nfloat nz(vec2 p){ return vn2(p); }', vNormal: 'objectNormal=vec3(0.,1.,0.);',
    vWorld: `${PLACE} float keep=step(aA.w+.001,gr.r); float t=position.y; float H=uSz.y*(.45+.75*aB.x)*(.35+1.1*gr.g)*edge*keep;
      if(H<.02) wp=vec3(0.,-9999.,0.); else { ${WIND} ${TONE} float wd=uSz.x*(.7+.7*aB.y)*(1.+dc*.09); vec2 dir=vec2(cos(aA.z),sin(aA.z)), sd=vec2(-dir.y,dir.x); vec2 tc=normalize(uCam.xz-gx+1e-4); sd=normalize(mix(sd,vec2(-tc.y,tc.x)*sign(dot(sd,vec2(-tc.y,tc.x))+1e-4),.45)); float bend=(.12+.5*aB.z*aB.w)*t*t; vec2 off=dir*bend*H+uWindDir*wnd*t*t*H*.6+normalize(hd+1e-4)*push*t*H*1.1; float yy=t*H*(1.-push*.62)*(1.-.18*wnd*t)*(1.-.22*bend);
      wp=vec3(gx.x,gy-.015,gx.y)+vec3(off.x,yy,off.y)+vec3(sd.x,0.,sd.y)*position.x*wd; vec3 cl=mix(lo*.62,hi,pow(t,1.15))*(.72+.5*aB.y); cl=mix(cl,dr*(.5+.6*t),dry); vG=cl; vT=t; vec3 nn=normalize(tn*1.2+vec3(sd.x,0.,sd.y)*position.x*.55+vec3(dir.x,0.,dir.y)*.3); vNormal=normalize((viewMatrix*vec4(nn,0.)).xyz); }`,
    fHead: 'varying vec3 vG; varying float vT;', fSurface: `normal=normalize(vNormal); wN=normalize((vec4(normal,0.)*viewMatrix).xyz); roughnessFactor=.62; diffuseColor.rgb=vG*mix(.5,1.,smoothstep(0.,.6,vT)); ${SNOW} lWrap=.6;`, fLight: LIT }); add(cloud(n, 4, 11, false), mat, n); }

  // tufts and flowers: cards from the leaf sheets
  const card = (n, L, r0, r1, wd, ht, seed, flower) => {
    const mat = hook(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, alphaToCoverage: true }), { key: flower ? 'bloom' : 'tuft', data: false, pattern: false, defines: { NO_WEATHER: 1 }, uniforms: { ...base, tLA: leafA, tLN: leafN, uRg: { value: new THREE.Vector4(L, r0, r1, bloom) }, uSz: { value: new THREE.Vector2(wd, ht) } }, vHead: HEAD + '\nfloat nz(vec2 p){ return vn2(p); }', vNormal: 'objectNormal=vec3(0.,1.,0.);',
      vWorld: `${PLACE} float t=position.y; ${flower ? `
        float kd=floor(fract(vn2(gx*.075+3.)*2.6+(aB.w-.5)*.34)*3.999); float patchy=smoothstep(.36,.62,vn2(gx*.16+21.)); float keep=step(aA.w+.001,gr.a*uRg.w*(.12+.88*patchy))*step(.45,gr.r); float H=uSz.y*(kd<.5?.72:kd<1.5?.86:kd<2.5?1.25:1.12)*(.75+.45*aB.x)*(.55+.75*gr.g)*edge*keep; float W=H*1.0;` : `
        float kd=floor(aB.y*3.999); float keep=step(aA.w+.001,gr.r); float H=uSz.y*(.7+.6*aB.x)*(.35+1.1*gr.g)*edge*keep; float W=uSz.x*(.8+.5*aB.w);`}
        if(H<.02) wp=vec3(0.,-9999.,0.); else { ${WIND} ${TONE} vec2 tc=normalize(uCam.xz-gx+1e-4); float an=(aB.z-.5)*${flower ? '1.' : '1.9'}+(aA.z-3.14)*.12; vec2 f2=vec2(tc.x*cos(an)-tc.y*sin(an),tc.x*sin(an)+tc.y*cos(an)); vec2 sd=vec2(-f2.y,f2.x); vec2 off=uWindDir*wnd*t*t*H*.5-f2*t*H*.12+normalize(hd+1e-4)*push*t*H*.9;
        wp=vec3(gx.x,gy-.03,gx.y)+vec3(off.x,t*H*(1.-push*.6),off.y)+vec3(sd.x,0.,sd.y)*position.x*W; wp.y+=dot(sd,-tn.xz/tn.y)*position.x*W;
        vec2 cc=vec2(mod(kd,2.),kd<1.5?1.:0.); vC=vec3((cc.x+.5+(position.x)*(aB.x<.5?-.985:.985))*.5,(cc.y+1.-t*.985-.008)*.5,${flower ? LEAVES.indexOf('wild') : LEAVES.indexOf('tuft')}.); vT=t; vTn=tn;
        ${flower ? 'vK=vec4(kd<.5?mix(uF[0],vec3(1.,.82,.2),step(.8,aB.z)):kd<1.5?uF[1]*(.8+.4*aB.y):kd<2.5?vec3(1.):mix(uF[2],uF[2].bgr*vec3(1.2,.8,1.),aB.y*.5),kd); vG=gc;' : 'vec3 cl=mix(lo,hi,.38)*(.74+.44*aB.w); cl=mix(cl,dr*.8,dry*(1.-smoothstep(12.,55.,dc))); vG=cl; vK=vec4(gc,smoothstep(22.,95.,dc));'}
        vNormal=normalize((viewMatrix*vec4(normalize(tn+vec3(f2.x,0.,f2.y)*.25),0.)).xyz); }`,
      fHead: 'varying vec3 vG; varying float vT; varying vec3 vC; varying vec4 vK; varying vec3 vTn; uniform mediump sampler2DArray tLA,tLN;',
      fSurface: `{ vec4 lt=texture(tLA,vC); vec2 ts=vC.xy*float(textureSize(tLA,0).x); vec2 dx=dFdx(ts),dy=dFdy(ts); float ml=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); lt.a*=1.+ml*.22; float ca=clamp((lt.a-.45)/max(fwidth(lt.a),.0001)+.5,0.,1.); if(ca<.12) discard; diffuseColor.a=ca; vec3 ra=lt.rgb*lt.rgb*2.5; vec3 pn=texture(tLN,vC).rgb;
        ${flower ? 'vec3 al=ra*.62; float mx=max(al.r,max(al.g,al.b)),mn=min(al.r,min(al.g,al.b)); float pet=smoothstep(.45,.2,(mx-mn)/mx)*smoothstep(.25,.4,mx)*(1.-step(1.5,vK.a)*step(vK.a,2.5)); al=mix(al*vec3(.8,.9,.6),vec3(dot(al,vec3(.33)))*1.25*vK.rgb,pet); diffuseColor.rgb=al*mix(.55,1.,vT);' : 'diffuseColor.rgb=mix(vG*ra*mix(.5,1.,pn.b)*mix(.62,1.08,smoothstep(0.,.55,vT)),vK.rgb,vK.a*.9);'}
        normal=normalize(normalize(vNormal)+vec3(pn.r*2.-1.,0.,0.)*.5); wN=normalize((vec4(normal,0.)*viewMatrix).xyz); roughnessFactor=.68; ${SNOW} lWrap=.6; }`, fLight: LIT });
    return add(cloud(n, flower ? 1 : 2, seed, true, flower ? 5 : 3, flower ? 0.02 : 0.02), mat, n);
  };
  const N = (n) => Math.round(n * q); card(N(30000), 58, 2.5, 5, 0.52, height * 1.05, 29, false); card(N(44000), 210, 17, 9, 1.5, height * 1.25, 31, false); if (bloom) card(N(15000), 76, 0, 0.01, 0.4, height * 1.18, 37, true);
  grp.userData.tex = tex; return grp;
}

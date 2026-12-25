// GPU grass: one fixed cloud of blades that wraps around the camera. Height and
// density come from the terrain's textures, so it costs no CPU at all.
import * as THREE from 'three';
import { hook } from './materials.js';
import { G } from './globals.js';
import { rng } from '../core/math.js';

function bladeGeo(count, seg, seed) {
  const g = new THREE.InstancedBufferGeometry(); const P = [], I = [], N = []; for (let i = 0; i <= seg; i++) { const t = i / seg; const w = i === seg ? 0 : 1 - t * t * 0.75; if (i === seg) { P.push(0, 1, 0); N.push(0, 1, 0); } else { P.push(-w, t, 0, w, t, 0); N.push(0, 1, 0, 0, 1, 0); } }
  for (let i = 0; i < seg - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const l = (seg - 1) * 2; I.push(l, l + 1, l + 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
  const r = rng(seed); const a = new Float32Array(count * 4), b = new Float32Array(count * 4); const cl = []; for (let i = 0; i < count; i++) { if (i % 7 === 0 || !cl.length) { cl[0] = r(); cl[1] = r(); cl[2] = r(); } const sp = 0.006; a.set([(cl[0] + (r() - 0.5) * sp + 1) % 1, (cl[1] + (r() - 0.5) * sp + 1) % 1, r() * 6.283, r()], i * 4); b.set([r(), r(), cl[2], r()], i * 4); }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = count; return g;
}

/**
 * density(x,z,y) → [amount 0..1, height scale, dryness 0..1, flowers 0..1]
 */
export function makeGrass(terrain, { density, low = '#2f4a1e', high = '#86a644', dry = '#c2ab62', height = 0.42, width = 0.016, near = 46, far = 170, count = 92000, farCount = 70000, mapRes = 256, flowers = ['#e8e3d2', '#d9b43a', '#b45a86'], q = 1 }) {
  const mr = mapRes, d = new Uint8Array(mr * mr * 4); for (let j = 0; j < mr; j++) for (let i = 0; i < mr; i++) { const x = terrain.x0 + ((i + 0.5) / mr) * terrain.size, z = terrain.z0 + ((j + 0.5) / mr) * terrain.size; const v = density(x, z, terrain.at(x, z)); for (let k = 0; k < 4; k++) d[(j * mr + i) * 4 + k] = Math.max(0, Math.min(1, v[k] || 0)) * 255; }
  const tex = new THREE.DataTexture(d, mr, mr); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; const grp = new THREE.Group();
  const make = (cnt, L, r0, hs, ws, seg, seed) => {
    const u = { uGr: { value: tex }, uHt: { value: terrain.hTex }, uRect: { value: terrain.rect }, uL: { value: L }, uR0: { value: r0 }, uLo: { value: new THREE.Color(low) }, uHi: { value: new THREE.Color(high) }, uDry: { value: new THREE.Color(dry) }, uSz: { value: new THREE.Vector2(ws, hs) }, uF: { value: flowers.map((c) => new THREE.Color(c)) }, uWindDir: G.uWindDir, uHero: G.uHero, uWeather: G.uWeather };
    const mat = hook(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75 }), {
      key: 'grass' + seg, data: false, pattern: false, uniforms: u, defines: { NO_WEATHER: 1 },
      vHead: `attribute vec4 aA,aB; uniform sampler2D uGr,uHt; uniform vec4 uRect; uniform float uL,uR0; uniform vec2 uSz,uWindDir; uniform vec4 uHero; uniform vec4 uWeather; uniform vec3 uLo,uHi,uDry,uF[3]; varying vec3 vG; varying float vT;
        float hw(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); } float nw(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hw(i),hw(i+vec2(1,0)),f.x),mix(hw(i+vec2(0,1)),hw(i+1.),f.x),f.y); }`,
      vNormal: 'objectNormal=vec3(0.,1.,0.);',
      vWorld: `
        vec2 c0=aA.xy*uL; vec2 gx=uCam.xz+(fract((c0-uCam.xz)/uL+.5)-.5)*uL; vec2 uvg=(gx-uRect.xy)*uRect.zw; vec4 gr=(uvg.x>0.&&uvg.x<1.&&uvg.y>0.&&uvg.y<1.)?textureLod(uGr,uvg,0.):vec4(0); float dc=distance(gx,uCam.xz); float keep=step(aA.w+.001,gr.r)*step(uR0,dc); float edge=smoothstep(uL*.5,uL*.36,dc)*smoothstep(uR0-.01,uR0+uR0*.35+.01,dc+aB.w*uR0*.3);
        float t=position.y; float fl=step(1.-gr.a*.14,aB.w)*step(.5,gr.r); float H=uSz.y*(.55+.75*aB.x)*(.35+1.1*gr.g)*edge*keep*(1.+fl*.25); float wd=uSz.x*(.7+.6*aB.y)*(1.+dc*.045);
        float an=aA.z; vec2 dir=vec2(cos(an),sin(an)); vec2 sd=vec2(-dir.y,dir.x); float g1=nw(gx*.07-uWindDir*uTime*.9),g2=nw(gx*.6-uWindDir*uTime*2.1); float wnd=(g1*g1*1.5+g2*.35)*uWeather.z; float bend=(.16+.34*aB.z)*t*t; vec2 off=dir*bend*H+uWindDir*wnd*t*t*H*.62;
        vec2 hd=gx-uHero.xz; float hr=length(hd); float push=smoothstep(uHero.w,uHero.w*.2,hr)*smoothstep(1.2,.0,abs(uHero.y-textureLod(uHt,uvg,0.).r)); off+=normalize(hd+1e-4)*push*t*H*1.1; float yy=t*H*(1.-push*.62)*(1.-.18*wnd*t);
        wp=vec3(gx.x,textureLod(uHt,uvg,0.).r-.02,gx.y)+vec3(off.x,yy,off.y)+vec3(sd.x,0.,sd.y)*position.x*wd*step(.001,H);
        if(H<.01) wp=vec3(0.,-9999.,0.);
        float pn=nw(gx*.11+7.); vec3 cl=mix(uLo,uHi,pow(t,1.25)*(.62+.6*pn)); cl=mix(cl,uDry*(.55+.6*t),clamp(gr.b*.9+(pn-.55)*.5*gr.b+(aB.x-.7)*.4*gr.b,0.,1.)); cl*=.86+.3*aB.y; vG=cl; vT=t; if(fl>.5&&t>.72){ vG=uF[int(mod(floor(aB.z*17.),3.))]; wp+=vec3(sd.x,0.,sd.y)*sign(position.x+.001)*.022*(1.-smoothstep(.72,1.,t)*.2); }
        vec3 nn=normalize(vec3(dir.x*.35+sd.x*position.x*.5+uWindDir.x*wnd*.25,1.,dir.y*.35+sd.y*position.x*.5+uWindDir.y*wnd*.25)); vNormal=normalize((viewMatrix*vec4(nn,0.)).xyz);`,
      fHead: 'varying vec3 vG; varying float vT;',
      fSurface: 'normal=normalize(vNormal); wN=normalize((vec4(normal,0.)*viewMatrix).xyz); diffuseColor.rgb=vG*mix(.42,1.,smoothstep(0.,.55,vT)); if(uWeather.y>0.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.89,.96),uWeather.y*smoothstep(.2,.8,vT)*.8); lWrap=.6;',
      fLight: 'float bk=pow(max(dot(-V,uSunDir),0.),3.); reflectedLight.directDiffuse+=uSunCol*diffuseColor.rgb*vec3(1.15,1.2,.55)*bk*vT*.55*farShadow(vW);',
    });
    const m = new THREE.Mesh(bladeGeo(cnt, seg, seed), mat); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.userData.full = cnt; grp.add(m); return m;
  };
  make(Math.round(count * q), near, 0, height, width, 4, 11); if (far) make(Math.round(farCount * q), far, near * 0.3, height * 1.05, width * 2.1, 2, 29);
  grp.userData.tex = tex; return grp;
}

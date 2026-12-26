// Scanned surfaces (CC0, Poly Haven and ambientCG; see tex/CREDITS.md) in two
// texture arrays. Colour is stored as a ratio to each scan's own average, so a
// wall keeps the colour its level gave it and the scan only adds the detail.
//   tA: rgb = sqrt(ratio / 2.5), a = height    tN: rg = normal, b = roughness offset
import * as THREE from 'three';

export const LAYERS = ['plaster', 'brick', 'ashlar', 'rubble', 'siding', 'planks', 'deck', 'tiles', 'cobble', 'concrete', 'rock', 'cliff', 'linen', 'snow', 'asphalt', 'slate', 'sand', 'slabs', 'bark', 'litter', 'dirt', 'wood', 'lawn', 'meadow', 'reed', 'grit'];
export const LI = Object.fromEntries(LAYERS.map((n, i) => [n, i]));
const holder = () => { const t = new THREE.Texture(); t.isDataArrayTexture = true; return t; };
export const texA = { value: holder() }, texN = { value: holder() };

/** Twigs, boughs, fronds and flowers, four to a sheet, built from scanned leaves. rgb as above, a = cut-out; N: rg = normal, b = depth shade. */
export const LEAVES = ['broad', 'oak', 'maple', 'olive', 'box', 'ivy', 'cedar', 'fir', 'frond', 'fern', 'blossom', 'bloom', 'wild', 'tuft'];
export const LF = Object.fromEntries(LEAVES.map((n, i) => [n, i])); export const leafA = { value: holder() }, leafN = { value: holder() };

const base = new URL('../../tex/', import.meta.url).href;
/** Upload by hand: three wants arrays as one big buffer, the browser would rather give us bitmaps. */
export function loadSurfaces(renderer, size = 1024, onStep = () => {}) {
  const gl = renderer.getContext(), aniso = gl.getExtension('EXT_texture_filter_anisotropic'), most = aniso ? gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1; const jobs = []; const made = []; let k = 0;
  const array = (u, names, dir, suf, sz, fill, wrap, an, resize) => {
    const levels = Math.log2(sz) + 1, t = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY; gl.bindTexture(T, t); gl.texStorage3D(T, levels, gl.RGBA8, sz, sz, names.length);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(T, gl.TEXTURE_WRAP_T, wrap); if (aniso) gl.texParameterf(T, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(an, most));
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.clearColor(...fill.map((v) => v / 255)); for (let l = 0; l < levels; l++) for (let i = 0; i < names.length; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, l, i); gl.clear(gl.COLOR_BUFFER_BIT); } gl.deleteFramebuffer(fb); renderer.properties.get(u.value).__webglTexture = t; made.push(t);
    names.forEach((n, i) => jobs.push(async () => {
      try {
        const b = await createImageBitmap(await (await fetch(`${base}${dir}${n}_${suf}.avif`)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(resize ? { resizeWidth: sz, resizeHeight: sz, resizeQuality: 'high' } : {}) });
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(T, 0, 0, 0, i, b.width, b.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); renderer.resetState();
      } catch (e) { console.warn('surface', n, e.message); } onStep(++k / total);
    }));
  };
  const big = size > 512, an = big ? 16 : 8;
  array(texA, LAYERS, big ? '' : 's/', 'c', size, [161, 161, 161, 128], gl.REPEAT, an); array(texN, LAYERS, big ? '' : 's/', 'n', size, [128, 128, 128, 255], gl.REPEAT, an);
  array(leafA, LEAVES, 'leaf/', 'c', size, [161, 161, 161, 0], gl.CLAMP_TO_EDGE, 8, !big); array(leafN, LEAVES, 'leaf/', 'n', size / 2, [128, 128, 200, 255], gl.CLAMP_TO_EDGE, 4, !big);
  renderer.resetState(); const total = jobs.length;
  return Promise.all(Array.from({ length: 8 }, async () => { while (jobs.length) await jobs.shift()(); })).then(() => { for (const t of made) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } renderer.resetState(); });
}

// v runs down in the scans' files, up in the world: flip it, and the normal's green with it
export const TEXFN = /* glsl */`
uniform mediump sampler2DArray tA, tN;
vec2 gQ,gQx,gQy; vec2 gT; float gAlt; vec3 gTri; float gTn;
void q_(vec2 q){ gQ=q; }
/** one planar scan: L layer, m metres per tile, k colour strength, nk relief */
void tx(int L,float m,float k,float nk,inout vec3 col,inout float ro){ vec2 u=vec2(gQ.x,-gQ.y)/m, dx=vec2(gQx.x,-gQx.y)/m, dy=vec2(gQy.x,-gQy.y)/m; vec4 c=textureGrad(tA,vec3(u,L),dx,dy); vec3 n=textureGrad(tN,vec3(u,L),dx,dy).rgb; col*=mix(vec3(1.),c.rgb*c.rgb*2.5,k); gT+=(n.xy*2.-1.)*nk; ro=clamp(ro+(n.b-.5)*k,.05,1.); gAlt=c.a; gTn=1.; }
/** the same, broken up so big floors never show the tile */
void txb(int L,float m,float k,float nk,inout vec3 col,inout float ro){ vec2 u=vec2(gQ.x,-gQ.y)/m, dx=vec2(gQx.x,-gQx.y)/m, dy=vec2(gQy.x,-gQy.y)/m; float s=vn2(gQ*.31/m*3.+7.)*4.; float i=floor(s),f=smoothstep(.3,.7,fract(s)); vec2 o1=sin(vec2(3.,7.)*i)*7.3,o2=sin(vec2(3.,7.)*(i+1.))*7.3; vec4 c1=textureGrad(tA,vec3(u+o1,L),dx,dy),c2=textureGrad(tA,vec3(u+o2,L),dx,dy); f=clamp(f+(c2.a-c1.a)*2.*f*(1.-f),0.,1.); vec4 c=mix(c1,c2,f); vec3 n=mix(textureGrad(tN,vec3(u+o1,L),dx,dy).rgb,textureGrad(tN,vec3(u+o2,L),dx,dy).rgb,f); col*=mix(vec3(1.),c.rgb*c.rgb*2.5,k); gT+=(n.xy*2.-1.)*nk; ro=clamp(ro+(n.b-.5)*k,.05,1.); gAlt=c.a; gTn=1.; }
/** three-sided projection for rock and bark; relief comes back in world space */
void tri(int L,vec3 p,vec3 dpx,vec3 dpy,vec3 n,float m,float k,float nk,inout vec3 col,inout float ro){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; p/=m; dpx/=m; dpy/=m; vec4 c=vec4(0); float r=0.; vec3 g=vec3(0);
  if(w.x>.02){ vec3 u=vec3(p.z,-p.y,L); vec2 a=vec2(dpx.z,-dpx.y),b=vec2(dpy.z,-dpy.y); vec3 t=textureGrad(tN,u,a,b).rgb; c+=textureGrad(tA,u,a,b)*w.x; r+=t.b*w.x; g+=vec3(0.,t.y*2.-1.,t.x*2.-1.)*w.x; }
  if(w.y>.02){ vec3 u=vec3(p.x,-p.z,L); vec2 a=vec2(dpx.x,-dpx.z),b=vec2(dpy.x,-dpy.z); vec3 t=textureGrad(tN,u,a,b).rgb; c+=textureGrad(tA,u,a,b)*w.y; r+=t.b*w.y; g+=vec3(t.x*2.-1.,0.,t.y*2.-1.)*w.y; }
  if(w.z>.02){ vec3 u=vec3(p.x,-p.y,L); vec2 a=vec2(dpx.x,-dpx.y),b=vec2(dpy.x,-dpy.y); vec3 t=textureGrad(tN,u,a,b).rgb; c+=textureGrad(tA,u,a,b)*w.z; r+=t.b*w.z; g+=vec3(t.x*2.-1.,t.y*2.-1.,0.)*w.z; }
  col*=mix(vec3(1.),c.rgb*c.rgb*2.5,k); gTri+=g*nk; ro=clamp(ro+(r-.5)*k,.05,1.); gAlt=c.a; }
vec3 reliefN(vec3 vp,vec3 N){ if(gTn>0.){ vec3 a=dFdx(vp),b=dFdy(vp); vec3 p2=cross(b,N),p1=cross(N,a); vec3 T=p2*gQx.x+p1*gQy.x,B=p2*gQx.y+p1*gQy.y; float d=max(dot(T,T),dot(B,B)); if(d>1e-20){ float im=inversesqrt(d)*(dot(N,cross(a,b))<0.?-1.:1.); N=normalize(N+(T*gT.x+B*gT.y)*im); } } if(dot(gTri,gTri)>0.) N=normalize(N+(viewMatrix*vec4(gTri,0.)).xyz); return N; }
`;

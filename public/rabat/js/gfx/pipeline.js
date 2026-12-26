// The frame: HDR scene (MSAA) → ambient occlusion → volumetric light →
// depth of field → bloom → grade and tone map → screen.
import * as THREE from 'three';
import { G, pick } from './globals.js';
import { NOISE, SKYUV } from './glsl.js';

const VERT = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const HEAD = 'precision highp float; in vec2 vUv; out vec4 o;\n';
const DEPTH = /* glsl */`uniform sampler2D tDepth; uniform vec2 uNF; uniform mat4 uInvP; uniform mat4 uInvV;
float lin(float z){ return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }
vec3 vpos(vec2 uv){ float z=textureLod(tDepth,uv,0.).r; vec4 p=uInvP*vec4(uv*2.-1.,z*2.-1.,1.); return p.xyz/p.w; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;

const AO = HEAD + DEPTH + /* glsl */`uniform vec2 uTexel; uniform float uR; uniform float uProj;
void main(){ float z0=textureLod(tDepth,vUv,0.).r; if(z0>=1.){ o=vec4(1.); return; } vec3 P=vpos(vUv); if(-P.z>160.){ o=vec4(1.); return; }
  vec3 r=vpos(vUv+vec2(uTexel.x,0)),l=vpos(vUv-vec2(uTexel.x,0)),u=vpos(vUv+vec2(0,uTexel.y)),d=vpos(vUv-vec2(0,uTexel.y));
  vec3 dx=abs(r.z-P.z)<abs(P.z-l.z)?r-P:P-l; vec3 dy=abs(u.z-P.z)<abs(P.z-d.z)?u-P:P-d; vec3 N=normalize(cross(dx,dy));
  float R=uR*clamp(-P.z*.12,.55,5.); float pr=clamp(R*uProj/-P.z,.004,.16); float a0=ign(gl_FragCoord.xy)*6.2831; float occ=0.; const int S=12;
  for(int i=0;i<S;i++){ float f=(float(i)+.5)/float(S); float a=a0+float(i)*2.39996; vec2 uv=vUv+vec2(cos(a),sin(a)*uTexel.y/uTexel.x)*pr*sqrt(f); vec3 v=vpos(uv)-P; float d2=dot(v,v); float nv=dot(v,N)-.012*-P.z*.12; occ+=max(0.,nv/(sqrt(d2)+1e-4)-.06)*clamp(1.-d2/(R*R),0.,1.); }
  float ao=clamp(1.-occ/float(S)*3.1,0.,1.); o=vec4(mix(ao,1.,smoothstep(90.,160.,-P.z))); }`;

const BLUR = HEAD + DEPTH + /* glsl */`uniform sampler2D tIn; uniform vec2 uDir; void main(){ float z=lin(textureLod(tDepth,vUv,0.).r); vec4 s=vec4(0); float w=0.; for(int i=-3;i<=3;i++){ vec2 uv=vUv+uDir*float(i); float zz=lin(textureLod(tDepth,uv,0.).r); float k=exp(-float(i*i)*.16)*exp(-abs(zz-z)/(z*.03+.05)); s+=texture(tIn,uv)*k; w+=k; } o=s/w; }`;

const VOL = HEAD + DEPTH + NOISE + /* glsl */`
uniform highp sampler2D tShadow; uniform mat4 uShadowM; uniform vec3 uCam,uSunDir; uniform float uTime,uMax,uDens; uniform int uOn; uniform vec4 uVFog; uniform float uFrame;
uniform vec4 uPL[24]; uniform vec4 uPC[24]; uniform int uPN; uniform float uLampFog;
float unpackD(vec4 v){ const float U=1./255.; const vec4 F=vec4(1.,U,U*U,U*U*U)*(255./256.); return dot(v,vec4(255./256.,255./256./256.,255./256./65536.,1./16777216.)); }
void main(){ vec4 v=uInvP*vec4(vUv*2.-1.,1.,1.); vec3 rd=normalize((uInvV*vec4(normalize(v.xyz/v.w),0.)).xyz); float z=textureLod(tDepth,vUv,0.).r; vec3 vp=vpos(vUv); float dist=z>=1.?uMax:min(uMax,length(vp));
  const float N=26.; float ds=dist/N; float t=ds*fract(ign(gl_FragCoord.xy)+uFrame*.61803); float s=0.; vec3 lm=vec3(0); float mu=dot(rd,uSunDir); float g=.72; float ph=.06+(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.075; float T=1.;
  for(float i=0.;i<N;i++){ vec3 p=uCam+rd*t; float h=exp(-max(0.,p.y-uVFog.x)*uVFog.y); float n=.55+.9*vn3(p*.22+vec3(uTime*.12,-uTime*.03,uTime*.05)); float d=uDens*mix(1.,n,uVFog.z)*h; float lit=1.;
    if(uOn==1){ vec4 c=uShadowM*vec4(p,1.); vec3 q=c.xyz/c.w; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<1.) lit=step(q.z-.002,unpackDepthS(textureLod(tShadow,q.xy,0.))); }
    s+=lit*d*ds*T; T*=exp(-d*ds*.6);
    if(uLampFog>0.) for(int k=0;k<24;k++){ if(k>=uPN) break; vec3 L=uPL[k].xyz-p; float d2=dot(L,L),r=uPL[k].w; if(d2<r*r){ float a=1.-d2/(r*r); lm+=uPC[k].rgb*a*a/(1.+d2*.6)*d*ds*uLampFog; } }
    t+=ds; }
  o=vec4(lm,s*ph); }`.replace('unpackDepthS', 'unpackRGBAToDepth').replace(/float unpackD[^\n]*\n/, THREE.ShaderChunk.packing + '\n');

const DOWN = HEAD + /* glsl */`uniform sampler2D tIn; uniform vec2 uTexel; uniform float uFirst,uThr; vec3 s(float x,float y){ vec3 c=texture(tIn,vUv+vec2(x,y)*uTexel).rgb; return uFirst>0.?min(c,vec3(30.)):c; }
vec3 kar(vec3 c){ return uFirst>0.?c/(1.+max(c.r,max(c.g,c.b))*.35):c; }
void main(){ vec3 a=s(-1.,-1.),b=s(1.,-1.),c=s(-1.,1.),d=s(1.,1.); vec3 e=s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.),f=s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.),m=s(0.,0.); vec3 r=(kar(a)+kar(b)+kar(c)+kar(d))*.125+kar(e*.25)*.25+kar(f*.25)*.125+kar(m)*.125; if(uFirst>0.){ float l=max(r.r,max(r.g,r.b)); r*=smoothstep(uThr*.6,uThr*1.6,l); } o=vec4(r,1.); }`;
const UP = HEAD + /* glsl */`uniform sampler2D tIn; uniform vec2 uTexel; uniform float uK; void main(){ vec3 s=vec3(0); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ float w=float((2-abs(x))*(2-abs(y))); s+=texture(tIn,vUv+vec2(x,y)*uTexel).rgb*w; } o=vec4(s/16.*uK,1.); }`;

const DOF = HEAD + DEPTH + /* glsl */`uniform sampler2D tIn; uniform vec2 uTexel; uniform vec4 uDof; float coc(float z){ float e=z-uDof.x; e=sign(e)*max(abs(e)-uDof.w,0.); return clamp(e/max(z,.1)*uDof.y,-1.,1.)*uDof.z; }
void main(){ float z0=lin(textureLod(tDepth,vUv,0.).r); float c0=abs(coc(z0)); if(z0<uDof.x) c0*=.45; vec4 s=vec4(min(texture(tIn,vUv).rgb,vec3(24.)),1.); float a=ign(gl_FragCoord.xy)*6.2831; const float N=30.; for(float i=1.;i<=N;i++){ float r=sqrt(i/N); a+=2.39996; vec2 uv=vUv+vec2(cos(a),sin(a))*r*uDof.z*uTexel; float z=lin(textureLod(tDepth,uv,0.).r); float c=abs(coc(z)); if(z<uDof.x) c*=.45; if(z>z0) c=min(c,c0*2.); float w=smoothstep(r*uDof.z-1.5,r*uDof.z+1.5,c); s+=vec4(min(texture(tIn,uv).rgb,vec3(24.)),1.)*w; } o=vec4(s.rgb/s.a,c0/max(uDof.z,.01)); }`;

const FINAL = HEAD + DEPTH + NOISE + SKYUV + /* glsl */`uniform sampler2D tIn,tAO,tVol,tBloom,tDof; uniform vec3 uSunCol,uSunDir; uniform vec2 uRes; uniform vec4 uGrade; uniform vec3 uShTint,uHiTint; uniform vec4 uFx; uniform vec4 uFx2; uniform float uTime,uAO,uVolK,uBloom,uDofOn; uniform vec4 uFade; uniform vec4 uDamage;
// uGrade: exposure, contrast, saturation, warmth. uFx: vignette, grain, chroma, desaturate. uFx2: letterbox, flash, heat, dream
vec3 gt(vec3 x){ const float P=1.,a=1.02,m=.22,l=.4,c=1.28,b=0.; float l0=((P-m)*l)/a,S0=m+l0,S1=m+a*l0,C2=(a*P)/(P-S1),CP=-C2/P; vec3 w0=1.-smoothstep(vec3(0),vec3(m),x),w2=step(vec3(m+l0),x),w1=1.-w0-w2; vec3 T=m*pow(max(x,vec3(0))/m,vec3(c))+b,S=P-(P-S1)*exp(CP*(x-S0)),L=m+a*(x-m); return T*w0+L*w1+S*w2; }
vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }
void main(){ vec2 uv=vUv; if(uFx2.z>0.){ uv+=vec2(vn2(vec2(uv.y*30.,uTime*2.2))-.5,vn2(vec2(uv.x*24.,uTime*2.+uv.y*20.))-.5)*.0045*uFx2.z*smoothstep(.75,.35,uv.y); }
  if(uFx2.w>0.){ vec2 k=uv-.5; uv=.5+k*(1.-.03*uFx2.w*sin(uTime*.7+length(k)*6.)); }
  vec3 c; if(uFx.z>0.){ vec2 d=(uv-.5)*uFx.z*dot(uv-.5,uv-.5); c=vec3(texture(tIn,uv+d).r,texture(tIn,uv).g,texture(tIn,uv-d).b); } else c=texture(tIn,uv).rgb;
  float z=lin(textureLod(tDepth,uv,0.).r); float ao=mix(1.,texture(tAO,uv).r,uAO); if(z<uNF.y*.95) c*=mix(vec3(ao),vec3(1.),0.)*mix(vec3(1.),vec3(1.04,1.,.97),1.-ao);
  if(uDofOn>0.){ vec4 d=texture(tDof,uv); d.rgb*=ao; c=mix(c,d.rgb,smoothstep(.04,.22,d.a)*uDofOn); }
  vec4 vol=texture(tVol,uv); c+=(uSunCol*vol.a+vol.rgb)*uVolK; c+=texture(tBloom,uv).rgb*uBloom;
  c*=uGrade.x; c*=mix(vec3(1.),vec3(1.06,1.,.93),uGrade.w); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uGrade.z*(1.-uFx.w)); c=max(c,vec3(0)); c=pow(c/.18,vec3(uGrade.y))*.18; float k=smoothstep(0.,.6,l*uGrade.x); c*=mix(uShTint,uHiTint,k);
  vec2 q=(vUv-.5)*vec2(min(uRes.x/uRes.y,1.8)/1.6,1.); float vg=1.-uFx.x*smoothstep(.25,1.05,dot(q,q)*2.2); c*=vg; if(uDamage.w>0.) c=mix(c,uDamage.rgb*(.3+l),uDamage.w*smoothstep(.12,.6,dot(q,q)*1.6));
  { float pk=max(c.r,max(c.g,c.b)); vec3 a=gt(c); float gp=gt(vec3(pk)).r; vec3 h=c/max(pk,1e-4)*gp; h=mix(h,vec3(gp),smoothstep(1.2,14.,pk)*.75); c=mix(a,h,.62); } c=srgb(c); c=mix(c,vec3(1.),uFx2.y); c=mix(c,uFade.rgb,uFade.w);
  if(uFx2.x>0.){ float bar=uFx2.x*.115; if(vUv.y<bar||vUv.y>1.-bar) c=vec3(.02,.02,.024); }
  o=vec4(c,1.); }`;

// The finished picture, moved to the screen's own size: averaged down when we
// drew more than the screen has, or rebuilt along its edges (after AMD's FSR 1,
// MIT licence) when we drew less.
const SCALE = HEAD + /* glsl */`uniform sampler2D tIn; uniform vec2 uIn,uOut;
vec3 F(ivec2 p){ return texelFetch(tIn,clamp(p,ivec2(0),ivec2(uIn)-1),0).rgb; } float Lm(vec3 c){ return c.g+.5*(c.r+c.b); }
void S(inout vec2 dir,inout float len,vec2 pp,float w,float A,float B,float C,float D,float E){ float dc=D-C,cb=C-B; float lx=max(abs(dc),abs(cb)); float dx=D-B; dir.x+=dx*w; lx=clamp(abs(dx)/max(lx,1e-5),0.,1.); len+=lx*lx*w; float ec=E-C,ca=C-A; float ly=max(abs(ec),abs(ca)); float dy=E-A; dir.y+=dy*w; ly=clamp(abs(dy)/max(ly,1e-5),0.,1.); len+=ly*ly*w; }
void T(inout vec3 aC,inout float aW,vec2 off,vec2 d,vec2 len,float lob,float clp,vec3 c){ vec2 v=vec2(dot(off,d),dot(off,vec2(-d.y,d.x)))*len; float d2=min(dot(v,v),clp); float wB=.4*d2-1.,wA=lob*d2-1.; wB*=wB; wA*=wA; wB=1.5625*wB-.5625; float w=wB*wA; aC+=c*w; aW+=w; }
void main(){ if(uIn.x>uOut.x){ vec2 d=.25/uOut*1.05; vec3 c=texture(tIn,vUv+vec2(d.x,d.y)).rgb+texture(tIn,vUv+vec2(-d.x,d.y)).rgb+texture(tIn,vUv+vec2(d.x,-d.y)).rgb+texture(tIn,vUv-d).rgb; o=vec4(c*.25,1.); return; }
  vec2 pp=vUv*uIn-.5; ivec2 q=ivec2(floor(pp)); pp=fract(pp); vec3 b=F(q+ivec2(0,-1)),c=F(q+ivec2(1,-1)),e=F(q+ivec2(-1,0)),f=F(q),g=F(q+ivec2(1,0)),h=F(q+ivec2(2,0)),i=F(q+ivec2(-1,1)),j=F(q+ivec2(0,1)),k=F(q+ivec2(1,1)),l=F(q+ivec2(2,1)),n=F(q+ivec2(0,2)),m=F(q+ivec2(1,2));
  float bL=Lm(b),cL=Lm(c),eL=Lm(e),fL=Lm(f),gL=Lm(g),hL=Lm(h),iL=Lm(i),jL=Lm(j),kL=Lm(k),lL=Lm(l),nL=Lm(n),mL=Lm(m); vec2 dir=vec2(0); float len=0.;
  S(dir,len,pp,(1.-pp.x)*(1.-pp.y),bL,eL,fL,gL,jL); S(dir,len,pp,pp.x*(1.-pp.y),cL,fL,gL,hL,kL); S(dir,len,pp,(1.-pp.x)*pp.y,fL,iL,jL,kL,nL); S(dir,len,pp,pp.x*pp.y,gL,jL,kL,lL,mL);
  float dr=dot(dir,dir); if(dr<1./32768.){ dir=vec2(1,0); } else dir*=inversesqrt(dr); len=len*.5; len*=len; float st=dot(dir,dir)/max(abs(dir.x),abs(dir.y)); vec2 l2=vec2(1.+(st-1.)*len,1.-.5*len); float lob=.5+(.25-.04-.5)*len,clp=1./lob; vec3 mn=min(min(f,g),min(j,k)),mx=max(max(f,g),max(j,k)); vec3 aC=vec3(0); float aW=0.;
  T(aC,aW,vec2(0,-1)-pp,dir,l2,lob,clp,b); T(aC,aW,vec2(1,-1)-pp,dir,l2,lob,clp,c); T(aC,aW,vec2(-1,1)-pp,dir,l2,lob,clp,i); T(aC,aW,vec2(0,1)-pp,dir,l2,lob,clp,j); T(aC,aW,-pp,dir,l2,lob,clp,f); T(aC,aW,vec2(-1,0)-pp,dir,l2,lob,clp,e); T(aC,aW,vec2(1,1)-pp,dir,l2,lob,clp,k); T(aC,aW,vec2(2,1)-pp,dir,l2,lob,clp,l); T(aC,aW,vec2(2,0)-pp,dir,l2,lob,clp,h); T(aC,aW,vec2(1,0)-pp,dir,l2,lob,clp,g); T(aC,aW,vec2(1,2)-pp,dir,l2,lob,clp,m); T(aC,aW,vec2(0,2)-pp,dir,l2,lob,clp,n);
  o=vec4(clamp(aC/aW,mn,mx),1.); }`;
// Contrast-limited sharpening (after AMD's RCAS, MIT licence), then film grain.
const SHARP = HEAD + NOISE + /* glsl */`uniform sampler2D tIn; uniform float uSharp,uGrain,uTime;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),z=textureSize(tIn,0)-1; vec3 e=texelFetch(tIn,p,0).rgb; vec3 b=texelFetch(tIn,max(p-ivec2(0,1),ivec2(0)),0).rgb,d=texelFetch(tIn,max(p-ivec2(1,0),ivec2(0)),0).rgb,f=texelFetch(tIn,min(p+ivec2(1,0),z),0).rgb,h=texelFetch(tIn,min(p+ivec2(0,1),z),0).rgb;
  vec3 mn=min(min(b,d),min(f,h)),mx=max(max(b,d),max(f,h)); vec3 hA=mn/(4.*mx+1e-4),hB=(1.-mx)/(4.*mn-4.-1e-4); vec3 lb=max(-hA,hB); float k=max(-.1875,min(max(lb.r,max(lb.g,lb.b)),0.))*uSharp; vec3 c=(k*(b+d+f+h)+e)/(4.*k+1.); float l=dot(c,vec3(.3,.6,.1)); c+=(h21(gl_FragCoord.xy+fract(uTime)*71.)-.5)*(uGrain*(1.-min(l,1.)*.6)+.004); o=vec4(c,1.); }`;

const mk = (frag, uniforms, blending) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...(blending ? { blending, transparent: true } : {}) });
const V = (x) => ({ value: x });

export class Pipeline {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.Camera(); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q);
    this.w = this.h = 0; this.scale = 1; this.opts = { ao: true, vol: true, bloom: true, msaa: 4, half: 0.5 };
    const dep = { tDepth: V(null), uNF: V(new THREE.Vector2(0.1, 1000)), uInvP: V(new THREE.Matrix4()), uInvV: V(new THREE.Matrix4()) }; this.dep = dep;
    this.m = {
      ao: mk(AO, { ...dep, uTexel: V(new THREE.Vector2()), uR: V(0.55), uProj: V(1) }),
      blur: mk(BLUR, { ...dep, tIn: V(null), uDir: V(new THREE.Vector2()) }),
      vol: mk(VOL, { ...dep, ...pick('uCam', 'uSunDir', 'uTime', 'uPL', 'uPC', 'uPN'), tShadow: V(null), uShadowM: V(new THREE.Matrix4()), uMax: V(70), uDens: V(0.01), uOn: V(0), uVFog: V(new THREE.Vector4(0, 0.05, 0.6, 0)), uFrame: V(0), uLampFog: V(0) }),
      down: mk(DOWN, { tIn: V(null), uTexel: V(new THREE.Vector2()), uFirst: V(0), uThr: V(1.1) }),
      up: mk(UP, { tIn: V(null), uTexel: V(new THREE.Vector2()), uK: V(1) }, THREE.AdditiveBlending),
      dof: mk(DOF, { ...dep, tIn: V(null), uTexel: V(new THREE.Vector2()), uDof: V(new THREE.Vector4(4, 3, 12, 0)) }),
      final: mk(FINAL, { ...dep, ...pick('uSunCol', 'uSunDir', 'uTime'), tIn: V(null), tAO: V(null), tVol: V(null), tBloom: V(null), tDof: V(null), uRes: V(new THREE.Vector2()), uGrade: V(new THREE.Vector4(1, 1.05, 1.08, 0)), uShTint: V(new THREE.Color(1, 1, 1)), uHiTint: V(new THREE.Color(1, 1, 1)), uFx: V(new THREE.Vector4(0.35, 0.025, 0, 0)), uFx2: V(new THREE.Vector4()), uAO: V(0.9), uVolK: V(1), uBloom: V(0.07), uDofOn: V(0), uFade: V(new THREE.Vector4(0, 0, 0, 0)), uDamage: V(new THREE.Vector4(0, 0, 0, 0)) }),
      scale: mk(SCALE, { tIn: V(null), uIn: V(new THREE.Vector2()), uOut: V(new THREE.Vector2()) }),
      sharp: mk(SHARP, { tIn: V(null), uSharp: V(0.5), uGrain: V(0.02), uTime: V(0) }),
    };
    const one = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); one.needsUpdate = true; const zero = new THREE.DataTexture(new Uint8Array(4), 1, 1); zero.needsUpdate = true; this.one = one; this.zero = zero;
  }
  /** w×h is what we draw, ow×oh what the screen has. */
  resize(w, h, ow = w, oh = h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); ow = Math.max(2, Math.round(ow)); oh = Math.max(2, Math.round(oh)); if (w === this.w && h === this.h && ow === this.ow && oh === this.oh) return; this.ow = ow; this.oh = oh; this.w = w; this.h = h; this.dispose();
    const hf = (ww, hh, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, ww), Math.max(1, hh), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    this.main = hf(w, h, { depthBuffer: true, samples: this.opts.msaa }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType); this.main.depthTexture.format = THREE.DepthFormat;
    const a = Math.round(w * this.opts.half), b = Math.round(h * this.opts.half); this.ao1 = hf(a, b, { type: THREE.UnsignedByteType, format: THREE.RedFormat }); this.ao2 = this.ao1.clone(); this.v1 = hf(a, b); this.v2 = hf(a, b); this.dof = hf(Math.round(w / 2), Math.round(h / 2));
    this.ldr = hf(w, h); this.fit = w === ow && h === oh ? null : hf(ow, oh);
    this.mips = []; let mw = Math.round(w / 2), mh = Math.round(h / 2); for (let i = 0; i < 6 && mw > 4 && mh > 4; i++) { this.mips.push(hf(mw, mh, { type: THREE.HalfFloatType })); mw >>= 1; mh >>= 1; }
  }
  dispose() { this.main?.depthTexture?.dispose(); for (const t of [this.ldr, this.fit, this.main, this.ao1, this.ao2, this.v1, this.v2, this.dof, ...(this.mips || [])]) t?.dispose(); }
  pass(mat, target) { this.q.material = mat; this.r.setRenderTarget(target); this.r.render(this.sc, this.cam); }
  render(scene, camera, sunLight, look, target = null) {
    const r = this.r, m = this.m; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera);
    const ac = r.autoClear; r.autoClear = false; const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    this.dep.tDepth.value = this.main.depthTexture; this.dep.uNF.value.set(camera.near, camera.far); this.dep.uInvP.value.copy(camera.projectionMatrixInverse); this.dep.uInvV.value.copy(camera.matrixWorld);
    const f = m.final.uniforms;
    if (this.opts.ao && look.ao > 0) {
      m.ao.uniforms.uTexel.value.set(1 / this.ao1.width, 1 / this.ao1.height); m.ao.uniforms.uProj.value = camera.projectionMatrix.elements[5] * 0.5; this.pass(m.ao, this.ao1);
      m.blur.uniforms.tIn.value = this.ao1.texture; m.blur.uniforms.uDir.value.set(1 / this.ao1.width, 0); this.pass(m.blur, this.ao2); m.blur.uniforms.tIn.value = this.ao2.texture; m.blur.uniforms.uDir.value.set(0, 1 / this.ao1.height); this.pass(m.blur, this.ao1); f.tAO.value = this.ao1.texture;
    } else f.tAO.value = this.one;
    if (this.opts.vol && look.vol > 0) {
      const u = m.vol.uniforms; const sh = sunLight?.shadow?.map; u.uOn.value = sh && sunLight.castShadow ? 1 : 0; u.tShadow.value = sh ? sh.texture : this.one; if (sh) u.uShadowM.value.copy(sunLight.shadow.matrix);
      u.uDens.value = look.vol * 0.01; u.uMax.value = look.volDist; u.uVFog.value.set(look.volY, look.volFall, look.volNoise, 0); u.uFrame.value = (u.uFrame.value + 1) % 8; u.uLampFog.value = look.lampFog; this.pass(m.vol, this.v1);
      m.blur.uniforms.tIn.value = this.v1.texture; m.blur.uniforms.uDir.value.set(1.3 / this.v1.width, 0); this.pass(m.blur, this.v2); m.blur.uniforms.tIn.value = this.v2.texture; m.blur.uniforms.uDir.value.set(0, 1.3 / this.v1.height); this.pass(m.blur, this.v1); f.tVol.value = this.v1.texture;
    } else f.tVol.value = this.zero;
    const near = Math.min(1, Math.max(0, (17 - look.focus) / 9)), rad = 3 + 3.5 * Math.min(1, Math.max(0, (8 - look.focus) / 5)), dof = look.dof * near; // only close shots blur, and by the short side, so a tall screen stays as crisp as a wide one
    if (dof > 0.01) { const u = m.dof.uniforms; u.tIn.value = this.main.texture; u.uTexel.value.set(1 / this.w, 1 / this.h); u.uDof.value.set(look.focus, look.aperture * Math.min(1, 4.5 / Math.max(look.focus, 0.5)), rad * (Math.min(this.w, this.h) / 1080), Math.max(look.depth, look.focus * 0.22)); this.pass(m.dof, this.dof); f.tDof.value = this.dof.texture; }
    f.uDofOn.value = dof > 0.01 ? Math.min(1, dof) : 0;
    if (this.opts.bloom) {
      let src = this.main; m.down.uniforms.uThr.value = look.bloomThr; this.mips.forEach((t, i) => { m.down.uniforms.tIn.value = src.texture; m.down.uniforms.uFirst.value = i === 0 ? 1 : 0; m.down.uniforms.uTexel.value.set(1 / src.width, 1 / src.height); this.pass(m.down, t); src = t; });
      for (let i = this.mips.length - 1; i > 0; i--) { m.up.uniforms.tIn.value = this.mips[i].texture; m.up.uniforms.uTexel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); m.up.uniforms.uK.value = 0.85; this.pass(m.up, this.mips[i - 1]); } f.tBloom.value = this.mips[0].texture;
    } else f.tBloom.value = this.zero;
    f.tIn.value = this.main.texture; f.uRes.value.set(this.w, this.h); f.uAO.value = look.ao; f.uVolK.value = look.volK; f.uBloom.value = look.bloom;
    f.uGrade.value.set(look.exposure, look.contrast + 0.07, look.saturation, look.warmth); f.uShTint.value.set(look.shadowTint); f.uHiTint.value.set(look.highTint);
    f.uFx.value.set(look.vignette, look.grain, look.chroma, look.desat); f.uFx2.value.set(look.letterbox, look.flash, look.heat, look.dream); const fc = look.fadeCol; f.uFade.value.set(fc.r, fc.g, fc.b, look.fade); f.uDamage.value.set(0.02, 0.02, 0.03, look.damage);
    this.pass(m.final, this.ldr); let pic = this.ldr; const tw = target ? target.width : this.ow, th = target ? target.height : this.oh;
    if (this.fit && tw === this.ow && th === this.oh) { const u = m.scale.uniforms; u.tIn.value = pic.texture; u.uIn.value.set(this.w, this.h); u.uOut.value.set(tw, th); this.pass(m.scale, this.fit); pic = this.fit; }
    if (pic.width === tw && pic.height === th) { const u = m.sharp.uniforms; u.tIn.value = pic.texture; u.uSharp.value = this.w < this.ow ? 0.85 : 0.6; u.uGrain.value = look.grain; u.uTime.value = G.uTime.value; this.pass(m.sharp, target); } else { const u = m.scale.uniforms; u.tIn.value = pic.texture; u.uIn.value.set(pic.width, pic.height); u.uOut.value.set(tw, th); this.pass(m.scale, target); } r.autoClear = ac; r.shadowMap.autoUpdate = sm;
  }
}

export const LOOK = () => ({ ao: 0.9, vol: 0.6, volK: 1, volDist: 70, volY: 0, volFall: 0.05, volNoise: 0.6, lampFog: 0, dof: 0, focus: 4, depth: 0, aperture: 3, bloom: 0.06, bloomThr: 1.2, exposure: 1, contrast: 1.06, saturation: 1.08, warmth: 0, shadowTint: '#ffffff', highTint: '#ffffff', vignette: 0.3, grain: 0.022, chroma: 0.0, desat: 0, letterbox: 0, flash: 0, heat: 0, dream: 0, fade: 0, fadeCol: new THREE.Color(0, 0, 0), damage: 0 });

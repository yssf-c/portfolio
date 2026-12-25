// One "uber" surface for nearly everything solid. Each vertex carries a colour
// and (roughness, metalness, emissive, pattern id); the patterns are procedural
// so whole streets merge into a single draw call and still read as brick, tile
// or stone up close.
import * as THREE from 'three';
import { G, commonUniforms } from './globals.js';
import { NOISE, SKYUV, GLOBALS, FOGFN, SHADOWFN } from './glsl.js';

export const PAT = {
  none: 0, plaster: 1, brick: 2, ashlar: 3, boardsV: 4, boardsH: 5, tiles: 6, cobble: 7, concrete: 8, rock: 9, fabric: 10, window: 11, zellige: 12, snow: 13, asphalt: 14, deck: 15,
  marble: 16, shingle: 17, corrugated: 18, felt: 19, sand: 20, hair: 21, slabs: 22, paint: 23, court: 24, straw: 25, bark: 26, stripes: 27, book: 28, crowd: 29, rust: 30, ice: 31, curtain: 32, lead: 33, glass: 34,
};

const PATTERNS = /* glsl */`
vec2 gProj(vec3 p, vec3 n, out float up){ up=abs(n.y); if(up>.86) return p.xz; vec2 H=normalize(n.xz+1e-5); return vec2(dot(p.xz,vec2(-H.y,H.x)), p.y/sqrt(max(1.-n.y*n.y,.02))); }
// footprint of a pixel in metres, taken once outside any branch (derivatives inside branches are undefined and turn to NaN)
float gPx; void px(vec3 p){ vec3 w=fwidth(p); gPx=max(w.x,max(w.y,w.z)); }
float lodf(vec2 q,float cell){ return 1.-smoothstep(cell*.22,cell*.75,gPx); }
float fe(float w){ return 1.-smoothstep(w*.5,w*2.2,gPx); }
float cellEdge(vec2 f,vec2 s,float g){ vec2 d=min(f,1.-f)*s; return smoothstep(0.,g,min(d.x,d.y)); }
// h in metres of relief; returns via globals
float gH; float gBump;
void pattern(int id, vec3 p, vec3 n, inout vec3 col, inout float ro, inout float me, inout vec3 em, float ev){
  float up; vec2 q=gProj(p,n,up); gH=0.; gBump=1.;
  if(id==1){ float a=fbm2(q*.55), b=vn2(q*9.); float l=lodf(q,.2); col*=mix(.86,1.08,a)*mix(1.,mix(.95,1.03,b),l); gH=(vn2(q*14.)*.6+vn2(q*37.)*.4)*.0035*l; float st=smoothstep(.55,.9,vn2(vec2(q.x*3.1,q.y*.28))); col*=1.-.09*st; }
  else if(id==2){ vec2 s=vec2(.23,.075); vec2 g=q/s; float r=floor(g.y); g.x+=.5*mod(r,2.); vec2 c=floor(g),f=fract(g); float l=lodf(q,.075); float e=cellEdge(f,s,.009); float h=h21(c); col*=mix(1.,mix(.78,1.16,h),.25+.75*l); col=mix(col,mix(col,vec3(.62,.58,.52),.75),(1.-e)*l); col*=mix(.9,1.06,vn2(q*3.)); gH=e*.008*l*fe(.012)+vn2(q*40.)*.002*l; ro=mix(ro,.95,1.-e); }
  else if(id==3){ vec2 s=vec2(.72,.36); vec2 g=q/s; float r=floor(g.y); g.x+=.5*mod(r,2.)+.13*h11(r); vec2 c=floor(g),f=fract(g); float l=lodf(q,.3); float e=cellEdge(f,s,.018); float h=h21(c); col*=mix(1.,mix(.84,1.1,h),.4+.6*l)*mix(.9,1.07,fbm2(q*2.2)); col*=mix(1.,mix(.66,1.,e),l); gH=(e*.012*fe(.022)+vn2(q*13.)*.004+vn2(q*31.)*.002)*l; }
  else if(id==4||id==5||id==15){ vec2 k=id==4?q.xy:q.yx; if(id==15) k=vec2(p.z,p.x); float w=id==15?.15:.14; float g=k.x/w; float c=floor(g),f=fract(g); float l=lodf(k.xx,w); float h=h11(c+3.); float e=smoothstep(0.,.06,min(f,1.-f)); float gr=vn2(vec2(k.x*46.,k.y*1.6+h*40.)); float gr2=vn2(vec2(k.x*11.,k.y*.5+h*90.)); col*=mix(1.,mix(.8,1.12,h),.3+.7*l)*mix(1.,mix(.86,1.06,gr*.6+gr2*.4),l); col*=mix(1.,mix(.42,1.,e),l); gH=(e*.01*fe(.012)+gr*.0016)*l; }
  else if(id==6){ vec2 s=vec2(.24,.36); vec2 g=q/s; vec2 c=floor(g),f=fract(g); float l=lodf(q,.24); float ro_=sin(f.x*3.14159); float st=f.y; float h=h21(c); col*=mix(1.,mix(.72,1.2,h),.35+.65*l); col*=mix(1.,mix(.5,1.05,pow(ro_,.6))*mix(1.05,.72,smoothstep(.0,.16,1.-st)*0.+smoothstep(.84,1.,st)),l); gH=(ro_*.045+(1.-st)*.02)*l; col*=mix(.88,1.05,fbm2(q*.6)); }
  else if(id==7){ vec2 g=q*vec2(5.2,6.4); float r=floor(g.y); g.x+=.5*mod(r,2.); vec2 i=floor(g),f=fract(g); vec2 o_=(h22(i)-.5)*.16; vec2 d=(f-.5+o_)*vec2(.95,1.); float rr=pow(pow(abs(d.x),3.)+pow(abs(d.y),3.),.3333); float l=lodf(q,.19); float m=smoothstep(.5,.36,rr); float h=h21(i); col*=mix(1.,mix(.72,1.18,h),.3+.7*l); col=mix(col,col*mix(.42,1.,m),l); gH=(sqrt(max(0.,1.-rr*rr*3.6))*.022*m*fe(.05)+vn2(q*30.)*.001)*l; ro=mix(ro,ro*.78,m*l); }
  else if(id==8){ float a=fbm2(q*.7),b=vn2(q*22.); vec2 f=fract(q/vec2(2.4,1.2)); float l=lodf(q,.3); float e=cellEdge(f,vec2(2.4,1.2),.012); col*=mix(.84,1.08,a)*mix(1.,.96+.06*b,l); col*=mix(1.,mix(.7,1.,e),l); gH=(e*.006*fe(.014)+b*.0012)*l; }
  else if(id==9){ float l=1.-smoothstep(.12,.7,gPx); float a=fbm3(p*vec3(.55,1.1,.55)); float st=vn2(vec2(p.y*2.3+a*3.2,a*2.)); float cr=abs(fbm3(p*.8+a*.7)-.5)*2.; float g3=vn3(p*7.),g4=vn3(p*19.); col*=mix(.66,1.22,a)*mix(.84,1.1,st)*mix(1.,mix(.86,1.1,g3*.6+g4*.4),l)*mix(.8,1.,smoothstep(0.,.2,cr)); gH=(a*.05+st*.016+g3*.013+g4*.004+smoothstep(0.,.3,cr)*.02)*l; }
  else if(id==10){ float l=lodf(q,.012); vec2 g=q*170.; col*=mix(1.,.93+.12*(.5+.5*sin(g.x))*(.5+.5*sin(g.y)),l)*mix(.94,1.05,vn2(q*7.)); gH=(sin(g.x)*sin(g.y))*.0004*l+vn2(q*11.)*.0016; }
  else if(id==11){ // glass: Build.add packs the pane into ro (hash + across) and me (up)
    float k=floor(ro),u=(fract(ro)-.02)/.96,v=clamp(me,0.,1.); float big=step(64.,k); float h=h11(k+3.7),h2=h11(k+8.3),h3=h11(k+17.1); float nt=uWeather.w; float lit=max(step(h,.6),big)*nt; ro=.07; me=0.;
    float cw=mix(.09,.27,h2),e=min(u,1.-u); float cur=(1.-smoothstep(cw-.012,cw+.004,e))*step(.28,h3)*step(h3,.78)*(1.-big); float fold=.8+.2*sin(u*(60.+30.*h2)); float bl=step(h3,.28)*step(mix(.1,.6,h2),v)*(1.-big); float sl=mix(.72,mix(.5,1.,smoothstep(.2,.45,abs(fract(v*17.)-.5)*2.)),1.-smoothstep(.01,.04,gPx));
    float room=mix(.42,1.,smoothstep(.05,.85,v))+.5*exp(-dot(vec2((u-.3-.4*h2)*2.4,(v-.86)*3.2),vec2((u-.3-.4*h2)*2.4,(v-.86)*3.2))*3.); float fu=smoothstep(.012,-.012,v-(.16+.2*h11(floor(u*3.+h2*3.)+k)))*step(.78,h3); room*=mix(1.,.34,fu);
    vec3 warm=mix(vec3(1.,.60,.26),vec3(1.,.80,.52),h2); warm=mix(warm,vec3(.62,.80,1.),step(.93,h)); vec3 inn=vec3(.045,.052,.06)*(.7+.6*v); vec3 cloth=mix(vec3(.74,.70,.62),vec3(.55,.42,.36),step(.6,h2));
    vec3 lum=warm*room; lum=mix(lum,warm*cloth*fold*.62,cur); lum=mix(lum,warm*.85*sl,bl); vec3 dayc=mix(inn,cloth*fold*.42,cur); dayc=mix(dayc,vec3(.52,.50,.45)*sl,bl);
    if(big>0.){ vec2 g=vec2(q.x*3.4,v*4.6); vec2 c=floor(g),f=fract(g); float a=h21(c+k),b=h21(c+k+5.); vec3 it=.5+.5*cos(6.283*(b+vec3(0.,.12,.3))); it=mix(it,vec3(dot(it,vec3(.33))),.45); float hw=.12+.2*b; float m=smoothstep(hw+.03,hw-.03,abs(f.x-.5)*(1.+.6*step(.5,b)*smoothstep(.2,.7,f.y)))*step(f.y,.3+.45*a)*step(v,.86)*step(.2,v)*step(.3,a)*(1.-smoothstep(.03,.12,gPx)*.7); float sh=smoothstep(.0,.05,f.y)*step(v,.84); lum=warm*(.38+.42*smoothstep(.15,1.,v))*mix(.6,1.,sh)*(.8+.2*vn2(q*1.3+k)); lum=mix(lum,warm*it*.42,m*.85); dayc=mix(vec3(.10,.10,.10),it*.2,m)*mix(.6,1.,sh); lum*=mix(.4,1.,smoothstep(.0,.1,v)); }
    em+=lum*lit*ev*.8; col=mix(dayc*mix(vec3(1.),col*3.,.25),dayc*.3,lit); }
  else if(id==12){ // zellige: eight-fold star lattice
    vec2 g=q*2.6; vec2 f=fract(g)-.5; vec2 a=abs(f); float d1=max(a.x,a.y), d2=(a.x+a.y)*.7071; float star=min(d1,d2)-.24; float ring=abs(max(d1,d2)-.40); float l=lodf(q,.1); vec3 A=vec3(.055,.25,.42),B=vec3(.92,.88,.78),C=vec3(.10,.38,.27),D=vec3(.80,.48,.13); vec3 z=star<0.?A:(max(d1,d2)>.40?C:B); if(length(f)<.08) z=D; if(ring<.02) z=B*.9; float gr=smoothstep(.0,.018,abs(star)); z*=mix(.55,1.,gr); z*=mix(.86,1.12,h21(floor(g*4.))); col=mix(mix(vec3(.38,.45,.44),col,.2),z,.25+.75*l); ro=.22; gH=gr*.0015*l; }
  else if(id==13){ float a=fbm2(p.xz*.35); float l=lodf(q,.05); col*=mix(.93,1.04,a); gH=fbm2(p.xz*1.4)*.05+vn2(q*60.)*.0018*l; float sp=h21(floor(q*190.)); em+=uSunCol*step(.9965,sp)*l*.22; }
  else if(id==14){ float l=lodf(q,.02); float a=fbm2(q*.4); col*=mix(.82,1.1,a)*mix(1.,.8+.4*h21(floor(q*85.)),l); float cr=abs(fbm2(q*.8+9.)-.5); col*=mix(1.,.72,smoothstep(.012,.0,cr)); gH=vn2(q*80.)*.0022*l; }
  else if(id==16){ float a=fbm2(q*1.2+fbm2(q*2.1)*2.4); float v=smoothstep(.06,.0,abs(a-.5)); col*=mix(.94,1.03,a); col=mix(col,col*vec3(.72,.74,.78),v*.55); ro*=.8; }
  else if(id==17){ vec2 s=vec2(.2,.16); vec2 g=q/s; float r=floor(g.y); g.x+=.5*mod(r,2.); vec2 c=floor(g),f=fract(g); float l=lodf(q,.16); float h=h21(c); col*=mix(1.,mix(.74,1.16,h),.3+.7*l); float e=smoothstep(0.,.1,min(f.x,1.-f.x)); col*=mix(1.,mix(.6,1.,e)*mix(1.,.66,smoothstep(.8,1.,f.y)),l); gH=((1.-f.y)*.012+e*.003)*l; }
  else if(id==18){ float l=lodf(q.xx,.1); float s=sin(q.x*62.8); gH=s*.012*l; col*=mix(1.,.86+.14*s,l)*mix(.88,1.06,fbm2(q*.9)); }
  else if(id==19){ col*=mix(.88,1.1,vn2(q*5.))*mix(.95,1.05,vn2(q*60.)); gH=vn2(q*70.)*.002*lodf(q,.02); }
  else if(id==20){ float l=lodf(q,.1); float a=fbm2(p.xz*.5); float rp=sin((p.x*.7+p.z*.4+a*2.2)*11.); col*=mix(.92,1.06,a)*mix(1.,.94+.12*h21(floor(q*150.)),l); gH=(rp*.007+vn2(q*50.)*.0015)*l; }
  else if(id==21){ float s=vn2(vec2(atan(p.z,p.x)*22.,p.y*6.)); col*=mix(.72,1.28,s); gH=s*.006; }
  else if(id==22){ vec2 s=vec2(.9,.6); vec2 g=q/s; float r=floor(g.y); g.x+=.5*mod(r,2.); vec2 c=floor(g),f=fract(g); float l=lodf(q,.4); float e=cellEdge(f,s,.014); col*=mix(1.,mix(.86,1.09,h21(c)),.4+.6*l)*mix(.92,1.05,fbm2(q*1.3)); col*=mix(1.,mix(.58,1.,e),l); gH=(e*.007*fe(.018)+vn2(q*24.)*.0016)*l; }
  else if(id==23){ float a=fbm2(q*1.7); col*=mix(.93,1.05,a); float sc=smoothstep(.73,.8,fbm2(q*4.+3.)); col=mix(col,col*.62,sc*.5); ro=mix(ro,.8,sc); }
  else if(id==24){ float w=.075; float g=p.x/w; float c=floor(g); float r=h11(c); float y=p.z/1.1+r*7.; vec2 cc=vec2(c,floor(y)); float l=lodf(p.xz,w); float gr=vn2(vec2(p.x*70.,p.z*2.4+h21(cc)*50.)); col*=mix(1.,mix(.86,1.12,h21(cc)),.35+.65*l)*mix(1.,mix(.92,1.05,gr),l); float e=smoothstep(0.,.05,min(fract(g),1.-fract(g))); col*=mix(1.,mix(.8,1.,e),l); ro=.24+.1*gr; }
  else if(id==25){ float l=lodf(q,.03); float a=sin(q.x*120.+sin(q.y*60.)*2.),b=sin(q.y*120.); col*=mix(1.,.82+.24*a*b,l); gH=a*b*.0025*l; }
  else if(id==26){ float an=atan(n.z,n.x); vec2 k=vec2(an*2.2+p.x*1.3,p.y*.55); float a=vn2(k*vec2(5.,1.6)),b=vn2(k*vec2(13.,3.2)); float l=1.-smoothstep(.05,.4,gPx); float rr=smoothstep(.2,.75,a*.65+b*.35); col*=mix(1.,mix(.5,1.22,rr),.35+.65*l)*mix(.85,1.1,vn3(p*.9)); gH=rr*.05*l; }
  else if(id==27){ float s=step(.5,fract(q.x*1.7)); col=mix(col,vec3(.93,.90,.83),s); gH=vn2(q*20.)*.001; }
  else if(id==28){ float c=floor(q.x*26.); float h=h11(c); vec3 b=.5+.5*cos(6.28*(h+vec3(0,.33,.6))); col=mix(col,b*.42+.08,.75)*mix(.55,1.,smoothstep(0.,.12,min(fract(q.x*26.),1.-fract(q.x*26.)))); }
  else if(id==30){ float a=fbm3(p*3.); col=mix(col,vec3(.36,.15,.06),smoothstep(.42,.62,a)); ro=mix(ro,.95,smoothstep(.42,.62,a)); me*=1.-smoothstep(.42,.62,a); gH=a*.004; }
  else if(id==31){ float a=fbm2(p.xz*.8+fbm2(p.xz*2.)*1.1); float cr=smoothstep(.03,.0,abs(a-.5)); col=mix(col,vec3(.86,.95,1.),cr*.6+.15*vn2(p.xz*7.)); ro=mix(.06,.4,cr); }
  else if(id==32){ // curtain wall: floors, bays, some of them lit
    if(up<.86){ vec2 g=vec2(q.x/1.45,q.y/3.4); vec2 c=floor(g),f=fract(g); float h=h21(c),fl=h21(vec2(c.y*3.1,7.)); float l=1.-smoothstep(.25,1.1,gPx); float mu=max(step(f.x,.055),step(f.y,.13))*l; vec3 gl=mix(vec3(.055,.075,.09),col*.34,.55)*mix(.75,1.25,h*l+.5*(1.-l)); float on=step(.60,h*.62+fl*.38)*uWeather.w; float mo=1.-smoothstep(.5,2.6,gPx); on=mix(.24*uWeather.w,on,mo); vec3 warm=mix(vec3(1.,.72,.42),vec3(.80,.88,1.),step(.82,fl));
      col=mix(gl,vec3(.42,.45,.47),mu); em=warm*on*(1.-mu)*mix(.35,.8,f.y)*max(ev,.5)*.55; ro=mix(.09,.5,mu); me=0.; } else { em=vec3(0.); ro=.8; } }
  else if(id==33){ // tall window: leaded lights
    vec2 g=vec2(q.x/.46,q.y/.62); vec2 c=floor(g),f=fract(g); float h=h21(c); float l=1.-smoothstep(.04,.2,gPx); float mu=max(step(f.x,.07),step(f.y,.055))*l; vec3 b=col; col=mix(b*mix(.35,.62,h*l+.5*(1.-l)),vec3(.05),mu); em=b*ev*mix(.18,1.,uWeather.w)*mix(.72,1.12,h*l+.5*(1.-l))*(1.-mu*.9); ro=mix(.1,.5,mu); }
}
vec3 bumpN(vec3 vp, vec3 N, float h, float k){ vec3 dx=dFdx(vp),dy=dFdy(vp); float hx=dFdx(h)*k, hy=dFdy(h)*k; vec3 r1=cross(dy,N), r2=cross(N,dx); float det=dot(dx,r1); vec3 g=sign(det)*(hx*r1+hy*r2); return normalize(abs(det)*N-g+1e-9*N); }
`;

const LAMPS = /* glsl */`
vec3 lampLight(vec3 w, vec3 N, vec3 V, vec3 alb, float ro, float wrap){ vec3 s=vec3(0); for(int i=0;i<24;i++){ if(i>=uPN) break; vec3 L=uPL[i].xyz-w; float d2=dot(L,L); float r=uPL[i].w; if(d2>r*r) continue; float d=sqrt(d2); L/=max(d,1e-3); float a=1.-d2/(r*r); a*=a/(1.+d2*.35); float nl=clamp((dot(N,L)+wrap)/(1.+wrap),0.,1.); vec3 H=normalize(L+V); float sp=pow(max(dot(N,H),0.),mix(90.,6.,ro))*(1.-ro)*(1.-ro)*1.8; s+=uPC[i].rgb*a*nl*(alb+sp); } return s; }
`;

// the sun loop, with the static far shadow map and drifting cloud shade on top
const LIGHTS = (() => { const c = THREE.ShaderChunk.lights_fragment_begin; const at = c.indexOf('( NUM_DIR_LIGHTS > 0 )'); const re = c.indexOf('RE_Direct( directLight', at); return c.slice(0, re) + 'directLight.color*=farShadow(vW);\n' + c.slice(re); })();

/**
 * Hook a MeshStandardMaterial into the world: shared uniforms, custom fog, far
 * shadows, lamps. `o` can add uniforms, defines and GLSL at the marked points.
 */
export function hook(mat, o = {}) {
  mat.defines = { ...(mat.defines || {}), ...(o.defines || {}) };
  const key = 'rabat|' + (o.key || '') + JSON.stringify(o.defines || {});
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, commonUniforms(), o.uniforms || {}); mat.userData.shader = s;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime; uniform vec3 uCam; varying vec3 vW; varying vec3 vL;\n${o.data === false ? '' : 'attribute vec4 aData; varying vec4 vData;'}\n${o.vHead || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vNormal || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vL=position; ${o.data === false ? '' : 'vData=aData;'}\n${o.vBody || ''}`)
      .replace('#include <project_vertex>', `${o.vWorld ? `
        vec4 wPos4=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wPos4=instanceMatrix*wPos4;
        #endif
        wPos4=modelMatrix*wPos4; vec3 wp=wPos4.xyz; ${o.vWorld} wPos4.xyz=wp; vec4 mvPosition=viewMatrix*wPos4; gl_Position=projectionMatrix*mvPosition; vW=wp; vec4 worldPosition=wPos4;` : `#include <project_vertex>
        { vec4 w4=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          w4=instanceMatrix*w4;
        #endif
        vW=(modelMatrix*w4).xyz; }`}`);
    if (o.vWorld) s.vertexShader = s.vertexShader.replace('#include <worldpos_vertex>', '');
    let f = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLOBALS}\nvarying vec3 vW; varying vec3 vL;\n${o.data === false ? '' : 'varying vec4 vData;'}\n${NOISE}${SKYUV}${FOGFN}${SHADOWFN}${LAMPS}${o.pattern === false ? '' : PATTERNS}\n${o.fHead || ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness; float metalnessFactor=metalness; float wetK=0.; vec3 emX=vec3(0); float lWrap=0.;`)
      .replace('#include <metalnessmap_fragment>', '')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz);
        ${o.pattern === false || o.pattern === 'only' ? '' : `{ vec3 lx=dFdx(vL),ly=dFdy(vL); vec3 ln=normalize(cross(lx,ly)+vec3(0,1e-9,0)); roughnessFactor=vData.x; metalnessFactor=vData.y; int id=int(vData.w+.5); vec3 cc=diffuseColor.rgb; emX=cc*vData.z*(id==11?0.:1.);
          gH=0.; px(vL); pattern(id,vL,ln,cc,roughnessFactor,metalnessFactor,emX,vData.z); diffuseColor.rgb=cc; if(gH!=0.) normal=bumpN(-vViewPosition,normal,gH,1.); wN=normalize((vec4(normal,0.)*viewMatrix).xyz); if(id==11){ vec3 gV=normalize(uCam-vW); vec3 gR=reflect(-gV,wN); float gf=.07+.6*pow(1.-clamp(dot(gV,wN),0.,1.),3.); emX+=textureLod(uSky,skyUV(gR),2.).rgb*uSkyGain*gf*smoothstep(-.25,.12,gR.y)*(1.-.5*uWeather.w)*outside(vW+wN*.4); } }`}
        ${o.fSurface || ''}
        #ifndef NO_WEATHER
        if(uWeather.y>0.){ float sn=smoothstep(.45,.8,wN.y+(vn2(vW.xz*2.1)-.5)*.35)*uWeather.y*smoothstep(-.1,.2,uWeather.y-vn2(vW.xz*.6)*.6)*outside(vW); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.97),sn); roughnessFactor=mix(roughnessFactor,.75,sn); emX*=1.-sn; metalnessFactor*=1.-sn; }
        if(uWeather.x>0.){ float pd=smoothstep(.93,.995,wN.y)*smoothstep(.45,.62,fbm2(vW.xz*.45))*uWeather.x; wetK=uWeather.x*smoothstep(-.2,.5,wN.y); diffuseColor.rgb*=1.-.42*wetK; roughnessFactor=mix(roughnessFactor,mix(.42,.04,pd),wetK*.8); normal=normalize(mix(normal,normalize(vNormal)*(gl_FrontFacing?1.:-1.),pd*.9)); }
        #endif`)
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 V=normalize(uCam-vW); reflectedLight.directDiffuse+=lampLight(vW,wN,V,diffuseColor.rgb,roughnessFactor,lWrap); totalEmissiveRadiance+=emX; ${o.fLight || ''} }`)
      .replace('#include <fog_fragment>', `gl_FragColor.rgb=min(applyFog(gl_FragColor.rgb,vW),vec3(60.));`);
    s.fragmentShader = f;
    if (!f.includes('farShadow(vW);')) console.warn('far shadow hook missed');
  };
  return mat;
}

const cache = {};
/** The merged-geometry material. */
export const solid = () => (cache.solid ||= hook(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), { key: 'solid' }));
export const solid2 = () => (cache.solid2 ||= hook(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }), { key: 'solid2' }));
/** Characters: soft wrapped light, warm skin terminator, a sky rim to lift them off the background. */
export const charMat = () => (cache.char ||= hook(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), {
  key: 'char', defines: { NO_WEATHER: 1 },
  fSurface: 'lWrap=.35;',
  fLight: `float fr=pow(1.-max(dot(wN,V),0.),3.2); vec3 sk=textureLod(uSky,skyUV(normalize(reflect(-V,wN)*vec3(1.,.6,1.)+vec3(0,.35,0))),5.).rgb*uSkyGain; totalEmissiveRadiance+=sk*fr*.34*(.35+diffuseColor.rgb);
    float w=dot(wN,uSunDir); totalEmissiveRadiance+=uSunCol*diffuseColor.rgb*diffuseColor.rgb*vec3(1.,.42,.3)*smoothstep(-.35,.05,w)*smoothstep(.35,.0,w)*.12*(vData.w<.5?1.:.3);`,
}));

/** Glass: cheap sky-reflecting transparent pane. */
export function glassMat(color = '#9ec4cc', opacity = 0.25) {
  return hook(new THREE.MeshStandardMaterial({ color, roughness: 0.05, metalness: 0.1, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }), { key: 'glass', data: false, pattern: false, defines: { NO_WEATHER: 1 }, fLight: 'float fr=pow(1.-abs(dot(wN,V)),3.); totalEmissiveRadiance+=textureLod(uSky,skyUV(reflect(-V,wN)),2.).rgb*uSkyGain*(.05+fr*.8); diffuseColor.a=min(1.,diffuseColor.a+fr*.6);' });
}
export { G };

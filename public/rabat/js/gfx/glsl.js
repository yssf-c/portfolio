// GLSL shared by every material: noise, the baked sky lookup, aerial
// perspective, the far shadow map and small unshadowed point lights.
export const NOISE = /* glsl */`
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 h22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm2(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn2(p); p=p*2.03+17.1; a*=.5; } return s/.9375; }
float fbm3(vec3 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn3(p); p=p*2.03+7.1; a*=.5; } return s/.9375; }
`;

// The sky is baked into one 2:1 texture whose vertical axis is stretched around
// the horizon, where all the interesting light is.
export const SKYUV = /* glsl */`
vec2 skyUV(vec3 d){ float el=asin(clamp(d.y,-1.,1.))/1.5707963; return vec2(atan(d.z,d.x)*.15915494+.5, .5+.5*sign(el)*sqrt(abs(el))); }
`;

export const GLOBALS = /* glsl */`
uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uCam;
uniform sampler2D uSky; uniform vec4 uFog; uniform vec4 uFog2; uniform vec3 uFogTint; uniform float uSkyGain;
uniform sampler2D uFarMap; uniform mat4 uFarMat; uniform vec4 uFarInfo; uniform vec4 uCloudSh;
uniform vec4 uPL[24]; uniform vec4 uPC[24]; uniform int uPN; uniform vec4 uWeather; uniform vec4 uIn; float outside(vec3 p){ return 1.-step(uIn.x,p.x)*step(p.x,uIn.z)*step(uIn.y,p.z)*step(p.z,uIn.w)*step(p.y,3.2); }
`;

// uFog: density, height falloff, base height, start distance
// uFog2: height density, sun glow, max opacity, sky blur
export const FOGFN = /* glsl */`
float fogAmount(vec3 w){ vec3 r=w-uCam; float d=length(r); float dd=max(0.,d-uFog.w);
  float k=uFog.y*(r.y); float hi=uFog2.x*exp(-uFog.y*max(uCam.y-uFog.z,-20.))*(abs(k)>1e-3?(1.-exp(-k))/k:1.)*dd;
  return min(uFog2.z, 1.-exp(-(uFog.x*dd+hi))); }
vec3 fogColor(vec3 rd){ vec3 d=normalize(vec3(rd.x,max(rd.y,.015)+.02,rd.z)); vec3 c=textureLod(uSky,skyUV(d),uFog2.w).rgb*uSkyGain*uFogTint;
  float lm=max(c.r,max(c.g,c.b)); c*=min(1.,(.75+.35*lm)/max(lm,.001)); float m=max(dot(rd,uSunDir),0.); c+=uSunCol*(pow(m,6.)*.05+pow(m,32.)*.08)*uFog2.y; return c; }
vec3 applyFog(vec3 c, vec3 w){ float f=fogAmount(w); return mix(c, fogColor(normalize(w-uCam)), f); }
`;

export const SHADOWFN = /* glsl */`
float cloudShadow(vec3 w){ if(uCloudSh.x<=0.) return 1.; vec2 p=(w.xz-uSunDir.xz/max(uSunDir.y,.15)*w.y)*uCloudSh.y+uTime*uCloudSh.zw; float n=vn2(p)*.6+vn2(p*2.3+4.)*.4; return 1.-uCloudSh.x*smoothstep(.42,.68,n); }
float farShadow(vec3 w){ float cs=cloudShadow(w); if(uFarInfo.x<=0.) return cs; vec4 p=uFarMat*vec4(w,1.); vec3 q=p.xyz*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return cs;
  float s=0.; float t=uFarInfo.y; for(int i=0;i<4;i++){ vec2 o=vec2(i==0||i==2?-.5:.5, i<2?-.5:.5)*t; float z=textureLod(uFarMap,q.xy+o,0.).r; s+=step(q.z-uFarInfo.z,z); }
  return cs*mix(1.,s*.25,smoothstep(uFarInfo.w*.55,uFarInfo.w*.85,distance(w.xz,uCam.xz))); }
`;

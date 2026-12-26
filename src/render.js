import * as T from 'three'
import mineral from '../assets/mineral.rgba'
import { v3, roughMap } from './math.js'

const water = /* glsl */ `
uniform float uTime,uLamp,uScan,uLink,uDock;
uniform vec3 uHome,uAges;
uniform vec3 uBeacon;
uniform float uFlare;
uniform vec3 uLampL,uLampR,uLightDir,uSub,uJelly,uScanCenter;
uniform sampler2D uNoise;
const vec3 overhead=vec3(.397,.874,-.279);
float saturate(float x){return clamp(x,0.,1.);}
float square(float x){return x*x;}
float wave(vec2 p){
 vec4 n=texture2D(uNoise,p*.052 + vec2(.003,.001)*uTime);
 vec4 m=texture2D(uNoise,p*.073 + n.gb*.018-vec2(.002,.002)*uTime);
 return (n.a+m.a)*(.2+1.4*n.x);
}
vec3 waterColor(vec3 ray){
 float y=smoothstep(-.32,.73,ray.y);
 float back=max(dot(ray,normalize(vec3(.23,.54,-.84))),0.);
 vec3 far=mix(vec3(.0002,.0017,.004),vec3(.001,.045,.097),y);
 far+=vec3(.002,.084,.125)*pow(back,8.)*y;
 return far;
}
vec3 transmit(float d){
 return exp(-vec3(.071,.037,.032)*max(0.,d-1.6)-.017*max(d-32.,0.));
}
vec3 waterFog(vec3 color,vec3 ray,float d){
 vec3 trans=transmit(d);
 return color*trans + waterColor(ray)*(1.-exp(-.035*max(d-4.5,0.)));
}
float spot(vec3 p,vec3 dir,vec3 normal){
 float dist=length(p);
 vec3 v=p/max(dist,.001);
 float focus=smoothstep(.87,.995,dot(v,dir));
 return (.08+.92*max(0.,dot(normal,-v)))*square(focus)*42./(2.+.17*dist*dist)*exp(-.026*dist);
}
float localLight(vec3 p,vec3 normal){
 return (.22+.78*max(dot(normalize(p),normal),0.))/(1.+.21*dot(p,p));
}
vec3 sweep(vec3 p){
 if(uScan<=0.)return vec3(0.);
 float r=length(p-uScanCenter);
 float w=abs(r-uScan);
 return vec3(.07,.95,1.)*(.17*exp(-w*.96)+1.38*exp(-w*14.))*(1.-smoothstep(15.,27.,uScan));
}
`

const meshVertex = /* glsl */ `
attribute vec3 albedo;
attribute vec4 finish;
varying vec3 vP,vN,vC,vLocal;
varying vec4 vM;
uniform float uTime;
#ifdef SHOAL
uniform vec3 uSub;
#endif
void main(){
 vec3 p=position;
 vec3 n=normal;
 #ifdef SHOAL
 float haste=1.-smoothstep(3.,8.,length(instanceMatrix[3].xyz-uSub));
 float flex=(1.-smoothstep(-1.,.68,p.x));
 float phase=12.*uTime+p.x*3.+instanceMatrix[3].y*2.;
 p.z+=(.13+.145*haste)*flex*sin(phase);
 n.x-=(.36+.41*haste)*flex*cos(phase)*n.z;
 vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);
 n=mat3(instanceMatrix)*n;
 #else
 #ifdef REEF
 float current=.65*sin(uTime*1.07+position.x*.71)+.35*cos(uTime*.67+position.z*.95);
 p.xz+=current*vec2(.044,.021)*smoothstep(.12,.92,finish.z);
 #endif
 vec4 w=modelMatrix*vec4(p,1.);
 #endif
 vP=w.xyz;vN=mat3(modelMatrix)*n;
 vC=albedo;vM=finish;vLocal=position;
 gl_Position=projectionMatrix*viewMatrix*w;
}
`
const meshFragment =
  /* glsl */ `
uniform sampler2D uRelief,uMineral;
#ifdef HAB
uniform sampler2D uOriel;
#endif

#ifdef PAINT
uniform sampler2D uLivery,uShellOcc;
uniform mat4 uShellSun;
float exposure(vec3 pos){
 vec3 uv=(uShellSun*vec4(pos,1.)).xyz*.5+.5;
 float c=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  float z=texture2D(uShellOcc,uv.xy+vec2(float(i),float(j))*.00136).r;
  c+=smoothstep(-.0025,.00053,z-uv.z);
 }
 return c/9.;
}
#endif
varying vec3 vP,vN,vC,vLocal;
varying vec4 vM;
` +
  water +
  /* glsl */ `
void main(){
 vec3 V=cameraPosition-vP;
 float d=length(V); V/=d;
 vec3 N=vN*inversesqrt(max(dot(vN,vN),1.e-10));
 vec3 base=vC;
 float rough=vM.x,metal=vM.y,ao=min(vM.w,1.);
 float emission=vM.z;
 float exposed=1.;
 float silt=0.;
 float patina=0.;
 vec3 livingFilm=vec3(0.);
 #ifdef REEF
 vec4 polyp=texture2D(uNoise,(vP.xz+vP.y*vec2(.41,.63))*.72);
 vec4 tissue=texture2D(uNoise,(vP.xz+vP.y*vec2(-.57,.68))*3.69);
 N=normalize(N+vec3(polyp.gb-.5,polyp.g-.5)*.33+vec3(tissue.b-.5,tissue.gb-.5)*.13);
 base*=.42+.66*polyp.r+.298*tissue.r;
 float rim=pow(1.-clamp(abs(dot(N,V)),0.,1.),3.);
 livingFilm+=base*vec3(.81,.85,.91)*(.021+.19*rim)*(.47+.97*tissue.a);
 if(emission>.06){
   float rush=sin(uTime*1.32-vP.z*.92+vP.x*.77-vP.y*.48);
   emission*=.86+.19*rush;
   if(uScan>0.){
    float gap=uScan-length(vP-uScanCenter);
    emission*=1.+2.6*smoothstep(-1.1,.0,gap)*(1.-smoothstep(.0,4.3,gap))*(1.-smoothstep(19.,27.,uScan));
   }
 }
 #endif
 #ifdef SHOAL
 // Silvery lateral line and a broken row of pinpoint photophores.
 float u=vLocal.x;
 float y=vLocal.y+.041*cos(u*3.);
 float flank=smoothstep(.032,.106,abs(vLocal.z))*(1.-smoothstep(.42,.57,u));
 float ridge=exp(-abs(y-.046)*27.)*flank;
 float flecks=pow(.5+.5*cos(u*48.),6.)*exp(-abs(y+.121)*34.)*flank;
 base=mix(base,vec3(.53,.68,.64),ridge*.78);
 livingFilm+=vec3(.13,.743,.825)*(.84*flecks+.072*ridge);
 #endif
 #ifdef ROCK
 // At long range water absorption hides mineral microrelief. Stop sampling
 // the close-range maps as detail fades out under the water color.
 vec2 farUV=vP.xz+vP.y*vec2(.12,.81);
 float exposure=.34+1.05*texture2D(uNoise,farUV*.143).r;
 vec3 distant=base*ao*(vec3(.028,.061,.081)+exposure*vec3(.104,.318,.426)*max(0.,dot(N,overhead)));
 distant+=vec3(.007,.039,.074)*ao*pow(max(dot(reflect(-V,N),overhead),0.),8.);
 #ifdef ECO
 const vec2 detailRange=vec2(20.,33.);
 #else
 const vec2 detailRange=vec2(27.,41.);
 #endif
 if(d>=detailRange.y){
   gl_FragColor=vec4(waterFog(distant,-V,d),1.);
   return;
 }
 #endif
 #ifdef BUOY
 vec2 uv=vec2(atan(vLocal.x,vLocal.z)*.463,vLocal.y*.376);
 vec4 wear=texture2D(uNoise,uv);
 N=normalize(N+.127*vec3(wear.gb-.5,wear.b-.5));
 if(emission>0.){
   float flicker=pow(.5+.5*sin(3.21*uTime+vLocal.y),3.);
   emission*=mix(.09,1.,uDock)*(.47+.37*flicker);
   if(uLink>=0.)emission+=exp(-2.9*uLink)*2.38;
 }else{
   base*=.61+.65*wear.r;
   rough+=.08*wear.b;
 }
 if(vLocal.y>2.12&&uLink>0.){
  for(int j=0;j<3;j++){
   float crest=vLocal.y-2.12-18.6*(uLink-.39*float(j));
   livingFilm+=vec3(.171,1.32,.701)*exp(-1.11*abs(crest))*7.;
  }
 }
 #endif
 #ifndef PAINT
 vec4 lightTex=texture2D(uRelief,(vP.xz+vec2(25.125,54.125))/vec2(50.25,96.25));
 float top=lightTex.r*60.-12.;
 float occluder=lightTex.b*60.-12.;
 float coverage=1.-smoothstep(.1,1.7,vP.y-top);
 float attenuation=1.-smoothstep(23.,25.,abs(vP.x));
 ao*=mix(1.,.36+.66*lightTex.g,coverage*attenuation);
 exposed=mix(1.,smoothstep(occluder-.52,occluder+.26,vP.y),attenuation);
 #endif
 #ifdef ROCK
 vec3 t=vP*vec3(.178,.231,.178);
 #ifdef ECO
 // An oblique projection preserves the grain on the cliff walls as well
 // as on the seabed and needs only one material lookup.
 vec4 m=texture2D(uMineral,t.xz+t.y*vec2(.53,.91));
 vec3 slope=vec3(m.r-.5,.53*(m.r-.5)+.91*(m.g-.5),m.g-.5);
 slope-=N*dot(slope,N);
 float fine=.5;
 #else
 vec3 f=N*N; f*=f; f/=max(.001,dot(f,vec3(1.)));
 vec4 a=texture2D(uMineral,t.yz),b=texture2D(uMineral,t.xz),c=texture2D(uMineral,t.xy);
 vec4 m=f.x*a+f.y*b+f.z*c;
 vec3 slope=f.x*vec3(0.,a.rg-.5)+f.y*vec3(b.r-.5,0.,b.g-.5)+f.z*vec3(c.rg-.5,0.);
 float fine=texture2D(uNoise,vec2(t.x+t.z*.76,t.z+t.y*.83)*6.3).r;
 #endif
 float strata=texture2D(uNoise,vec2(t.x*.27+t.z*.16,t.y*1.6+t.x*.12)).r;
 silt=smoothstep(.69,.97,N.y)*smoothstep(-1.,1.,3.*base.g-.17);
 patina=smoothstep(.47,.83,m.a+.32*(strata-.5));
 N=normalize(N+(1.39-.71*silt)*slope);
 vec3 mineralColor=mix(vec3(.64,.72,.87),vec3(1.38,.87,.69),smoothstep(.41,.67,strata));
 mineralColor=mix(mineralColor,vec3(.55,1.21,.85),patina*.66);
 base=mix(base*mineralColor,vec3(.219,.21,.183),silt*.59);
 base*=.23+1.38*m.b+.21*fine;
 ao*=.39+.82*m.b;
 #endif
 #ifdef VENT
 vec2 thermalUV=vec2(vP.x+.63*vP.z,vP.y+.22*vP.z);
 vec4 quartz=texture2D(uMineral,thermalUV*vec2(.46,.23));
 vec4 grain=texture2D(uNoise,thermalUV*vec2(.49,1.23)+quartz.gr*.052);
 vec4 bands=texture2D(uNoise,thermalUV*vec2(.214,.95)+vec2(.32,.22)*quartz.aa);
 float mantle=texture2D(uNoise,thermalUV*vec2(.343,.188)+quartz.gr*.057).r;
 float crack=abs(mantle-.54+.061*bands.r);
 float veins=(.146*exp(-21.*crack)+2.1*exp(-138.*crack));
 vec3 pyrite=mix(vec3(.29,.15,.026),vec3(.51,.32,.071),quartz.b);
 float ridge=smoothstep(.56,.78,quartz.b*.32+grain.r*.22+bands.a*.62);
 base=mix(base,pyrite,ridge*.83);
 base*=.24+.83*quartz.b+.55*grain.r;
 N=normalize(N+vec3(quartz.rg-.5,grain.g-.5)*.863);
 ao*=.37+.68*quartz.b+.29*grain.r;
 float front=.42+.58*pow(.5+.5*sin(2.8*vP.y-1.56*uTime+quartz.r),3.);
 float bacteria=smoothstep(.29,.62,bands.r+quartz.a*.26);
 livingFilm=vec3(.032,1.29,.512)*bacteria*veins*front;
 livingFilm+=vec3(.14,.85,.65)*(.13+quartz.r)*pow(grain.a,4.)*step(.53,quartz.b);
 if(uAges.z>=0.){
   float surge=exp(-abs(vP.y+2.4-7.2*uAges.z)*1.29);
   livingFilm*=1.+3.41*surge;
   livingFilm+=vec3(.021,.52,.16)*surge*bacteria;
 }
 #endif
 #ifdef HAB
 vec2 panel=vec2(vLocal.x+.63*vLocal.z,vLocal.y+.21*vLocal.z);
 vec4 coat=texture2D(uNoise,panel*.38);
 vec4 scale=texture2D(uNoise,panel*1.64+coat.bg*.06);
 vec4 drip=texture2D(uNoise,panel*vec2(.88,.082)+.016*coat.rg);
 if(vM.w>1.5&&vM.w<2.5){
  vec2 uv=vec2((vLocal.x-.8)*sign(vLocal.z)/5.98,(vLocal.y-1.342)/1.)+.5;
  if(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
    vec4 mark=texture2D(uOriel,uv);
    base=mix(base,mark.rgb,mark.a);
  }
 }
 if(vM.w>2.5&&vM.w<3.5){
   float pane=floor((vLocal.x+.304)/1.033+.5);
   float leak=smoothstep(.45,.91,coat.r+.27*drip.r);
   float flux=cos(uTime*3.+pane)*.083+cos(uTime*34.-pane)*.037;
   float failed=step(.01,pane)*step(pane,1.99);
   float signal=pow(.5+.5*sin(uTime*2.6),13.);
   emission*=(1.36-.67*leak+flux)*(1.-failed*signal*.91);
   if(uAges.y>=0.){
    float acknowledge=exp(-square((uAges.y-.57-.066*pane)*5.7));
    emission*=1.+.97*acknowledge;
   }
   base*=mix(vec3(.53,.15,.13),vec3(1.01,1.14,.91),smoothstep(-.48,.36,vLocal.y));
   N=normalize(N+vec3(coat.gb-.5,scale.g-.5)*.09);
   rough=.21;
 }else if(emission<.08){
   float patina=smoothstep(.42,.73,coat.r*.62+drip.r*.62+scale.r*.41-.26);
   float scab=smoothstep(.59,.74,.51*scale.r+.49*coat.r);
   base=mix(base,vec3(.178,.045,.013),patina*(vM.w>1.5?.55:.92));
   base=mix(base,vec3(.038,.045,.027),scab*.82);
   base*=.32+.52*coat.r+.31*scale.r+.3*drip.r;
   rough=mix(rough,.93,.74*patina);
   N=normalize(N+vec3(scale.bg-.5,coat.b-.5)*(.18+.69*scab+.21*patina));
   ao*=.72+.35*smoothstep(-1.7,2.3,vLocal.y);
   if(vM.w>1.5&&vM.w<2.5)emission=.66*(.66+.34*drip.r);
 }else if(vM.w>3.5){
   emission*=.18+1.61*pow(.5+.5*sin(uTime*3.87),6.);
 }
 #endif
 #ifdef PAINT
 if(vM.w>1.5 && vM.w<4.5){
  vec2 px=vec2(-1.);
  if(vM.w<2.5){
    float a=atan(vLocal.y+.03,abs(vLocal.x)-1.14);
    px=vec2(1536.*(.5+sign(vLocal.x)*(.679-vLocal.z)/1.04),384.-a*481.);
    if(px.y>755.)px.x=-1.;
  }else if(vM.w<3.5){
    px=vec2(1536.*(.5+sign(vLocal.x)*(.14-vLocal.z)/1.65),897.-(vLocal.y-.8)*931.);
    if(abs(px.y-897.)>118.||abs(vLocal.x)<.667)px.x=-1.;
  }else{
    px=vec2(768.+vLocal.x*1348.,1280.-(vLocal.y-.60)*1348.);
    if(px.y<1024.||vLocal.z<1.12)px.x=-1.;
  }
  if(px.x>=0.&&px.x<=1536.&&px.y>=0.&&px.y<1536.){
    vec4 livery=texture2D(uLivery,vec2(px.x/1536.,1.-px.y/1536.));
    base=mix(base,livery.rgb,livery.a);
  }
 }
 vec4 n=texture2D(uNoise,(vLocal.xz+vLocal.y*vec2(.562,.67))*.88);
 N=normalize(N+vec3(n.gb-.5,n.g-.5)*.052);
 base*=.69+n.r*.45;
 float grunge=texture2D(uNoise,vLocal.xy*vec2(1.4,.28)+vLocal.z*vec2(.91,.04)).r;
 float edge=texture2D(uNoise,vLocal.xz*vec2(7.9,4.3)+vLocal.y*vec2(.97,4.75)).r;
 float fleck=smoothstep(.6,.76,(1.-grunge)*.32+edge*.38+(1.-n.r)*.3);
 base=mix(base,base*.26+vec3(.014,.021,.026),fleck);
 rough+=.22*fleck;
 N=normalize(N+vec3(fleck-.12)*.109);
 rough+=n.r*.16-.08;
 #endif
 vec3 H=normalize(V+overhead);
 float ndv=saturate(dot(N,V));
 float fres=pow(1.-ndv,4.);
 float ndl=max(dot(N,overhead),0.);
 vec3 R=reflect(-V,N);
 float gloss=mix(5.,180.,square(1.-rough));
 float sky=clamp(.49+.53*N.y,.055,1.);
 vec2 plane=vP.xz-vP.y*overhead.xz/overhead.y;
 float sun=wave(plane);
 float occl=.28+.82*smoothstep(.25,.75,texture2D(uNoise,plane*.0377).r);
 vec3 irradiance=vec3(.046,.131,.184)*sky + vec3(.012,.024,.036);
 irradiance+=vec3(.155,.55,.66)*ndl*(.44+.64*sun)*occl*(.16+.94*exposed);
 float lamp=spot(vP-uLampL,uLightDir,N)+spot(vP-uLampR,uLightDir,N);
 #ifdef HAB
 lamp*=vM.w>2.5?.045:.44;
 #endif
 #ifdef VENT
 lamp*=.27;
 #endif
 #ifdef BUOY
 lamp*=.089;
 #endif
 #ifdef PAINT
 irradiance+=vec3(.69,.74,.77)*(.035+.95*max(0.,dot(N,normalize(vec3(-.52,.83,.36)))))*sky;
 irradiance+=vec3(.36,.22,.12)*max(0.,dot(N,vec3(.67,.12,.61)));
 #endif
 irradiance+=vec3(.89,.97,1.)*lamp*uLamp;
 irradiance+=vec3(.035,.85,1.45)*localLight(uJelly-vP,N)*4.8;
 irradiance+=vec3(1.,.255,.051)*localLight(vec3(-6.,3.,-15.)-vP,N)*6.8;
 irradiance+=vec3(.032,1.,.66)*localLight(vec3(9.,2.,-28.)-vP,N)*7.;
 #ifdef BUOY
 irradiance+=vec3(1.43,.74,.62)*(.69+.33*N.y+.28*ndv);
 #else
 irradiance+=vec3(.077,1.,.693)*localLight(uHome-vP,N)*6.3*uDock;
 #endif
 #ifdef ROCK
 vec3 subShadow=uSub-vP;
 if(subShadow.y>0.){
   vec2 footprint=subShadow.xz-subShadow.y*overhead.xz/overhead.y;
   float soft=exp(-dot(footprint,footprint)/(2.85+.16*subShadow.y));
   ao*=1.-.61*soft*exp(-.14*subShadow.y);
 }
 float under=max(0.,2.7-vP.y);
 float lab=exp(-square((vP.x+8.)*.139)-square((vP.z+14.6)*.29));
 ao*=1.-.78*lab*smoothstep(1.,3.,under);
 #endif
 vec3 reflected=vec3(.045,.24,.33)*smoothstep(-.14,.74,R.y)*(1.-rough*.84);
 reflected+=vec3(.075,.45,.62)*pow(max(0.,dot(R,overhead)),7.);
 reflected+=vec3(.79,1.,1.)*pow(max(0.,dot(N,H)),gloss)*(.2+gloss*.021);
 #ifdef PAINT
 reflected+=vec3(.95,.78,.51)*pow(max(dot(N,normalize(V+vec3(-.47,.76,.45))),.0),gloss)*(.24+gloss*.031);
 #endif
 vec3 spec=mix(vec3(.043),base,metal);
 spec+=(1.-spec)*fres;
 vec3 lit=(base*irradiance*(1.-metal*.65) + reflected*spec)*ao;
 lit+=fres*vec3(.025,.19,.26)*sky*(1.-rough)*ao;
 #ifdef PAINT
 lit+=base*vec3(.62,1.28,1.54)*max(0.,dot(N,vec3(.79,.36,-.48)))*(.31+.5*ndl);
 lit+=vec3(.11,.43,.59)*pow(max(0.,dot(R,normalize(vec3(.83,.76,-.38)))),11.)*(1.-rough);
 lit*=mix(.52,1.,smoothstep(-.65,.88,vLocal.y));
 float occlusion=exposure(vLocal);
 lit*=mix(vec3(.32,.37,.41),vec3(1.05),occlusion);
 #endif
 #ifdef PAINT
 if(emission>10.)emission*=uLamp;
 if(vM.w>5.5)emission*=.52+1.27*uFlare;
 vec3 beacon=uBeacon-vP;
 float amber=(.06+.79*uFlare)*max(0.,dot(N,normalize(beacon)))/(.73+16.*dot(beacon,beacon));
 lit+=(base+vec3(.063))*vec3(1.75,.32,.04)*amber;
 #endif
 lit+=base*emission+livingFilm;
 #ifndef PAINT
 if(emission>0.)lit+=base*vec3(max(0.,base.r-base.b)*emission*min(3.,d*.105),0.,0.);
 #endif
 #ifndef PAINT
 lit+=sweep(vP);
 #endif
 #ifdef ROCK
 lit=mix(lit,distant,smoothstep(detailRange.x,detailRange.y,d));
 #endif
 gl_FragColor=vec4(waterFog(lit,-V,d),1.);

}
`

const fullscreen = /* glsl */ `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}
`
const ray = /* glsl */ `
varying vec2 vUv;
uniform mat4 uRays;
vec3 rayAt(vec2 uv){
 return normalize((uRays*vec4(uv*2.-1.,1.,1.)).xyz);
}
`
const skyFS =
  water +
  ray +
  /* glsl */ `
void main(){gl_FragColor=vec4(waterColor(rayAt(vUv)),1.);}
`
const volume =
  water +
  ray +
  /* glsl */ `
#ifdef ECO
const int aoSteps=4, beamSteps=8, waterSteps=7;
#else
const int aoSteps=7, beamSteps=14, waterSteps=12;
#endif
uniform sampler2D uDepth;
uniform vec2 uClip;
uniform vec3 uView;
uniform vec2 uScreen;
float zAt(vec2 uv){
 return (uClip.x*uClip.y)/(uClip.y-texture2D(uDepth,uv).r*(uClip.y-uClip.x));
}
float elevation(vec2 uv,float z,float r){
 float dz=z-zAt(uv);
 return dz*inversesqrt(r*r+dz*dz)*max(0.,1.-abs(dz)/(.59+3.*r));
}
float ambient(float z){
 if(z>30.)return 1.;
 float ao=0.;
 float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float radius=mix(.13,.58,smoothstep(9.,28.,z));
 for(int i=0;i<aoSteps;i++){
  float r=radius*(.18+float(i)*1.38/float(aoSteps-1));
  float a=2.39996*(float(i)+.67*seed);
  vec2 diff=vec2(cos(a),sin(a))*uScreen*(r/z);
  float h=elevation(vUv+diff,z,r)+elevation(vUv-diff,z,r);
  ao+=max(0.,h-.08);
 }
 return mix(exp(-ao*1.96/float(aoSteps)),1.,smoothstep(8.,30.,z));
}
float scattered(vec3 ray,float d,vec3 p,float r){
 vec3 q=p-cameraPosition;
 float t=dot(q,ray);
 vec3 off=q-ray*clamp(t,0.,d);
 return exp(-dot(off,off)/(r*r))*smoothstep(-r,r,t);
}
float shaft(vec3 v,float d,vec3 at,float r){
 // Closest point of the camera ray to a narrow vertical column of the bloom.
 vec3 q=cameraPosition-at;
 float cosine=dot(v,overhead),den=max(.025,1.-cosine*cosine);
 float u=(cosine*dot(q,overhead)-dot(q,v))/den;
 vec3 hit=q+v*u;
 float h=dot(hit,overhead);
 vec3 delta=hit-h*overhead;
 float f=0.16+1.27*smoothstep(1.,25.,h);
 float r2=r*(1.32-.58*smoothstep(.0,32.,h));
 float vis=smoothstep(-r,r,d-u)*smoothstep(.0,4.,u);
 return f*vis*exp(-.018*max(.0,u)-dot(delta,delta)/(r2*r2));
}
float cone(vec3 v,vec3 o,float depth){
 // Clip the view ray against both end planes and the expanding beam.
 // March only the interval actually in the cone, including near-axial rays.
 float k=dot(v,uLightDir),z=dot(o,uLightDir);
 float a=0.,b=depth;
 if(abs(k)>.0001){
  float near=-z/k,far=(29.-z)/k;
  a=max(a,min(near,far));b=min(b,max(near,far));
 }else if(z<0.||z>29.)return 0.;
 if(a>=b)return 0.;
 vec3 q=o-z*uLightDir,perp=v-k*uLightDir;
 float rr=.19+.194*z,slope=.194*k;
 float A=dot(perp,perp)-1.7*slope*slope,B=dot(perp,q)-1.7*rr*slope,C=dot(q,q)-1.7*rr*rr;
 float D=B*B-A*C;
 if(A>0.&&D<0.)return 0.;
 if(abs(A)<.00001){
  if(abs(B)<.00001){if(C>0.)return 0.;}
  else if(B>0.)b=min(b,-.5*C/B);
  else a=max(a,-.5*C/B);
 }else if(D>0.){
  float r=sqrt(D);
  if(A>0.||k>0.)a=max(a,(-B-r)/A);
  if(A>0.||k<0.)b=min(b,(-B+r)/A);
 }
 if(a>=b)return 0.;
 float ds=(b-a)/float(beamSteps);
 float light=0.;
 for(int i=0;i<beamSteps;i++){
  float u=(float(i)+.5)/float(beamSteps);
  float f=1.-k*.52+u*k*.52;
  float t=a+(b-a)*u*f;
  vec3 delta=q+perp*t;
  float h=z+t*k;
  float angle=dot(delta,delta)/square(.19+h*.194);
  float aperture=1.-smoothstep(.0,1.7,angle)+.52*exp(-8.*angle);
  light+=aperture*smoothstep(.0,.33,h)*exp(-.102*h)/(1.+.31*h)*(f+u*k*.52);
 }
 float scatter=1.-.76*smoothstep(.865,.995,k);
 vec3 hit=cameraPosition+v*mix(a,b,.43);
 float drift=texture2D(uNoise,hit.xz*.146+hit.y*vec2(.09,.172)+uTime*.034).r;
 return light*ds*scatter*(.84+.34*drift);
}
void main(){
 vec3 rd=rayAt(vUv);
 float near=uClip.x,far=uClip.y;
 float depth=texture2D(uDepth,vUv).x;
 float d=near*far/((far-depth*(far-near))*max(.5,dot(rd,uView)));
 vec3 c=vec3(0.);
 float dist=min(68.,d);
 float sum=0.;
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 for(int i=0;i<waterSteps;i++){
  float t=dist*(float(i)+jitter)/float(waterSteps);
  vec3 p=cameraPosition+rd*t;
  vec2 uv=p.xz-p.y*overhead.xz/overhead.y;
  vec4 n=texture2D(uNoise,uv*vec2(.041,.027)+vec2(.00098,.001)*uTime);
  float v=.09+.81*smoothstep(.38,.77,n.r+.083*n.a);
  vec2 mid=(uv-vec2(2.7,-13.4))*vec2(.165,.071);
  float mass=exp(-dot(mid,mid))+.077;
  sum+=v*mass*exp(-.033*t)*smoothstep(-6.,11.,p.y);
 }
 sum*=dist/float(waterSteps);
 c+=vec3(.0009,.038,.052)*sum*(.41+pow(max(0.,dot(rd,overhead)),2.));
 float shaftGlow=shaft(rd,d,vec3(-11.6,0.,-18.),1.85)+.37*shaft(rd,d,vec3(-8.2,0.,-16.),.54)+
        .63*shaft(rd,d,vec3(-7.51,0.,-14.),.97)+.21*shaft(rd,d,vec3(-12.21,0.,-13.),.48)+
        .51*shaft(rd,d,vec3(3.82,0.,-8.),2.1);
 c+=vec3(.003,.126,.171)*shaftGlow;
 c+=vec3(.009,.052,.093)*scattered(rd,d,uJelly+vec3(0.,.3,0.),4.43)*smoothstep(5.,13.,distance(cameraPosition,uJelly));
 c+=vec3(.055,.013,.002)*scattered(rd,d,vec3(-8.39,2.48,-12.4),2.42);
 c+=vec3(.022,.123,.092)*scattered(rd,d,vec3(9.,1.,-27.4),3.73)*exp(-.021*distance(cameraPosition,vec3(9.,1.,-27.4)));
 c+=vec3(.12,.021,.002)*scattered(rd,d,uBeacon,.34)*(.05+.95*uFlare);
 if(uDock>.1){
  vec3 top=uHome+vec3(0.,1.97,0.);
  float pulse=pow(.5+.5*sin(3.21*uTime+1.97),3.);
  c+=vec3(.002,.118,.137)*shaft(rd,d,uHome-vec3(.72,4.1,-.31),3.5);
  c+=vec3(.007,.067,.047)*scattered(rd,d,top,2.072)*(.68+.71*pulse);
  c+=vec3(.132,.61,.545)*scattered(rd,d,top,.32)*(.691+.826*pulse);
  if(uLink>=0.){
   for(int j=0;j<3;j++){
    float crest=18.6*(uLink-.39*float(j));
    if(crest>0.&&crest<22.)c+=vec3(.221,1.42,.99)*scattered(rd,d,top+vec3(0.,crest,0.),.401);
   }
  }
 }
 if(uLamp>.001){
  float beams=cone(rd,cameraPosition-uLampL,d)+cone(rd,cameraPosition-uLampR,d);
  c+=uLamp*vec3(.226,.534,.675)*beams*.146;
 }
 gl_FragColor=vec4(c,ambient(zAt(vUv)));
}
`
const bright = /* glsl */ `
uniform sampler2D uFrame,uHaze;
varying vec2 vUv;
void main(){
 vec3 c=texture2D(uFrame,vUv).rgb+texture2D(uHaze,vUv).rgb;
 float y=max(max(c.r,c.g),c.b);
 gl_FragColor=vec4(c*smoothstep(.18,1.12,y),1.);
}
`
const blur = /* glsl */ `
uniform sampler2D uImage;
uniform vec2 uStep;
varying vec2 vUv;
void main(){
 vec2 t=uStep;
 vec3 c=texture2D(uImage,vUv).rgb*.25;
 c+=.1875*texture2D(uImage,vUv+t).rgb;
 c+=.1875*texture2D(uImage,vUv-t).rgb;
 c+=.1875*texture2D(uImage,vUv+vec2(t.x,-t.y)).rgb;
 c+=.1875*texture2D(uImage,vUv+vec2(-t.x,t.y)).rgb;
 gl_FragColor=vec4(c,1.);
}
`
const finish = /* glsl */ `
uniform sampler2D uFrame,uHaze,uB1,uB2,uB3,uB4;
uniform vec2 uTexel;
uniform float uTime;
varying vec2 vUv;
vec3 tone(vec3 x){
 // Soft shoulder with a slight cyan bias in the toe.
 return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
float luma(vec3 x){return dot(x,vec3(.23,.65,.12));}
float brightness(vec2 at){
 float e=luma(texture2D(uFrame,at).rgb);
 return sqrt(e/(.27+e));
}
vec3 soften(vec3 color){
 // Estimate a local edge in compressed light, then blend narrowly along
 // its tangent. Isolated highlights keep their radiance for the bloom pass.
 float n=brightness(vUv+vec2(0.,uTexel.y)),s=brightness(vUv-vec2(0.,uTexel.y));
 float w=brightness(vUv-vec2(uTexel.x,0.)),e=brightness(vUv+vec2(uTexel.x,0.));
 float value=luma(color);
 float m=sqrt(value/(.27+value));
 float hi=max(m,max(max(e,w),max(n,s))),lo=min(m,min(min(e,w),min(n,s)));
 float energy=smoothstep(max(.045,.12*hi),max(.14,.38*hi),hi-lo);
 if(energy<.002)return color;
 vec2 t=vec2(s-n,e-w);
 vec2 dir=uTexel*t*(.92/max(.08,length(t)));
 vec3 a=texture2D(uFrame,vUv-dir).rgb,b=texture2D(uFrame,vUv+dir).rgb;
 float da=.15+value,wa=da/(da+.56*luma(a)),wb=da/(da+.56*luma(b));
 return mix(color,(a*wa+b*wb+color*.68)/(wa+wb+.68),.71*energy);
}
void main(){
 vec2 p=vUv-.5;
 float rad=dot(p,p);
 vec2 fringe=p*rad*uTexel*3.;
 vec3 color=texture2D(uFrame,vUv).rgb;
 color.r=texture2D(uFrame,vUv+fringe).r;color.b=texture2D(uFrame,vUv-fringe).b;
 color=soften(color);
 vec4 haze=texture2D(uHaze,vUv);
 color=color*haze.a+haze.rgb;
 vec3 glow=.26*texture2D(uB1,vUv).rgb+.24*texture2D(uB2,vUv).rgb+
           .38*texture2D(uB3,vUv).rgb+.6*texture2D(uB4,vUv).rgb;
 color+=glow*.36;
 color*=1.19*(1.-smoothstep(.035,.49,rad)*.72);
 color=tone(color);
 color=pow(color,vec3(.465,.476,.466));
 color+=vec3(.001,.008,.018);
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy+mod(floor(uTime*24.),41.),vec2(.06711056,.00583715))));
 color+=(grain-.5)*.024;
 gl_FragColor=vec4(color,1.);
}
`

const uniform = (value) => ({ value })
export function createPipeline(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  })
  renderer.autoClear = false
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(46, 1, 0.085, 154)
  const map = new T.DataTexture(mineral, 512, 512)
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.needsUpdate = true
  const uniforms = {
    uMineral: uniform(map),
    uNoise: uniform(roughMap()),
    uTime: uniform(0),
    uLamp: uniform(1),
    uScan: uniform(0),
    uBeacon: uniform(v3()),
    uAges: uniform(v3(-1, -1, -1)),
    uFlare: uniform(0),
    uLampL: uniform(v3()),
    uLampR: uniform(v3()),
    uLightDir: uniform(v3(0, 0, -1)),
    uSub: uniform(v3()),
    uJelly: uniform(v3(2, 6, -2)),
    uScanCenter: uniform(v3()),
    uHome: uniform(v3()),
    uDock: uniform(0),
    uLink: uniform(-1),
    uViewport: uniform(new T.Vector2()),
    uScreen: uniform(new T.Vector2()),
    uRays: uniform(new T.Matrix4()),
    uView: uniform(v3()),
    uClip: uniform(new T.Vector2(camera.near, camera.far)),
  }
  const mesh = (defines = {}, props = {}) =>
    new T.ShaderMaterial({
      defines,
      vertexShader: meshVertex,
      fragmentShader: meshFragment,
      uniforms,
      ...props,
    })
  const full = (fragmentShader, extra = {}) =>
    new T.ShaderMaterial({
      vertexShader: fullscreen,
      fragmentShader,
      uniforms: { ...uniforms, ...extra },
      depthTest: false,
      depthWrite: false,
    })
  const paint = mesh({ PAINT: 1 }),
    rock = mesh({ ROCK: 1 }),
    standard = mesh({ REEF: 1 })
  const planes = new T.PlaneGeometry(2, 2)
  const sky = new T.Mesh(planes, full(skyFS))
  sky.frustumCulled = false
  sky.material.depthTest = true
  sky.renderOrder = 1000
  scene.add(sky)
  const quad = new T.Mesh(planes, full(blur))
  quad.frustumCulled = false
  const flat = new T.Scene()
  flat.add(quad)
  const hdr =
    renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
  const target = (depthBuffer = false) =>
    new T.WebGLRenderTarget(1, 1, { depthBuffer, type: hdr ? T.HalfFloatType : T.UnsignedByteType })
  const frame = target(true),
    haze = target()
  frame.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
  const levels = Array.from({ length: 4 }, () => [target(), target()])
  const resolve = { uFrame: uniform(frame.texture), uHaze: uniform(haze.texture) }
  const volumes = full(volume, { uDepth: uniform(frame.depthTexture) })
  const extract = full(bright, resolve),
    down = full(blur, { uImage: uniform(null), uStep: uniform(new T.Vector2()) })
  const final = full(finish, {
    ...resolve,
    uTexel: uniform(new T.Vector2()),
    ...Object.fromEntries(levels.map((a, i) => ['uB' + (i + 1), uniform(a[1].texture)])),
  })
  let reduced = false
  function resize(w, h, scale = 1, eco = false) {
    if (reduced !== eco) {
      reduced = eco
      for (const mat of [rock, volumes]) {
        if (eco) mat.defines.ECO = 1
        else delete mat.defines.ECO
        mat.needsUpdate = true
      }
    }
    camera.aspect = w / h
    uniforms.uScreen.value.set((1.18 * h) / w, 1.18)
    camera.updateProjectionMatrix()
    const W = Math.max(4, Math.round(w * scale)),
      H = Math.max(4, Math.round(h * scale))
    const divisor = eco ? 3 : 2
    uniforms.uViewport.value.set(W, H)
    renderer.setSize(W, H, false)
    frame.setSize(W, H)
    haze.setSize(Math.ceil(W / divisor), Math.ceil(H / divisor))
    levels.forEach((pair, i) =>
      pair.forEach((rt) => rt.setSize(Math.ceil(W / (2 << i)), Math.ceil(H / (2 << i))))
    )
    final.uniforms.uTexel.value.set(1 / W, 1 / H)
  }
  function pass(material, target) {
    quad.material = material
    renderer.setRenderTarget(target)
    renderer.render(flat, camera)
  }
  renderer.info.autoReset = false
  function render() {
    renderer.info.reset()
    camera.updateMatrixWorld()
    camera.getWorldDirection(uniforms.uView.value)
    uniforms.uRays.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
    renderer.setRenderTarget(frame)
    renderer.clear()
    renderer.render(scene, camera)
    pass(volumes, haze)
    for (let i = 0; i < levels.length; i++) {
      const [a, b] = levels[i]
      if (i === 0) pass(extract, a)
      else {
        down.uniforms.uImage.value = levels[i - 1][1].texture
        down.uniforms.uStep.value.set(0.53 / a.width, 0.53 / a.height)
        pass(down, a)
      }
      down.uniforms.uImage.value = a.texture
      down.uniforms.uStep.value.set(1.11 / a.width, 1.11 / a.height)
      pass(down, b)
    }
    pass(final, null)
  }
  return { renderer, scene, camera, uniforms, water, paint, rock, standard, mesh, resize, render, hdr }
}

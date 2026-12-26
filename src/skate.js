import * as T from 'three'
import { Batch, surface, glow } from './geometry.js'
import { v3, step, sin, cos } from './math.js'

// A pelagic relative of a skate. The disc has separate dorsal and ventral
// skins with a thickened axial muscle, a rostral ridge and swept wings.
function shape() {
  const mesh = new Batch()
  for (const side of [-1, 1]) {
    mesh.grid(
      46,
      140,
      (u, v) => {
        const span = sin((v - 0.5) * Math.PI),
          w = Math.abs(span)
        const t = 0.5 - 0.5 * cos(u * Math.PI)
        const head = Math.exp(-77 * w * w)
        const nose = 1.43 - 0.81 * w - 0.94 * w ** 3 + 0.64 * head
        const chord = (3.34 - 1.24 * Math.sqrt(w) - 0.46 * w) * (1 - w) ** 0.49 + 0.48 * head
        const thick = (0.141 + 0.341 * Math.exp(-38 * w * w)) * (1 - w) ** 0.47 * Math.sin(t * Math.PI) ** 0.61
        const x = nose - chord * t
        const ridge = Math.exp(-1330 * (w - 0.121) ** 2 - 18 * (x - 1.08) ** 2)
        const y =
          side * thick +
          0.043 * sin(t * Math.PI) +
          0.07 * cos(3.5 * t) * w +
          0.104 * head * Math.max(0, x - 1.28) ** 2 +
          (side > 0 ? 0.126 * ridge * sin(Math.PI * t) : 0)
        mesh.point(x, y, span * 4.12, [t, span, side, 1, 0, 0, 0])
      },
      side < 0
    )
  }
  const skin = surface(0x1c3a49, 0.32, 0.18)
  const black = surface(0x030611, 0.13, 0.44),
    cold = glow(0x6cdae9, 1.49)
  for (const s of [-1, 1]) {
    mesh.ball(skin, [1.05, 0.202, s * 0.49], [0.282, 0.182, 0.162], 18)
    mesh.ball(black, [1.134, 0.233, s * 0.59], [0.131, 0.117, 0.091], 18)
    mesh.ring(glow(0x79b5cc, 0.41), [1.162, 0.251, s * 0.667], 0.047, 0.008, undefined, 18, 6)
    mesh.ball(cold, [1.17, 0.27, s * 0.679], 0.015, 9)
  }
  // Dorsal sail, tail base and a long tapering whip.
  mesh.grid(14, 10, (t, s) => {
    const a = s * 2 * Math.PI,
      r = 0.29 * (1 - t) ** 0.84
    mesh.point(-1.13 - 0.46 * t + r * cos(a), 0.15 + 0.41 * t, 0.34 * r * sin(a), skin)
  })
  const tail = []
  for (let i = 0; i <= 60; i++) {
    const t = i / 60
    tail.push([
      v3(-1.16 - t * 3.62, 0.01 - 0.16 * t + 0.047 * sin(6 * t), 0),
      0.131 * (1 - t) ** 7 + 0.027 * (1 - t) + 0.009,
      t > 0.972 ? cold : skin,
    ])
  }
  mesh.stem(tail, 8)
  return mesh.geometry(true)
}

const vertex = /*glsl*/ `
attribute vec3 albedo;
attribute vec4 finish;
uniform float uFlight;
varying vec3 vP,vN,vInfo,vRest;
varying vec2 vKind;
vec3 flex(vec3 p){
 float w=abs(p.z)/4.12;
 float phase=uFlight*2.41-1.79*w+.82*p.x+.15;
 float stroke=sin(phase);
 float lift=1.58*w*w;
 p.y+=lift*(stroke+.12);
 p.x+=lift*.091*cos(phase);
 p.z*=1.-.153*w*w*stroke*stroke;
 float tail=max(0.,-p.x-1.3);
 p.z+=.051*tail*tail*sin(.75*uFlight-1.23*tail);
 p.y+=.141*tail*sin(1.67*uFlight-.86*tail);
 return p;
}
void main(){
 vec3 p=flex(position);
 // Reconstruct the local tangent frame after each stroke, so the moving
 // shoulder, thin tips and tail all pick up light from the same direction.
 vec3 axis=abs(normal.x)<.82?vec3(1.,0.,0.):vec3(0.,1.,0.);
 vec3 u=cross(normal,axis),v=cross(normal,u);
 vec3 n=cross(flex(position+.017*u)-p,flex(position+.017*v)-p);
 vN=mat3(modelMatrix)*n*5200.;
 vP=(modelMatrix*vec4(p,1.)).xyz;
 vInfo=albedo;vRest=position;vKind=finish.xz;
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}
`
const fragment = /*glsl*/ `
uniform float uFlight;
varying vec3 vP,vN,vInfo,vRest;
varying vec2 vKind;
void main(){
 vec3 eye=cameraPosition-vP;
 float d=length(eye);
 float visibility=smoothstep(.01,.74,uFlight)*smoothstep(2.84,5.36,d);
 if(visibility<.999&&visibility<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
 vec3 N=vN*inversesqrt(max(.0000001,dot(vN,vN)));
 if(!gl_FrontFacing)N=-N;
 vec3 V=eye/max(.01,d);
 vec4 patches=texture2D(uNoise,vRest.xz*.276);
 vec4 grain=texture2D(uNoise,vRest.xz*1.416);
 vec3 base=vInfo,light=vec3(.0);
 if(vKind.x>.96){
   float w=abs(vInfo.y),t=vInfo.x,dorsal=step(.0,vInfo.z);
   float speckle=texture2D(uNoise,vRest.xz*3.92).r;
   float tissue=.36+.72*patches.r+.29*grain.g+.21*speckle;
   vec3 slate=mix(vec3(.009,.028,.050),vec3(.024,.134,.153),patches.r);
   vec3 pearl=mix(vec3(.62,.64,.495),slate,smoothstep(.04,.68,w+.26*(patches.r-.5)));
   base=mix(pearl,slate,dorsal)*tissue;
   float ribs=pow(.5+.5*cos(192.*w-9.5*t+4.1*sin(11.*w)+.23*speckle),4.);
   base*=1.-.26*ribs*smoothstep(.16,.67,t);
   float spots=(1.-smoothstep(.05,.42,grain.a))*smoothstep(.72,.95,speckle);
   base*=1.-.74*spots;
   float mouth=abs(vRest.x-1.137+13.8*w*w);
   float nare=length(vec2((vRest.x-1.203)*1.22,w*4.12-.28));
   float mask=(1.-dorsal)*((1.-smoothstep(.006,.045,mouth))*(1.-smoothstep(.086,.105,w))+
     (1.-smoothstep(.022,.064,nare)));
   base*=1.-.95*mask;
   // Five slits each side of the mouth.
   for(int i=0;i<5;i++){
     float slit=abs(vRest.x-.82+float(i)*.153+8.71*square(w-.07)-.032*sin(w*24.));
     float fold=(1.-smoothstep(.006,.036,slit))*smoothstep(.039,.076,w)*(1.-smoothstep(.136,.182,w));
     mask+=.81*fold*(1.-dorsal);
     base*=1.-.86*fold*(1.-dorsal);
   }
   vec2 path=vec2(31.*w,t*9.-1.4*sin(3.2*w))+.45*(patches.rb-.5);
   vec2 cell=floor(path);
   vec3 key=fract(vec3(cell.xyx)*vec3(.413,.537,.779));
   key+=dot(key,key.yxz+19.17);
   vec3 rnd=fract((key.xxy+key.yzz)*key.zyx);
   float dotShape=length(fract(path)-.5+.55*(rnd.rb-.5));
   float freckles=1.-smoothstep(.0,.12+.22*rnd.y,dotShape);
   freckles*=smoothstep(.36,.9,rnd.r)*smoothstep(.092,.36,w);
   float ray=exp(-abs(t-.129-.055*sin(12.*w))*62.);
   float outline=exp(-64.*t)+.38*exp(-61.*(1.-t));
   float beads=pow(.5+.5*cos(w*173.),4.);
   float pulse=.48+.59*pow(.5+.5*sin(5.6*uFlight-9.4*w),3.);
   light+=vec3(.041,.79,1.21)*(outline*.91+ray*(.11+1.87*beads)+2.63*freckles)*pulse;
   light+=vec3(.94,.57,.36)*freckles*smoothstep(.61,.91,rnd.g)*1.52;
   light+=vec3(.139,.165,.124)*(.28+.51*patches.r)*(1.-dorsal)*(1.-w)*(1.-mask);
   light+=vec3(.067,.77,1.12)*pow(1.-clamp(dot(N,V),.0,1.),3.1)*.44;
 }else{
   light+=base*vKind.y;
   float blink=pow(.5+.5*sin(21.*vRest.x),7.);
   light+=vec3(.009,.31,.53)*blink*smoothstep(1.61,2.21,-vRest.x);
 }
 float lit=spot(vP-uLampL,uLightDir,N)+spot(vP-uLampR,uLightDir,N);
 vec3 irradiance=vec3(.079,.162,.214)+vec3(.21,.68,.91)*max(0.,dot(N,overhead));
 irradiance+=vec3(.61,.67,.81)*lit*uLamp;
 light+=vec3(.13,.49,.87)*pow(max(0.,dot(reflect(-V,N),overhead)),12.)*(.23+.56*grain.a);
 gl_FragColor=vec4(waterFog(base*irradiance+light+sweep(vP),-V,d),1.);
}
`

export function makeSkate(ctx, terrain) {
  const flight = { value: 0 }
  const mat = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: ctx.water + fragment,
    uniforms: { ...ctx.uniforms, uFlight: flight },
    side: T.DoubleSide,
  })
  const skate = new T.Mesh(shape(), mat)
  skate.geometry.boundingSphere = new T.Sphere(v3(), 6.4)
  skate.visible = false
  ctx.scene.add(skate)
  return (age) => {
    skate.visible = age >= 0
    if (!skate.visible) return
    flight.value = age
    // The ray travels on an oval over the basin, climbing for high terrain
    // and the diver. Its path remains in the world if the pilot looks away.
    const a = (age - 2.23) * 0.337,
      c = cos(a),
      s = sin(a)
    const x = -2.88 + 12.14 * s,
      z = 13.2 - 4.93 * s - 4.41 * c
    const heading = Math.atan2(4.93 * c - 4.41 * s, 12.14 * c)
    const sub = ctx.uniforms.uSub.value
    const close = step(9, 2.4, Math.hypot(sub.x - x, sub.z - z))
    let y = 7.01 + 0.32 * sin(1.4 * age) + 0.061 * cos(age * 2.41)
    y += Math.max(0, sub.y + 3.65 - y) * close
    y = Math.max(y, terrain.at(x, z) + 3.5)
    skate.position.set(x, y, z)
    skate.rotation.set(0.37 * c + 0.077 * sin(1.48 * age), heading, 0.086 * cos(1.4 * age), 'YXZ')
  }
}

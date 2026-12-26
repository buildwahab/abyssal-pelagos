import * as T from 'three'
import { random, cos, sin, step, tau, v3 } from './math.js'

// Suspended material accelerated through the ducts. Record its position in
// world space as it exits the vehicle. Drag then dissipates its momentum,
// leaving two tapered, curved wakes instead of a trail glued to the camera.
export function makeWake(ctx, sub) {
  const capacity = 416,
    g = new T.BufferGeometry(),
    origin = v3(),
    impulse = v3()
  const field = (name, count) => {
    const a = new T.BufferAttribute(new Float32Array(capacity * count), count)
    a.setUsage(T.DynamicDrawUsage)
    g.setAttribute(name, a)
    return a
  }
  const xyz = field('position', 3),
    velocity = field('velocity', 3),
    birth = field('birth', 4)
  const mat = new T.ShaderMaterial({
    uniforms: { ...ctx.uniforms, uDrift: { value: v3() } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: /*glsl*/ `
attribute vec3 velocity;
attribute vec4 birth;
uniform float uTime;
uniform vec2 uViewport;
uniform vec3 uDrift;
varying vec3 vColor;
varying vec3 vTrail;
void main(){
 float age=uTime-birth.x;
 if(age<0.||age>=birth.y){
  gl_Position=vec4(2.,2.,2.,1.);
  gl_PointSize=1.;vColor=vec3(0.);vTrail=vec3(1.,0.,1.);return;
 }
 float a=age/birth.y;
 float spread=.54*(1.-exp(-1.86*age));
 vec3 w=position+velocity*spread;
 w+=vec3(.136*age,.087*age,0.);
 vec4 p=projectionMatrix*viewMatrix*vec4(w,1.);
 float mote=1.-step(.05,birth.z);
 float size=birth.z*uViewport.y/max(.32,p.w);
 float gain=(1.-smoothstep(.1,1.,a))*smoothstep(0.,.09,a);
 gl_Position=p;
 vec3 relative=(viewMatrix*vec4(velocity*exp(-1.86*age)-uDrift,0.)).xyz;
 vec2 motion=relative.xy+relative.z*p.xy/max(1.,p.w)*.83;
 float aspect=1.+mote*min(1.6,length(motion)*.31);
 vTrail=vec3(normalize(motion*vec2(1.,-1.)+.00001),aspect);
 gl_PointSize=clamp(size*aspect*(1.+a*(2.1-1.76*mote)),1.7,114.);
 vColor=mix(vec3(.13,.58,.85),vec3(.51,.84,.93),mote)*gain*birth.w;
 vColor*=smoothstep(1.3,4.1,p.w)*min(1.,.91*size);
}
`,
    fragmentShader: /*glsl*/ `
varying vec3 vColor;
varying vec3 vTrail;
void main(){
 vec2 q=gl_PointCoord-.5;
 q=vec2(dot(q,vTrail.xy),dot(q,vTrail.yx*vec2(1.,-1.))*vTrail.z);
 float w=max(0.,1.-4.*dot(q,q));
 gl_FragColor=vec4(vColor,w*w);
}
`,
  })
  const mist = new T.Points(g, mat)
  mist.frustumCulled = false
  mist.renderOrder = 17
  ctx.scene.add(mist)
  let rng = random(804),
    index = 0,
    last = 0,
    emit = 0
  function particle(time, s, power) {
    const a = s * 11.7 * time + rng(-2.3, 2.3)
    const r = rng(0.117, 0.33),
      c = cos(a),
      h = sin(a)
    origin
      .set(1.14 * s + r * c, -0.03 + r * h, 1.611 + rng(0.025, 0.09))
      .applyQuaternion(sub.quaternion)
      .add(sub.position)
    const radial = rng(0.03, 0.53),
      flow = s * rng(0.23, 0.75)
    impulse.set(radial * c + flow * h, radial * h - flow * c, rng(1.16, 3.21)).multiplyScalar(0.39 + power)
    impulse.applyQuaternion(sub.quaternion)
    const soft = rng() < 0.21,
      life = soft ? rng(0.61, 1.08) : rng(0.56, 1.49)
    const radius = soft ? rng(0.128, 0.379) : rng(0.013, 0.031)
    const gain = (soft ? rng(0.032, 0.072) : rng(0.201, 0.824)) * (0.23 + 0.77 * power)
    xyz.setXYZ(index, origin.x, origin.y, origin.z)
    velocity.setXYZ(index, impulse.x, impulse.y, impulse.z)
    birth.setXYZW(index, time, life, radius, gain)
    index = (index + 1) % capacity
  }
  return (time, dt, vel) => {
    if (time < last) {
      index = 0
      emit = 0
      birth.array.fill(0)
      birth.needsUpdate = true
      rng = random(804)
    }
    last = time
    mat.uniforms.uDrift.value.copy(vel)
    const thrust = impulse.set(0, 0, -1).applyQuaternion(sub.quaternion).dot(vel)
    const power = step(0.37, 6.6, thrust)
    emit += dt * (3.3 + 116 * power)
    if (emit < 1) return
    while (emit >= 1) {
      emit--
      particle(time, -1, power)
      particle(time, 1, power)
    }
    xyz.needsUpdate = velocity.needsUpdate = birth.needsUpdate = true
  }
}

export function makeSnow(ctx) {
  const rng = random(306)
  const g = new T.BufferGeometry()
  const pos = [],
    info = []
  for (let i = 0; i < 5200; i++) {
    pos.push(rng(-20, 20), rng(-12, 18), rng(-22, 22))
    info.push(rng(0.1, 1), rng(0, 20), rng(0.002, 0.04))
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('info', new T.Float32BufferAttribute(info, 3))
  const material = new T.ShaderMaterial({
    uniforms: { ...ctx.uniforms, uPixel: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: /*glsl*/ `
attribute vec3 info;
uniform float uTime,uPixel,uLamp;
uniform vec3 uLampL,uLampR,uLightDir;
varying vec3 vColor;
varying float vBlur;
float lamp(vec3 d){return smoothstep(.93,.991,dot(normalize(d),uLightDir))*exp(-.09*length(d));}
void main(){
 vec3 tile=vec3(40.,30.,44.);
 vec3 w=position+vec3(.11*uTime+.24*cos(uTime*.58+info.y),-uTime*(.043+.062*info.x),.31*sin(info.y+.3*uTime));
 w=mod(w-cameraPosition+tile*.5,tile)-tile*.5+cameraPosition;
 float dist=length(w-cameraPosition);float haze=1.-smoothstep(11.,19.,dist);
 float lit=lamp(w-uLampL)+lamp(w-uLampR);
 vec4 p=projectionMatrix*viewMatrix*vec4(w,1.);
 gl_Position=p;
 float size=info.z*uPixel/max(.14,p.w);
 vBlur=1.-smoothstep(1.,4.6,dist);
 gl_PointSize=clamp(size+vBlur*8.,1.6,26.);
 float flash=cos(info.y+uTime*.8);
 vColor=(vec3(.25,.55,.64)+vec3(.84,1.,1.)*lit*uLamp)*haze*info.x*(.45+.55*flash*flash)*smoothstep(.22,1.1,dist);
 vColor*=min(1.,size*.74)*(1.-vBlur*.73);
}
`,
    fragmentShader: /*glsl*/ `
varying vec3 vColor;
varying float vBlur;
void main(){
 float r=length(gl_PointCoord-.5);
 gl_FragColor=vec4(vColor,(1.-smoothstep(.04+vBlur*.18,.5,r)));
}
`,
  })
  const obj = new T.Points(g, material)
  obj.frustumCulled = false
  obj.renderOrder = 19
  ctx.scene.add(obj)
  return () => {
    material.uniforms.uPixel.value = ctx.renderer.domElement.height
  }
}

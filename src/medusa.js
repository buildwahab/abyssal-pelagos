import * as T from 'three'
import { v3, random, lerp, clamp, step, sin, cos, pow, tau } from './math.js'

// Three independent masks on one equirectangular sheet. Red carries branching
// radial canals, green the photophores and blue the much softer tissue folds.
function canalMask() {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 512
  const q = c.getContext('2d', { willReadFrequently: true }),
    rng = random(90007)
  q.fillStyle = 'black'
  q.fillRect(0, 0, c.width, c.height)
  q.lineCap = 'round'
  q.lineJoin = 'round'
  q.globalCompositeOperation = 'lighter'
  function stroke(path, w, color) {
    q.strokeStyle = color
    q.lineWidth = w
    q.beginPath()
    for (const [x, y] of path) q.lineTo(x, y)
    q.stroke()
  }
  function bead(x, y, r, col) {
    q.fillStyle = col
    q.beginPath()
    q.ellipse(x, y, r * 0.79, r, 0, 0, tau)
    q.fill()
  }
  function capillary(x, y, dx, dy, r, n) {
    const p = [[x, y]],
      lim = Math.ceil(Math.abs(dy) / 4) + 1
    let sway = 0
    for (let i = 1; i <= lim; i++) {
      const t = i / lim
      sway = 0.79 * sway + rng(-1.63, 1.63)
      p.push([x + dx * t + sway + sin(t * 3.1415) * dx * 0.22, y + t * dy])
    }
    stroke(p, r * 3, '#0c0016')
    stroke(p, r, '#790025')
    if (n === 0) return
    for (const side of [-1, 1]) {
      const a = p[Math.round(lim * rng(0.4, 0.9))]
      capillary(...a, dx * 0.45 + side * rng(4, 19), dy * 0.61, r * 0.71, n - 1)
    }
  }
  for (let i = -1; i <= 16; i++) {
    const x = i * 128,
      curve = [],
      inner = [],
      outer = []
    const warp = rng(-1, 1)
    for (let j = 0; j < 78; j++) {
      const t = j / 77
      const dx = 6.4 * sin(5.3 * t + i) * sin(t * 3.14) + warp * 3.2 * sin(13 * t)
      const y = 512 * (1 - t)
      curve.push([x + dx, y])
      inner.push([x + dx + 9 + 2 * sin(8 * t), y])
      outer.push([x + dx - 8, y])
      if (j > 11 && j % 3 === 0) {
        bead(x + dx + 9, y, rng(0.7, 2.45), '#35df28')
        bead(x + dx - 9, y, rng(0.62, 2.13), '#23ae57')
      }
    }
    stroke(curve, 58, '#03001c')
    stroke(curve, 24, '#0f003d')
    stroke(curve, 7.5, '#35001d')
    stroke(curve, 2.6, '#a40029')
    stroke(outer, 1.4, '#58002b')
    stroke(inner, 1.4, '#780032')
    for (let side of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        const p = curve[Math.round(rng(12, 69))]
        capillary(...p, side * rng(14, 31), rng(-37, -13), rng(0.87, 1.42), 2)
      }
    }
    for (let j = 0; j < 8; j++) {
      const sx = x + j * 16
      stroke(
        [
          [sx, 0],
          [sx + 2, 17],
          [sx + sin(j) * 3, 34],
          [sx, 62],
        ],
        1.71,
        '#5b2936'
      )
      bead(sx, 12 + rng(-3, 3), rng(1.2, 3.13), '#56fc59')
      for (let m = 0; m < 47; m++) {
        bead(x + rng(0, 128), rng(20, 465), rng(0.34, 1.38), m % 4 === 0 ? '#43c03b' : '#255419')
      }
    }
    for (let j = 0; j < 29; j++) {
      const sx = x + rng(0, 128)
      bead(sx, 48 + 11 * sin((sx - x) * 0.049) + rng(-9, 8), rng(0.76, 2.91), '#23e02a')
    }
  }
  const t = new T.CanvasTexture(c)
  t.wrapS = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
function bell(u, t) {
  const a = u * tau,
    phi = t * 2.043,
    p = sin(phi),
    edge = t ** 5
  const flute = 0.016 * cos(16 * a - 0.39 * sin(phi * 2)) + 0.03 * cos(8 * a + 0.41 * phi)
  const r = 3.84 * p * (1 + flute * p + edge * (0.031 * cos(a * 32) - 0.036))
  return v3(
    r * cos(a),
    2.81 * cos(phi) +
      edge * (0.22 * sin(a * 8) + 0.11 * cos(32 * a) + 0.057 * cos(48 * a)) +
      0.043 * cos(a * 16) * p * p,
    r * sin(a)
  )
}
function surface(w, h, count, fn) {
  const pos = [],
    uv = [],
    indices = []
  for (let k = 0; k < count; k++) {
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= w; i++) {
        const u = i / w,
          v = j / h,
          p = fn(u, v, k)
        const a = pos.length / 3
        pos.push(p.x, p.y, p.z)
        uv.push(u, v, k / count)
        if (i < w && j < h) indices.push(a, a + 1, a + w + 1, a + 1, a + w + 2, a + w + 1)
      }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('tissue', new T.Float32BufferAttribute(uv, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const movement = /*glsl*/ `
uniform float uTime;
float medusaTime(){return uTime+dot(modelMatrix[3].xz,vec2(.11,.059));}
vec3 pulseBell(vec3 p){
 float t=medusaTime();
 float rim=1.-smoothstep(-1.8,2.79,p.y);
 float phase=t*1.94+.56*p.y;
 float muscle=pow(.5+.5*cos(phase),2.4);
 p.xz*=1.+rim*(.044-.151*muscle);
 p.y+=.211*rim*muscle+.066*sin(t*.912+p.x);
 float trail=smoothstep(-.8,6.7,-p.y);
 p.x+=trail*(.51*sin(.77*t+.81*p.y)+.36*cos(.6*t+.56*p.y)-1.71);
 p.z+=trail*(.33*sin(.97*p.y+t*.76)+.38*cos(.73*t+.55*p.y));
 return p;
}
`
const vertex =
  movement +
  /*glsl*/ `
attribute vec3 tissue;
varying vec3 vP,vN,vTissue;
varying float vClock;
#ifdef BELL
 varying vec2 vRole;
#endif
void main(){
 vClock=medusaTime();vTissue=tissue;
 #ifdef BELL
 vRole.x=step(.48,length(modelMatrix[0].xyz));
 vRole.y=1.-step(6.4,distance(modelMatrix[3].xz,vec2(9.,-27.4)));
 #endif
 vec3 p=pulseBell(position);
 vec4 w=modelMatrix*vec4(p,1.);
 vP=w.xyz;
 vN=mat3(modelMatrix)*normal;
 gl_Position=projectionMatrix*viewMatrix*w;
}
`
const translucency = /*glsl*/ `
float clearView(float d){
 // A nearby translucent animal must never fill the chase camera.
 float sub=distance(cameraPosition,uSub);
 return smoothstep(4.6,9.2,d)*mix(.025,1.,smoothstep(sub-.1,sub+3.2,d));
}
`
const anatomy =
  translucency +
  /*glsl*/ `
uniform sampler2D uPattern;
varying vec3 vP,vN,vTissue;
varying float vClock;
#ifdef BELL
 varying vec2 vRole;
#endif
void main(){
 vec3 V=vP-cameraPosition;
 float d=length(V);
 V/=d;
 vec3 N=normalize(vN);
 float fres=1.-min(abs(dot(N,V)),1.);
 vec2 uv=vTissue.xy;
 float a=uv.x*6.2831853,t=uv.y;
 vec4 grain=texture2D(uNoise,uv*vec2(2.,.76)+vec2(.0,.008)*vClock);
 vec3 mask=texture2D(uPattern,uv).rgb;
 float movement=.5+.5*cos(vClock*2.3-8.*t+.38*sin(a*8.));
 float pulse=movement*movement*movement;
 float alpha;
 vec3 c;
 #if defined(BELL)
  float soft=pow(fres,1.8);
  float edge=smoothstep(.79,.995,t);
  float accent=exp(-abs(t-.968)*86.);
  float fringe=exp(-abs(t-.992)*204.);
  float ridge=mask.r*smoothstep(.05,.31,t);
  vec3 jelly=mix(vec3(.009,.046,.182),vec3(.06,.66,.93),.05+grain.r*.79);
  vec3 stria=mix(vec3(.071,.49,1.01),vec3(.35,1.34,1.37),pulse);
  float glint=pow(max(0.,dot(reflect(V,N),normalize(vec3(.17,.78,-.77)))),8.);
  float dark=pow(.5+.5*cos(16.*a+.72*sin(8.*t)),1.83);
  c=jelly*(.39+1.13*soft+.23*dark+.59*mask.b);
  c+=stria*(ridge*(.54+.63*pulse)+grain.a*.13);
  c+=vec3(.44,1.17,1.59)*(glint*.69+soft*.59+pow(fres,6.)*.72);
  float signal=pow(.5+.5*cos(2.*a-2.45*vClock),7.);
  c+=vec3(1.8,.78,.34)*mask.g*(.7+1.4*pulse+2.64*signal);
  c+=vec3(.28,1.24,1.47)*signal*(accent+.161*ridge);
  c+=vec3(.83,.042,.36)*(edge+edge*dark);
  c+=vec3(1.52,.82,1.22)*(fringe*1.21+accent*.72);
  c+=vec3(.035,.53,.63)*pow(1.-t,3.);
  // The scanned bell contracts with one travelling front of light. The
  // juveniles answer a fraction later, each with its own propagation delay.
  float delay=(1.-vRole.x)*(.61+.45*fract(abs(vClock-uTime)*.93));
  float phase=max(uAges.x-delay,vRole.y>.5?uAges.z-delay*.71:-2.);
  if(phase>=0.&&phase<1.64){
    float distanceToRing=abs(1.11*phase-t);
    float radial=exp(-32.*distanceToRing)+.27*exp(-7.*distanceToRing);
    float discharge=exp(-square((phase-.94)*5.21));
    float ring=radial*(.52+.41*dark)+discharge*(.61*edge+.37*ridge);
    c+=mix(vec3(2.31,.48,.64),vec3(.95,1.91,1.34),vRole.y)*ring;
    c+=vec3(1.15,.51,.34)*mask.g*1.72*discharge;
  }
  alpha=clamp(.19+.17*grain.r+.11*mask.b+.66*soft+.23*ridge+.33*mask.g+.21*edge,.0,.96);
  if(!gl_FrontFacing)alpha*=.61;
 #elif defined(CORE)
  float lobes=pow(.5+.5*cos(8.*a+t*2.6),1.56);
  float cap=pow(sin(t*3.14159),.47);
  vec3 cool=vec3(.21,.011,.12), warm=vec3(4.67,.103,.071);
  c=mix(cool,warm,clamp(.12+.64*lobes+.34*grain.r,.0,1.));
  c*=.26+1.21*grain.r+.58*pulse;
  float lace=pow(.5+.5*cos(a*24.-t*11.+4.*grain.r),6.);
  c+=vec3(3.28,.76,.086)*(lace*.42+grain.a)*(.56+lobes);
  c*=.48+.63*pow(.5+.5*sin(8.*a+t*3.51),.81);
  c+=vec3(1.48,.81,.49)*(mask.r+1.3*mask.g)*cap;
  c+=vec3(1.53,.16,.047)*pow(fres,3.);
  c+=vec3(2.48,.25,.044)*(1.-t)*.29;
  alpha=(.38+.25*grain.r+.54*mask.r+.15*lobes)*cap;
 #else
  float frill=pow(abs(.5-uv.x)*2.,6.);
  float ribs=pow(.5+.5*cos(uv.y*213.+7.*sin(uv.x*17.+vTissue.z)),6.);
  float pattern=texture2D(uNoise,vec2(uv.x*.28,uv.y*1.26)+vTissue.zz).r;
  float veining=pow(.5+.5*sin(43.*uv.x+4.*cos(uv.y*33.+2.*uv.x)),7.);
  vec3 top=mix(vec3(.79,.016,.28),vec3(4.06,.052,.061),vTissue.z);
  vec3 tip=vec3(.23,.058,.55);
  c=mix(top,tip,smoothstep(.03,.83,t));
  c*=.36+.39*ribs+.77*pattern+.31*pulse;
  c+=vec3(.68,.082,.41)*(.23*veining+.51*frill+.41*grain.a);
  c+=vec3(1.71,.51,.97)*(frill+.18*ribs)*(.48+pow(fres,3.));
  alpha=(.38+.28*pattern+.19*frill+.21*fres)*(1.-smoothstep(.78,1.,t));
 #endif
 c+=sweep(vP)*.71;
 gl_FragColor=vec4(waterFog(c,V,d),alpha*clearView(d));
}
`

// Textured ribbons face the camera so a fine tendril can occupy a fraction of a
// pixel without flickering between invisible and a solid bright line.
function filaments(count, segments, small) {
  const rng = random(5006 + count),
    pos = [],
    info = [],
    params = [],
    indices = []
  for (let i = 0; i < count; i++) {
    const angle = (i + rng(-0.23, 0.23)) / count,
      a = angle * tau,
      anchor = bell(angle, 0.983)
    const size = rng(2.68, 7.75),
      phase = rng(0, tau),
      atten = rng(0.23, 0.73)
    const gain = rng(0.81, 1.39)
    const thickness = rng(0.011, 0.036) * (small ? 2.3 : 1)
    const type = rng()
    for (let n = 0; n <= segments; n++) {
      const f = n / segments
      const radius = Math.hypot(anchor.x, anchor.z) * (1 - f * atten) + 0.26 * sin(8.3 * f + phase) * f
      const theta = a - 0.23 * f + 0.041 * sin(phase + 14 * f) * f
      const x = radius * cos(theta) + f * 0.23 * cos(18 * f + phase)
      const z = radius * sin(theta) + f * 0.23 * sin(16 * f + phase)
      const y = anchor.y - size * f
      const j = pos.length / 3
      for (let side of [-1, 1]) {
        pos.push(x, y, z)
        info.push(side, f, phase, type)
        params.push(thickness, gain)
      }
      if (n < segments) indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('lineData', new T.Float32BufferAttribute(info, 4))
  g.setAttribute('widthGain', new T.Float32BufferAttribute(params, 2))
  g.setIndex(indices)
  return g
}
const filVS =
  movement +
  /*glsl*/ `
attribute vec4 lineData;
attribute vec2 widthGain;
uniform vec2 uViewport;
varying vec3 vP;
varying vec4 vLine;
varying vec2 vTone;
void main(){
 float f=lineData.y;
 float phase=medusaTime()*.98+lineData.z-.92*position.y;
 vec3 p=pulseBell(position);
 p.x+=f*.23*cos(phase);
 p.z+=f*.191*sin(phase);
 vec4 w=modelMatrix*vec4(p,1.);
 vec4 pp=projectionMatrix*viewMatrix*w;
 float width=widthGain.x*(1.-.73*f)*length(modelMatrix[0].xyz);
 float bead=pow(.5+.5*cos(f*69.+lineData.z),14.)*step(.82,lineData.w);
 width*=1.+2.*bead;
 float halfWidth=width*projectionMatrix[1].y*uViewport.y*.5/max(.02,pp.w);
 float displayWidth=max(1.12,halfWidth*1.56);
 pp.x+=2.*displayWidth*lineData.x*pp.w/uViewport.x;
 vP=w.xyz;
 vTone=vec2(min(1.,halfWidth/1.01)*widthGain.y,bead);
 vLine=lineData;
 gl_Position=pp;
}
`
const filFS =
  translucency +
  /*glsl*/ `
varying vec3 vP;
varying vec4 vLine;
varying vec2 vTone;
void main(){
 vec3 V=vP-cameraPosition;
 float d=length(V);
 float t=vLine.y;
 float run=pow(.5+.5*cos(17.*t-uTime*3.19+vLine.z),5.);
 float fade=(1.-smoothstep(.81,1.,t));
 float alpha=(1.-smoothstep(.0,1.,abs(vLine.x)))*vTone.x*fade;
 vec3 cold=mix(vec3(.157,.25,.72),vec3(.08,1.24,1.34),vLine.w);
 vec3 color=mix(cold,vec3(2.53,.063,.34),smoothstep(.49,.85,vLine.w)*(.99-.52*t));
 color*=.63+1.77*run+.23*(1.-t);
 color+=vec3(.43,1.26,1.43)*vTone.y;
 color+=sweep(vP)*.43;
 gl_FragColor=vec4(waterFog(color,V/d,d),min(.93,alpha)*clearView(d));
}
`
function ruffles(seed) {
  const rng = random(seed)
  const lengths = Array.from({ length: 8 }, () => rng(4.37, 7.95))
  return (s, t, k) => {
    const theta = (k * tau) / 8 + 0.29 * sin(k + 5 * t) + 0.64 * t
    const body = sin(t * Math.PI)
    const r = 0.46 + 1.01 * body + 0.31 * cos(13 * t + k) + 0.24 * t
    const edge = Math.abs(2 * s - 1) ** 2
    const curl = 63 * t + 9 * s + 5 * sin(12 * t + k) + k
    const slope = theta + 13 * t + 1.6 * cos(t * 7.3 + k)
    const width = (s - 0.5) * (0.94 + 0.33 * body + 0.19 * cos(16 * t + k)) * (1 - 0.88 * step(0.39, 1, t))
    const fold = (0.12 + 0.15 * edge) * sin(curl) * sin(s * 4.1 + 7 * t) * (1 - 0.69 * t)
    const e = 0.063 * edge * sin(141 * t + 4.8 * s + 2 * k)
    const x = r * cos(theta) + width * cos(slope) + (fold + e) * sin(slope)
    const z = r * sin(theta) + width * sin(slope) - (fold + e) * cos(slope)
    const y = 0.46 - lengths[k] * t + 0.18 * edge * cos(curl) + 0.084 * sin(8 * s + 12 * t)
    return v3(x, y, z)
  }
}
function core(u, t) {
  const a = u * tau
  const lobe = cos(a * 8 + t * 2.48 + 0.24 * sin(a * 3.0))
  const r = (1.23 + 0.56 * lobe + 0.124 * sin(32 * a + 11 * t)) * pow(sin(t * Math.PI), 0.69)
  return v3(
    r * cos(a),
    1.94 - 2.41 * t + 0.52 * lobe * sin(Math.PI * t) + 0.076 * cos(16 * a) * sin(Math.PI * t),
    r * sin(a)
  )
}
// Shared by the animated bell, movement constraints, and headless pilot tests.
export function crownPosition(out, time, releaseAt = Infinity) {
  const released = Math.max(0, time - releaseAt)
  return out.set(
    2 + 0.43 * cos(0.36 * time) + 4.97 * step(0, 3.74, released),
    7 + 0.39 * sin(0.66 * time) + 0.11 * sin(1.7 * time) + 5.16 * step(0, 3.23, released),
    -0.3 + 0.32 * sin(0.32 * time)
  )
}
export function makeJellies(ctx) {
  const uniforms = { ...ctx.uniforms, uPattern: { value: canalMask() } }
  function filter(defines = {}, line = false) {
    const m = new T.ShaderMaterial({
      defines,
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: line ? filVS : vertex,
      fragmentShader: ctx.water + (line ? filFS : anatomy),
    })
    m.forceSinglePass = !defines.BELL
    return m
  }
  const materials = [filter({ BELL: 1 }), filter({ CORE: 1 }), filter(), filter({}, true)]
  function specimen(small) {
    const g = new T.Group()
    function add(geometry, index, order) {
      const mesh = new T.Mesh(geometry, materials[index])
      mesh.renderOrder = (small ? 1 : 6) + order
      g.add(mesh)
    }
    add(surface(small ? 52 : 224, small ? 16 : 52, 1, bell), 0, 3)
    add(surface(small ? 32 : 112, small ? 9 : 22, 1, core), 1, 1)
    add(surface(small ? 4 : 15, small ? 22 : 99, small ? 5 : 8, ruffles(862)), 2, 0)
    add(filaments(small ? 27 : 126, small ? 13 : 51, small), 3, 2)
    return g
  }
  const main = specimen(false),
    juvenile = specimen(true)
  const positions = [
    [2, 7, -0.3, 1, -0.12],
    [10, 5.4, -5, 0.27, -0.24],
    [7.3, 3.4, -6, 0.162, 0.21],
    [8.5, 12.4, -8, 0.227, -0.17],
    [-10.6, 7.5, -27, 0.34, 0.22],
    [-6.8, 10, -30, 0.19, 0.27],
    [12, 6.24, -25.22, 0.161, 0.26],
    [11.02, 5.67, -25.92, 0.081, -0.34],
    [11.91, 7.17, -28.13, 0.096, -0.22],
    [7.42, 5.86, -28.9, 0.101, 0.17],
  ]
  const group = positions.map(([x, y, z, s, r], i) => {
    const obj = i ? juvenile.clone() : main
    obj.scale.setScalar(s)
    obj.rotation.z = r
    obj.rotation.y = i * 1.65 + 0.13
    ctx.scene.add(obj)
    return { obj, x, y, z, s, r }
  })
  return (time, releaseAt = Infinity) => {
    for (let i = 0; i < group.length; i++) {
      const { obj, x, y, z, s, r } = group[i]
      const phase = 0.66 * time + i
      if (i === 0) crownPosition(obj.position, time, releaseAt)
      else
        obj.position.set(
          x + 0.43 * cos(0.36 * time + i),
          y + 0.39 * sin(phase) + 0.11 * sin(1.7 * time + i),
          z + 0.32 * sin(0.32 * time + i)
        )
      obj.rotation.z = r + 0.072 * sin(phase * 0.61)
      obj.rotation.x = 0.091 * sin(0.56 * time + i)
      obj.rotation.y = 0.13 + i * 1.65 + 0.21 * sin(0.31 * time + i)
    }
    ctx.uniforms.uJelly.value.copy(main.position)
  }
}

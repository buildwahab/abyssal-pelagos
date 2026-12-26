import * as T from 'three'
import { Batch, surface, glow, tint } from './geometry.js'
import { v3, noise, fbm, random, lerp, step, sin, cos, tau, clamp } from './math.js'
import { springAt } from './habitat.js'
import { bottom } from './trench.js'

const iron = surface(0x1c2223, 0.55, 0.31),
  manganese = surface(0x634534, 0.79, 0.28)
const sulfur = surface(0xcca045, 0.6, 0.29),
  warm = glow(0xffb64c, 1.96),
  mineral = surface(0x234037, 0.49, 0.39)
const tube = surface(0xb3bfa4, 0.74, 0.09),
  baseTube = surface(0x483e2e, 0.86, 0.14)
const crown = glow(0xff5524, 0.67),
  ochre = surface(0xe5842f, 0.63, 0.22, 0.21)
const film = glow(0x52f8ac, 1.19),
  weed = surface(0x14553b, 0.83, 0.05, 0.21)

export function makeSpring(ctx) {
  const rng = random(431)
  const chimneys = new Batch(true),
    spires = new Batch(true),
    emitters = []
  function colony(anchor, normal, size, count) {
    const green = rng() < 0.47
    const shade = green ? weed : baseTube,
      body = green ? mineral : tube
    for (let i = 0; i < count; i++) {
      const a = rng(0, tau),
        r = size * rng(0.03, 0.26),
        h = size * rng(0.31, 0.89)
      const p = anchor.clone().add(v3(r * cos(a), -size * 0.21, r * sin(a)))
      const w = size * rng(0.017, 0.049)
      const dx = cos(a) * 0.43 + normal.x * 0.53,
        dz = sin(a) * 0.43 + normal.z * 0.53
      const q = p.clone().add(v3(dx * h * 0.41, h * 0.28, dz * h * 0.41))
      const f = p.clone().add(v3(dx * h * 0.67, h, dz * h * 0.67))
      const tip = f.clone().add(v3(-0.078 * h * dx, 0.153 * h, 0.099 * h * dz))
      const cap = green ? film : i % 3 ? crown : ochre
      spires.stem(
        [
          [p, w * 1.58, shade],
          [q, w * 1.07, body],
          [f, w * 0.74, body],
          [f.clone().lerp(tip, 0.38), w * 0.93, cap],
          [tip, w * 0.41, cap],
        ],
        5
      )
    }
  }
  // A deposit builds up in thin, sloping terraces. Deep channels survive up the
  // entire column. Shorter secondary stacks grow from the edges of older ledges.
  function flue(x, y, z, h, r, dx, dz, level) {
    const seed = rng(50, 130),
      facets = Math.floor(rng(6, 11)),
      aspect = rng(0.73, 1.12)
    const width = [44, 30, 16, 10][level],
      height = [48, 34, 17, 10][level]
    const growth = rng(-0.25, 0.25),
      drift = rng(0, tau)
    function center(t) {
      const shift = r * (0.159 * sin(5 * t + drift) + 0.097 * sin(7.1 * t))
      return v3(x + dx * t + shift, y + h * t, z + dz * t + growth * r * sin(6.28 * t))
    }
    function point(a, t, k = 1) {
      const p = center(t),
        ax = cos(a),
        az = sin(a)
      const flute = noise(seed + ax * 2.4 + t * 0.91, az * 2.26 + t * 0.51)
      const channel = 0.52 * flute + 0.38 * cos(a * facets + t * 1.8) + 0.29 * sin(a * facets * 2 - t * 0.67)
      const strata = noise(seed + 2.43 * ax + az, t * 14 + ax * 0.65)
      const lip = step(0.85, 0.99, t)
      const band = fbm(seed + ax * 4.62 + az, az * 5.19 + t * 8.2, 3)
      const top = 0.57 + 0.052 * cos(a * 5 + 1.4) + 0.054 * noise(seed + ax * 4, az * 4)
      const outer = top + Math.pow(1 - t, 1.27) * 0.93 + 0.052 * step(0.82, 1, t)
      const terrace = 0.156 * Math.pow(0.5 + 0.5 * cos(84 * t + ax * 1.46 + 2.3 * strata), 2.1)
      const rad =
        k * r * outer * clamp(0.93 + 0.236 * channel + 0.34 * band + 0.131 * strata + terrace, 0.51, 1.58)
      p.x += rad * ax
      p.z += rad * az * aspect
      p.y += r * (0.109 * band + 0.098 * strata + 0.16 * lip * channel + 0.16 * sin(a + 0.38))
      return p
    }
    chimneys.grid(
      width,
      height,
      (u, t) => {
        const a = u * tau,
          p = point(a, t)
        const b = noise(seed + 3.2 * cos(a) + sin(a), t * 11)
        const s = noise(8 * sin(a) - t * 2, seed + cos(a) * 5 + t * 14)
        const ridge = step(0.41, 0.87, s + b * 0.36)
        const mineralColor = tint(iron, manganese, clamp(0.23 + b * 0.318 + t * 0.19))
        const col = tint(mineralColor, sulfur, (0.61 * ridge + 0.61 * step(0.916, 1, t)) * (0.62 + 0.31 * b))
        col[6] = clamp(0.58 + 0.28 * s + 0.3 * b + 0.08 * t, 0.19, 0.98)
        chimneys.point(p.x, p.y, p.z, col)
      },
      true
    )
    chimneys.grid(
      width,
      6,
      (u, t) => {
        const rim = point(u * tau, 1, 1 - 0.78 * step(0, 0.91, t))
        rim.y += r * (0.046 * sin(Math.PI * t) - 0.45 * step(0.43, 1, t))
        const col = tint(tint(manganese, sulfur, 0.73), warm, step(0.04, 0.67, t))
        chimneys.point(rim.x, rim.y, rim.z, col)
      },
      true
    )
    if (level < 2) emitters.push({ center: center(1), r, level })
    if (level < 2) {
      for (let i = 0; i < (level === 0 ? 14 : 6); i++) {
        const a = rng(0, tau),
          t = rng(0.31, 0.83)
        const anchor = point(a, t, 0.91),
          diameter = r * rng(0.149, 0.36)
        flue(
          anchor.x,
          anchor.y - 0.31 * r,
          anchor.z,
          h * rng(0.11, 0.37),
          diameter,
          rng(0.22, 0.59) * r * cos(a),
          r * 0.47 * sin(a),
          i > 4 ? 3 : 2
        )
      }
      for (let i = 0; i < (level === 0 ? 9 : 5); i++) {
        const a = rng(0, tau)
        const p = point(a, rng(0.26, 0.88), 0.994)
        colony(p, v3(cos(a), 0, sin(a)), rng(0.39, 0.97), Math.floor(rng(9, 18)))
      }
    }
  }
  const stacks = [
    // x, z, mouth height, radius, accumulated lateral drift
    [0, 0, 5.78, 1.19, 0.16, -0.12],
    [-1.56, 0.31, 3.32, 0.698, -0.12, 0.44],
    [1.79, 0.74, 4.16, 0.95, 0.41, -0.018],
    [0.76, 1.47, 2.11, 0.729, 0.29, 0.51],
    [-0.77, -1.77, 4.3, 0.754, -0.29, -0.09],
    [-2.51, -0.83, 1.1, 0.641, -0.19, -0.13],
    [2.434, -1.265, 1.72, 0.73, 0.47, 0.29],
    [-0.51, 2.56, 0.63, 0.54, -0.22, 0.29],
  ]
  for (const [i, [x, z, top, r, dx, dz]] of stacks.entries()) {
    const X = springAt.x + x,
      Z = springAt.z + z,
      y = bottom(X, Z) - 0.481
    flue(X, y, Z, top - y, r, dx, dz, i === 0 ? 0 : i <= 4 ? 1 : 2)
  }
  for (let i = 0; i < 23; i++) {
    const a = rng(0, tau),
      d = rng(2.4, 3.49)
    const x = springAt.x + d * cos(a),
      z = springAt.z + d * sin(a),
      y = bottom(x, z)
    const h = rng(0.63, 3.28)
    flue(x, y - 0.26, z, h, rng(0.196, 0.599), 0.279 * cos(a), 0.31 * sin(a), 2)
    colony(v3(x, y, z), v3(cos(a), 0, sin(a)), rng(0.64, 1.41), Math.floor(rng(9, 26)))
  }
  chimneys.build(ctx.mesh({ VENT: 1 }), ctx.scene, true)
  spires.build(ctx.standard, ctx.scene)
  return spray(ctx, emitters, rng)
}

function spray(ctx, emitters, rng) {
  const p = [],
    state = [],
    spread = []
  for (const { center, r, level } of emitters) {
    const count = level === 0 ? 162 : 107
    for (let i = 0; i < count; i++) {
      p.push(center.x, center.y - 0.09, center.z)
      state.push(rng(), rng(0.71, 1.27), rng(0, tau), i % 2 === 0 ? 1 : 0)
      spread.push(r, level === 0 ? 1 : 0.64)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('phase', new T.Float32BufferAttribute(state, 4))
  g.setAttribute('radius', new T.Float32BufferAttribute(spread, 2))
  const material = new T.ShaderMaterial({
    uniforms: { ...ctx.uniforms, uSize: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /*glsl*/ `
attribute vec4 phase;
attribute vec2 radius;
uniform float uTime,uSize;
varying vec4 vColor;
varying vec3 vSeed;
void main(){
 float t=fract(phase.x+uTime*.138*phase.y*(1.+.27*phase.w));
 float a=phase.z+t*(7.2+1.9*phase.y)+uTime*.45;
 vec3 offset=vec3(cos(a),0.,sin(a))*(.126+.42*t)*phase.y*radius.x;
 offset.x+=1.782*t*t+.57*sin(t*6.-uTime*.97)*t;
 offset.z+=.46*sin(3.77*t+uTime*.94)*t;
 offset.y+=t*8.31*radius.y;
 vec3 pos=position+offset;
 vec4 pp=projectionMatrix*viewMatrix*vec4(pos,1.);
 gl_Position=pp;
 float size=mix((1.03+t*2.66)*phase.y*radius.x,.059*phase.y,phase.w);
 gl_PointSize=clamp(size*uSize/max(.1,pp.w),1.3,238.);
 vSeed=vec3(phase.xz,phase.w);
 float h=smoothstep(.0,.174,t)*(1.-smoothstep(.37,.98,t));
 vec3 color=mix(vec3(.049,.519,.166),vec3(.005,.019,.024),smoothstep(.01,.57,t));
 color=mix(color,vec3(.33,1.,.73),phase.w);
 float alpha=mix(.121,.86,phase.w)*h*(1.-smoothstep(25.,51.,pp.w))*smoothstep(1.,5.,pp.w);
 vColor=vec4(color,alpha);
}
`,
    fragmentShader: /*glsl*/ `
uniform sampler2D uNoise;
uniform float uTime;
varying vec4 vColor;
varying vec3 vSeed;
void main(){
 float r=length(gl_PointCoord-.5);
 vec2 uv=gl_PointCoord*vec2(.421,.336)+vSeed.xy+vec2(.018,.058)*uTime;
 vec4 f=texture2D(uNoise,uv);
 float w=texture2D(uNoise,uv*2.6+f.gb*.063).x;
 float rolling=f.r*.739+.31*w;
 float a=(1.-smoothstep(.038,.501,r))*mix(smoothstep(.14,.77,rolling)*1.27,1.,vSeed.z);
 vec3 mist=vColor.rgb*(.53+.57*rolling);
 gl_FragColor=vec4(mist,vColor.a*a);
}
`,
  })
  const cloud = new T.Points(g, material)
  cloud.renderOrder = 12
  cloud.frustumCulled = false
  ctx.scene.add(cloud)
  return () => (material.uniforms.uSize.value = ctx.renderer.domElement.height)
}

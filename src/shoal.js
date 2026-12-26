import * as T from 'three'
import { Batch, surface, glow, tint } from './geometry.js'
import { random, cos, sin, tau, v3, step, clamp } from './math.js'

// Rigid-body schooling paths with a travelling spinal wave in each fish.
function lanternfish() {
  const b = new Batch(),
    back = surface(0x122c37, 0.35, 0.44),
    side = surface(0x668891, 0.27, 0.69),
    belly = surface(0x92adb0, 0.44, 0.58)
  b.grid(9, 8, (u, v) => {
    const a = v * tau
    const w = (0.76 + 0.32 * u) * Math.pow(sin(Math.PI * u), 0.77)
    const c = sin(a) > 0.14 ? tint(side, back, sin(a)) : tint(side, belly, -sin(a))
    b.point(u * 1.68 - 0.78, w * 0.34 * sin(a), w * 0.17 * cos(a), c)
  })
  const fin = surface(0x415865, 0.52, 0.25)
  for (let s of [-1, 1]) {
    const i = b.pos.length / 3
    b.point(-0.57, 0.0, 0, fin)
    b.point(-1.086, s * 0.392, 0.014, back)
    b.point(-0.94, 0, 0, fin)
    b.tri(i, i + 1, i + 2)
    b.point(0.32, -0.04, s * 0.136, fin)
    b.point(-0.14, -0.16, s * 0.338, back)
    b.point(0.05, -0.15, s * 0.104, side)
    b.tri(i + 3, i + 4, i + 5)
    const eye = b.pos.length / 3,
      shine = glow(0x5acccb, 0.78)
    b.point(0.63, 0.094, 0.112 * s, shine)
    b.point(0.66, 0.061, 0.112 * s, shine)
    b.point(0.63, 0.03, 0.112 * s, shine)
    b.point(0.602, 0.061, 0.112 * s, shine)
    b.quad(eye, eye + 1, eye + 2, eye + 3)
  }
  const k = b.pos.length / 3
  b.point(0.31, 0.16, 0, fin)
  b.point(-0.4, 0.47, 0, back)
  b.point(-0.31, 0.16, 0.0, back)
  b.tri(k, k + 1, k + 2)
  return b.geometry(true)
}
export function makeShoals(ctx, terrain) {
  const rng = random(5201)
  const mat = ctx.mesh({ SHOAL: 1 }, { side: T.DoubleSide })
  const geo = lanternfish(),
    swarm = []
  for (const [size, cx, cy, cz, rx, rz, len, phase, speed] of [
    [102, 0, 10, -10, 11, 6, 0.4, -0.84, 0.103],
    [74, 0, 2.33, 4, 11, 4, 0.51, 2.23, 0.14],
    [85, -2, 5.9, -26, 10, 5, 0.48, 0.76, -0.091],
    [40, 1, 4.9, 16, 9, 4, 0.24, 4.86, 0.156],
  ]) {
    const band = new T.InstancedMesh(geo, mat, size)
    band.boundingSphere = new T.Sphere()
    band.instanceMatrix.setUsage(T.DynamicDrawUsage)
    ctx.scene.add(band)
    const fish = Array.from({ length: size }, () => ({
      a: rng(-0.61, 0.61),
      h: rng(-0.96, 0.96),
      r: rng(-1.4, 1.4),
      l: rng(0.48, 1.46) * len * 0.5,
      s: rng(0, tau),
    }))
    swarm.push({ band, fish, cx, cy, cz, rx, rz, phase, speed })
  }
  const dummy = new T.Object3D(),
    bounds = new T.Box3()
  const away = v3(),
    flight = v3(),
    u = ctx.uniforms
  return (t, velocity) => {
    for (const { band, fish, cx, cy, cz, rx, rz, phase, speed } of swarm) {
      bounds.makeEmpty()
      for (let i = 0; i < fish.length; i++) {
        const { a, h, r, l, s } = fish[i],
          theta = phase + a + t * speed + 0.091 * sin(0.87 * t + s)
        const x = cx + (rx + r) * sin(theta),
          z = cz + (rz + r) * cos(theta)
        const y = cy + 1.15 * sin(3 * theta + 0.19 * t) + h + 0.23 * sin(s + t * 1.3)
        const p = dummy.position.set(x, y, z)
        flight.set(
          (rx + r) * cos(theta) * speed,
          0.24 * cos(3 * theta + 0.19 * t) + 0.19 * cos(1.3 * t + s),
          -(rz + r) * sin(theta) * speed
        )
        // React ahead of the pressure bow, then settle back into formation.
        away.copy(p).sub(u.uSub.value).addScaledVector(velocity, -0.21)
        const d = away.length()
        if (d < 7.8) {
          const proximity = step(7.8, 1.6, d)
          away.multiplyScalar(1 / Math.max(0.01, d))
          p.addScaledVector(away, (2.91 + 0.52 * sin(s)) * proximity)
          flight.addScaledVector(away, 3.14 * proximity)
        }
        const wave = u.uScan.value
        if (wave > 0) {
          away.copy(p).sub(u.uScanCenter.value)
          const gap = wave - away.length()
          const flee = step(-1.24, 0.86, gap) * step(12, 2.23, gap) * step(27, 21, wave)
          away.normalize()
          p.addScaledVector(away, (0.35 + 0.39 * cos(s)) * flee)
          flight.addScaledVector(away, 1.73 * flee)
        }
        const reef = terrain.at(p.x, p.z)
        p.y = Math.max(p.y, reef + 0.37 + 0.41 * Math.abs(h))
        bounds.expandByPoint(p)
        const heading = Math.atan2(-flight.z, flight.x)
        const pitch = Math.atan2(flight.y, Math.hypot(flight.x, flight.z))
        dummy.rotation.set(0, heading + 0.16 * sin(2.1 * t + s), clamp(pitch, -0.7, 0.7), 'YXZ')
        dummy.scale.setScalar(l)
        dummy.updateMatrix()
        band.setMatrixAt(i, dummy.matrix)
      }
      bounds.getBoundingSphere(band.boundingSphere)
      band.boundingSphere.radius += 1.04
      band.instanceMatrix.needsUpdate = true
    }
  }
}

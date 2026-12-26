import * as T from 'three'
import { Batch, surface, glow, tint } from './geometry.js'
import { v3, clamp, lerp, step, sin, cos, tau, abs, noise, fbm, random, pow } from './math.js'

export function bottom(x, z) {
  const edge = step(6, 21, abs(x + sin(0.18 * z) * 2))
  return (
    -3.8 +
    edge * (5.5 + 2.7 * noise(x * 0.18, z * 0.16)) +
    0.9 * sin(z * 0.167 + x * 0.22) +
    1.7 * fbm(0.12 * x, 0.12 * z, 4) +
    0.31 * fbm(x * 0.74, z * 0.74, 3)
  )
}
const basalt = surface(0x293039, 0.87, 0.1),
  silt = surface(0x848275, 0.97, 0.045)
function cliff(b, x, y, z, rx, h, rz, rng, u = 20, v = 29, spike = false) {
  const seed = rng(0, 196),
    bias = rng(-0.26, 0.26),
    slope = rng(-0.12, 0.12)
  const stone = tint(basalt, silt, rng(0.01, 0.32))
  b.grid(
    u,
    v,
    (t, s) => {
      const a = t * tau
      const w = fbm(2 * cos(a) + seed, 2 * sin(a) + s * 0.0 + seed + slope * s, 3)
      const n = fbm(seed + 4 * cos(a) + s * 0.9, 4 * sin(a) + 1.8 * s, 4)
      const stripe = noise(seed + s * 18, cos(a) * 1.16)
      let r =
        (1 + w * 0.36 + n * 0.38 + 0.095 * stripe) *
        pow(Math.min(1, Math.max(0.0, 1 - s) * (spike ? 1.24 : 3.1)), spike ? 0.57 : 0.41)
      const xx = x + rx * (cos(a) * r + bias * s * 1.4),
        zz = z + rz * (sin(a) * r + s * slope)
      const yy = y + s * h + h * 0.052 * n + 0.14 * w
      const col = tint(stone, silt, 0.14 * step(0.7, 1, s) + 0.085 * noise(seed + 4 * t, 12 * s))
      col[6] = clamp(0.61 + 0.26 * stripe + 0.36 * n + 0.2 * w + 0.16 * s, 0.2, 1)
      b.point(xx, yy, zz, col)
    },
    true
  )
}
function rock(b, x, y, z, r, h, d, rng, u = 12, v = 8) {
  const rx = rng(0, 16),
    rz = rng(0, 16),
    skew = rng(-0.35, 0.35)
  const col = tint(basalt, silt, rng(0.05, 0.49))
  b.grid(
    u,
    v,
    (s, t) => {
      const a = s * tau,
        p = (t - 0.5) * Math.PI,
        c = cos(p),
        m = sin(p)
      const nx = c * cos(a),
        nz = c * sin(a)
      const n = fbm(rx + nx * 1.72 + m * 0.54, rz + nz * 1.72 + m * 1.4, 3)
      const k = 1.0 + n * 0.42
      const s1 = tint(col, silt, step(0.78, 1, t) * 0.26 + 0.09 * n)
      s1[6] = clamp(0.71 + 0.45 * m + n * 0.5, 0.09, 1)
      b.point(x + r * (nx * k + skew * m), y + h * (m * k + n * 0.1), z + d * nz * k, s1)
    },
    true
  )
}

export function makeTrench(ctx) {
  const { scene, rock: material, standard } = ctx,
    rng = random(605)
  const floor = new Batch(true)
  floor.grid(
    164,
    240,
    (s, t) => {
      const x = (s - 0.5) * 51,
        z = t * 88 - 55
      const n = fbm(x * 0.54, z * 0.51, 3)
      const stone = tint(basalt, silt, clamp(0.5 + 0.36 * n - 0.22 * step(4, 18, abs(x))))
      stone[6] = clamp(0.69 + 0.56 * n + 0.1 * noise(x * 2, z * 2), 0.2, 1)
      floor.point(x, bottom(x, z), z, stone)
    },
    true
  )
  floor.build(material, scene, true)
  for (let side of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      const walls = new Batch(true)
      for (let i = 0; i < 19; i++) {
        const z = 35 - i * 5.5 + rng(-2.9, 2.9)
        // Leave a broad basin next to the spring for the approach and turn.
        const bay = side === 1 ? 6.85 * step(-35, -21, z) * step(4, -7, z) : 0
        const x = side * (22.5 + sin(z * 0.18) * 2 + row * 10 + rng(-2, 4) + bay)
        const h = rng(11, 35) + row * 15
        cliff(walls, x, -5, z, rng(3.6, 7), h, rng(4.5, 8), rng, row ? 12 : 24, row ? 13 : 32, i % 4 === 0)
      }
      walls.build(material, scene, true)
    }
  }
  for (let k of [-64, 49]) {
    const end = new Batch(true)
    for (let i = -4; i <= 4; i++)
      cliff(end, i * 6, -4, k + rng(-5, 5), rng(6, 10), rng(14, 60), rng(7, 10), rng, 15, 18, true)
    end.build(material, scene, true)
  }
  const main = new Batch(true)
  for (let [x, z, r, h] of [
    [-15, 10, 5.6, 15],
    [-15, -1, 4, 10],
    [16, 5, 5, 13],
    [12, 16, 3.5, 5],
    [-17, -19, 4, 22],
    [22, -14, 5, 14],
    [-4, -39, 4.5, 18],
    [8, -48, 5, 27],
    [-13, -32, 3.7, 13],
    [-16, 26, 4.7, 18],
    [10, 28, 6, 10],
  ]) {
    cliff(main, x, -4, z, r, h, r * 0.98, rng, 27, 34, true)
  }
  main.build(material, scene, true)
  const reef = new Batch(true),
    plants = new Batch(true)
  const roots = []
  for (let i = 0; i < 640; i++) {
    let x = rng(-18, 18),
      z = rng(-43, 31)
    let y = bottom(x, z),
      edge = step(3.3, 15, abs(x))
    let r = rng(0.25, 2) * (0.24 + 1.45 * edge)
    let h = r * rng(0.32, 1.35)
    if (x > 12 && z < -9 && z > -31) {
      const bay = step(-31, -24, z) * step(-9, -16, z)
      x += bay * 4.79
      h *= 1 - bay * 0.23
    }
    if (abs(x) < 9 && z > 11 && z < 28) h *= 0.43
    rock(reef, x, y - 0.23 * h, z, r, h, r * rng(0.66, 1.6), rng, r > 1 ? 13 : 7, r > 1 ? 9 : 5)
    if (i % 4 === 0 && r > 0.55) garden(plants, x, y + h * 0.53, z, rng, rng(0.42, 1.15), roots)
  }
  for (let i = 0; i < 1700; i++) {
    const x = rng(-14, 14),
      z = rng(-35, 26),
      y = bottom(x, z),
      r = rng(0.025, 0.17)
    rock(reef, x, y, z, r, r * rng(0.35, 0.94), r * rng(0.55, 1.4), rng, 5, 3)
  }
  reef.build(material, scene, true)
  for (const [x, z, r, h] of [
    [-7.3, 14, 3.5, 4.3],
    [-7.4, 8, 2.5, 2.8],
    [8.4, 14.2, 3.3, 4.0],
    [10, 11, 3, 4.9],
    [8.7, 8, 2.2, 2.9],
    [-7, 1, 2.6, 3.5],
    [6, -5, 3.4, 3.3],
    [-11, 18.4, 4, 4.9],
    [3, -36, 2.2, 4.1],
  ]) {
    const b = new Batch(true),
      y = bottom(x, z)
    rock(b, x, y - h * 0.12, z, r, h, r * 0.93, rng, 28, 18)
    const rockMesh = b.build(material, scene, true)
    garden(plants, x, y + h * 0.62, z, rng, 1.5, roots)
    const pick = new T.Raycaster(v3(), v3(0, -1, 0))
    for (let i = 0; i < 8; i++) {
      pick.ray.origin.set(x + (i ? 1.95 * rng(-1, 1) : 0), y + h * 2.2, z + rng(-1.65, 1.65))
      const hit = pick.intersectObject(rockMesh, false)[0]
      if (!hit) continue
      hit.point.y -= 0.078
      plants.site(hit.point.x, hit.point.z)
      if (i < 3) fan(plants, hit.point, rng, rng(0.54, 1.25), i === 2)
      else meadow(plants, hit.point, rng, rng(0.3, 1.1), i % 2 === 0)
    }
  }
  const planted = plants.build(standard, scene).geometry
  // Root each stem in the final surface, even where two outcrops intersect.
  // Navigation samples the rock alone. Small growths flex out of the way.
  return (terrain) => {
    const xyz = planted.attributes.position
    const omit = new Uint8Array(xyz.count)
    for (const { first, end, origin, depth } of roots) {
      const { x, z } = origin,
        y = terrain.at(x, z)
      const slope = Math.max(
        ...[
          [0.2, 0],
          [-0.2, 0],
          [0, 0.2],
          [0, -0.2],
        ].map(([dx, dz]) => Math.abs(terrain.at(x + dx, z + dz) - y))
      )
      if (y > 1.64 || slope > 0.31 || Math.abs(y - origin.y) > 1.85) {
        omit.fill(1, first / 3, end / 3)
        continue
      }
      const dy = y - depth - origin.y
      for (let j = first; j < end; j += 3) xyz.array[j + 1] += dy
    }
    const ids = planted.index
    planted.setIndex(
      new T.BufferAttribute(
        ids.array.filter((i) => !omit[i]),
        1
      )
    )
    planted.userData.sparse = planted.userData.sparse.filter((i) => !omit[i])
    xyz.needsUpdate = true
  }
}

function garden(b, x, y, z, rng, k, roots) {
  b.site(x, z)
  const blue = rng() < 0.68
  const root = surface(blue ? 0x103738 : 0x471e41, 0.65, 0.1)
  const stem = surface(blue ? 0x188d85 : 0xc45968, 0.46, 0.07, 0.24)
  const tip = glow(blue ? 0x54fff2 : 0xff8751, rng(0.31, 1.13))
  for (let i = 0; i < 12; i++) {
    const first = b.pos.length
    let a = rng(0, tau),
      r = Math.sqrt(rng()) * k * 0.77
    let origin = v3(x + r * cos(a), y - k * 0.39, z + r * sin(a)),
      h = k * rng(0.35, 1.06)
    const end = origin.clone().add(v3(h * 0.38 * cos(a), h, h * 0.38 * sin(a)))
    const aux = origin.clone().lerp(end, 0.53)
    aux.y += 0.06
    b.stem(
      [
        [origin, k * 0.043, root],
        [aux, 0.029 * k, stem],
        [end, 0.015 * k, tip],
      ],
      5
    )
    if (i % 2 === 0) b.ball(tip, end, [k * 0.033, k * 0.051, k * 0.033], 6)
    roots.push({ first, end: b.pos.length, origin, depth: 0.119 + 0.124 * k })
  }
}

function fan(b, origin, rng, k, pink) {
  const shade = surface(pink ? 0x5e2135 : 0x0c3937, 0.81, 0.08)
  const color = surface(pink ? 0xd75542 : 0x32898d, 0.64, 0.11, 0.23)
  const light = glow(pink ? 0xff7745 : 0x6dffda, 0.81)
  const yaw = rng(-0.9, 0.93),
    dx = v3(cos(yaw), 0, sin(yaw)),
    dz = v3(-sin(yaw), 0, cos(yaw))
  function branch(root, angle, len, r, depth) {
    const d = v3(0, cos(angle), 0).addScaledVector(dx, sin(angle)).addScaledVector(dz, rng(-0.32, 0.39))
    const end = root.clone().addScaledVector(d, len)
    const mid = root
      .clone()
      .lerp(end, 0.56)
      .addScaledVector(dx, rng(-0.23, 0.23) * len)
    const s = tint(shade, color, 1 - depth * 0.173)
    const bend = mid.clone().lerp(root, 0.151).lerp(end, 0.155)
    const before = root.clone().lerp(mid, 0.55),
      after = end.clone().lerp(mid, 0.49)
    const tip = depth > 1 ? color : light
    b.stem(
      [
        [root, r, s],
        [before, r * 0.91, s],
        [bend, r * 0.82, s],
        [after, r * 0.749, tint(s, tip, 0.39)],
        [end, r * (depth ? 0.66 : 0.46), tip],
      ],
      depth > 1 ? 6 : 4
    )
    if (depth === 0 && r > 0.0061) {
      const bud = after.clone().addScaledVector(dx, 0.18 * len * (d.x < 0 ? 1 : -1))
      bud.y += 0.45 * len
      b.stem(
        [
          [after, r * 0.51, tint(s, tip, 0.39)],
          [bud, r * 0.31, tip],
        ],
        4,
        true
      )
    }
    if (depth > 0) {
      const sign = rng() < 0.5 ? 1 : -1
      branch(bend, angle + sign * rng(0.34, 0.77), len * rng(0.61, 0.87), r * 0.64, depth - 1)
      branch(end, angle - sign * rng(0.09, 0.55), len * rng(0.54, 0.85), r * 0.71, depth - 1)
    }
  }
  for (let i = -1; i <= 1; i++) branch(origin, i * 0.69 + rng(-0.11, 0.11), k * rng(0.49, 0.76), 0.051 * k, 4)
}
function meadow(b, root, rng, k, blue) {
  const shade = surface(blue ? 0x133435 : 0x473341, 0.51, 0.09, 0.04),
    stem = surface(blue ? 0x248980 : 0x8c438b, 0.56, 0.12, 0.19)
  const light = glow(blue ? 0x71faff : 0xff64b5, rng(0.69, 1.81))
  for (let i = 0; i < 29; i++) {
    const a = rng(0, tau),
      w = rng(0.019, 0.054) * k,
      h = rng(0.34, 0.92) * k
    const r = rng(0.091, 0.76) * k,
      d = v3(cos(a), 0, sin(a))
    const p = root.clone().addScaledVector(d, r * 0.13)
    const f = p.clone().addScaledVector(d, r)
    f.y += h * (1 - r * 0.51)
    const q = f.clone().lerp(p, 0.43)
    q.y += h * 0.124
    const end = f.clone()
    end.y += h * 0.08
    const arch = p.clone().lerp(q, 0.47)
    arch.y += 0.034 * h
    const top = q.clone().lerp(f, 0.74)
    top.y += 0.026 * h
    b.stem(
      [
        [p, 0.7 * w, shade],
        [arch, 0.85 * w, tint(shade, stem, 0.44)],
        [q, w, stem],
        [top, w * 0.81, tint(stem, light, 0.62)],
        [f, w * 0.55, light],
        [end, 0.002, light],
      ],
      5
    )
  }
}

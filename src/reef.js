import { Batch, surface, glow, tint } from './geometry.js'
import { v3, random, cos, sin, tau } from './math.js'

// Three communities occupy different heights on the broken terraces.
// All sites are X,Z in metres. Each root is sampled independently so that
// a colony wraps around the rock rather than sitting on a flat plane.
export function makeReef({ standard, scene }, terrain) {
  const rng = random(8843)
  const find = (x, z, depth = 0.048) => {
    const y = terrain.at(x, z)
    const toe = Math.min(
      y,
      terrain.at(x + 0.053, z),
      terrain.at(x - 0.053, z),
      terrain.at(x, z + 0.053),
      terrain.at(x, z - 0.053)
    )
    return v3(x, Math.max(y - 0.22, toe) - depth, z)
  }
  const b = new Batch(true)
  function shelves(x, z, k, cold = false) {
    b.site(x, z)
    const foot = surface(cold ? 0x133735 : 0x542229, 0.82, 0.04)
    const ridge = surface(cold ? 0x55877f : 0xb14e3b, 0.68, 0.06, 0.093)
    const edge = glow(cold ? 0x72cab0 : 0xf7966c, cold ? 0.26 : 0.28)
    const underside = tint(foot, ridge, 0.18)
    const num = Math.ceil(k * 4) + 4
    for (let i = 0; i < num; i++) {
      const phi = i * 2.4,
        r = i === 0 ? 0 : rng(0.24, 1.06) * k
      const root = find(x + cos(phi) * r, z + sin(phi) * r)
      const width = k * (i === 0 ? 0.47 : rng(0.166, 0.39)),
        h = width * rng(0.56, 1.11)
      const ca = rng(0, tau),
        tilt = rng(0.13, 0.53),
        offset = rng(0.09, 0.42)
      // A cup with a ruffled rim, lobes, radial septa and darker underside.
      const rim = tint(ridge, edge, 0.57),
        clay = tint(foot, ridge, 0.55)
      const profile = [
        [0.017, 0.084, foot],
        [0.127, 0.244, foot],
        [0.31, 0.457, clay],
        [0.51, 0.621, ridge],
        [0.67, 0.734, clay],
        [0.81, 0.834, ridge],
        [0.91, 0.861, clay],
        [0.967, 0.938, rim],
        [1, 1, edge],
        [0.997, 0.947, rim],
        [0.919, 0.784, ridge],
        [0.426, 0.34, underside],
        [0.127, -0.15, foot],
      ]
      b.grid(width > 0.33 ? 44 : 28, 12, (t, v, m, j) => {
        const a = t * tau,
          petal = 0.61 * cos(a * 3 - ca) + 0.23 * sin(a * 4 + ca) + 0.16 * sin(a * 7)
        const [radius, lift, coat] = profile[j],
          q = radius * radius
        const ribs = cos(13 * a + q * 0.42 + ca)
        const span = width * radius * (1 + 0.23 * petal + 0.018 * ribs * q)
        const y =
          root.y + h * lift + width * q * (0.2 * petal + tilt * cos(a - ca) + 0.044 * cos(a * 8) + 0.025 * ribs)
        const shade = tint(coat, foot, (j < 8 ? 0.21 : 0.085) * (1 - ribs))
        b.point(
          root.x + span * cos(a) + offset * cos(ca) * width * lift,
          y,
          root.z + 0.92 * span * sin(a) + offset * sin(ca) * width * lift,
          shade
        )
      })
    }
  }
  function worms(x, z, k, count, cold = false) {
    b.site(x, z)
    const foot = surface(0x352326, 0.86, 0.01),
      lip = surface(0xc2b393, 0.63, 0.08, 0.092)
    const tube = surface(0x92887d, 0.71, 0.04, 0.034),
      collar = surface(0x5f3033, 0.77, 0.04, 0.13)
    const brush = surface(cold ? 0x194965 : 0x831d2d, 0.54, 0.05, 0.28)
    const crown = glow(cold ? 0x53cdd9 : 0xf54e37, 0.73)
    const feathery = glow(cold ? 0xa2d0b6 : 0xff8764, 0.42)
    const bias = rng(-0.31, 0.12),
      n = Math.round(count * 0.85)
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + rng(-0.34, 0.43),
        r = k * Math.sqrt(i / n) * 0.48
      const p = find(x + cos(a) * r, z + sin(a) * r, 0.064)
      const h = k * rng(0.41, 1.16) * (1 - (r * 0.4) / k)
      const w = k * rng(0.026, 0.047),
        lean = rng(0.14, 0.47) * h
      const kink = rng(-0.21, 0.23)
      const point = (u, f = 0, s = 0) =>
        p
          .clone()
          .add(
            v3(
              lean * (cos(a) * u * u + u * bias + kink * sin(u * 4.7)) + f,
              h * u,
              lean * (sin(a) * u * u + kink * sin(u * 3.8)) + s
            )
          )
      const tip = point(1)
      b.stem(
        [
          [p, w * 0.84, foot],
          [point(0.43), w * 0.76, tube],
          [point(0.77), w, tube],
          [point(0.87), w * 0.91, lip],
          [point(0.95), w * 0.98, tube],
          [tip, w * 1.23, lip],
          [point(1.012), w * 0.74, collar],
        ],
        6
      )
      const stem = rng(0.11, 0.255)
      for (let lobe of [-1, 1]) {
        const length = stem * rng(0.79, 1.31),
          opening = lobe * w * rng(0.8, 1.8)
        const fan = (u) => point(1 + length * u, opening * u * cos(a), opening * u * sin(a))
        b.stem(
          [
            [tip, 0.56 * w, brush],
            [fan(0.36), 0.61 * w, crown],
            [fan(0.72), 0.78 * w, crown],
            [fan(0.91), 0.54 * w, feathery],
            [fan(1), 0.04 * w, lobe < 0 ? brush : feathery],
          ],
          6
        )
        // Branchlets grow in pairs from the sides of the plume. Leave the
        // finest ones out of the lightweight mesh when they become subpixel.
        if (w > 0.026 && length > 0.135)
          for (let j = 0; j < 4; j++) {
            const t = 0.24 + j * 0.133
            const base = fan(t),
              end = fan(t + 0.25)
            const spread = (j % 2 ? 1 : -1) * w * (1.54 - 0.135 * j)
            end.x += sin(a) * spread
            end.z -= cos(a) * spread
            b.stem(
              [
                [base, w * 0.34, crown],
                [end, w * 0.079, feathery],
              ],
              3,
              true
            )
          }
      }
    }
  }
  function fan(x, z, k, yaw, cold = false) {
    b.site(x, z)
    const body = surface(cold ? 0x153943 : 0x5e2030, 0.78, 0.06, 0.07)
    const outer = surface(cold ? 0x188a9b : 0xc54137, 0.57, 0.06, 0.26)
    const edge = glow(cold ? 0x65cfce : 0xff967c, 0.59)
    const g = find(x, z, 0.11),
      xaxis = v3(cos(yaw), 0, sin(yaw)),
      zaxis = v3(-sin(yaw), 0, cos(yaw))
    const pos = (u, v, w) =>
      g
        .clone()
        .addScaledVector(xaxis, u * k)
        .addScaledVector(zaxis, w * k)
        .add(v3(0, v * k, 0))
    const hub = pos(0.028, 0.29, 0.013)
    b.stem(
      [
        [g, 0.107 * k, body],
        [hub, 0.061 * k, body],
      ],
      7
    )
    for (let j = -4; j <= 4; j++) {
      const angle = 0.31 * j + rng(-0.119, 0.119),
        phase = rng(0, tau),
        s = rng(0.77, 1.18)
      const spine = (u) =>
        pos(
          0.03 + s * u * sin(angle) * 0.85 + 0.054 * sin(phase + u * 9.1) * u,
          0.24 + s * u * (0.126 + cos(angle) * 0.765) + 0.21 * u * u,
          0.087 * u * sin(u * 3 + phase) + 0.051 * u * j
        )
      const path = [[hub, 0.046 * k, body]]
      for (let i = 1; i <= 7; i++) {
        const t = i / 7,
          p = spine(t)
        const shade = tint(body, outer, t)
        path.push([p, k * (0.035 - 0.026 * t), i === 7 ? edge : shade])
        for (let side of [-1, 1]) {
          if (rng() < 0.134) continue
          const len = rng(0.063, 0.214) * (1.2 - 0.31 * t),
            w = k * rng(0.007, 0.016)
          const bend = p.clone().addScaledVector(xaxis, len * k * (side * 0.65 + sin(angle) * 0.4))
          bend.y += 0.39 * k * len
          const end = bend.clone().addScaledVector(zaxis, rng(-0.056, 0.056) * k)
          end.y += k * len * rng(0.51, 1.26)
          end.addScaledVector(xaxis, k * len * (sin(angle) * 0.28 + side * 0.115))
          const turn = bend.clone().lerp(p, 0.128).lerp(end, 0.142)
          const elbow = p.clone().lerp(bend, 0.62)
          const tip = end.clone().lerp(bend, 0.39)
          b.stem(
            [
              [p, w * 1.33, shade],
              [elbow, w * 1.035, outer],
              [turn, w, outer],
              [tip, w * 0.79, outer],
              [end, w * 0.48, edge],
            ],
            5
          )
          if (i % 2 && w > 0.011) {
            const tuft = tip.clone().addScaledVector(xaxis, len * k * 0.33 * side)
            tuft.y += len * k * 0.4
            b.stem(
              [
                [tip, w * 0.51, outer],
                [tuft, w * 0.19, edge],
              ],
              4,
              true
            )
          }
        }
      }
      b.stem(path, 5)
    }
  }
  // The entrance shelves and the return line.
  for (const [x, z, k, cold] of [
    [-5.46, 12.34, 1.13],
    [-6.59, 15.1, 0.78, true],
    [-8.33, 15.97, 1.21],
    [7.7, 12.1, 1.09],
    [6.52, 7.72, 0.97, true],
    [5.66, 2.52, 0.74],
    [-4.62, 3.94, 0.95, true],
    [-10.66, 11.5, 1.36, true],
    [-9.5, 18.13, 0.86],
    [-12.36, 14.39, 1.61, true],
    [10.5, 5.53, 0.82],
    [11.64, -2.78, 1.06, true],
    [11.9, -5, 0.82],
    [-11.62, -4.3, 0.79],
    [-10.4, -5.53, 1.1, true],
    [3.29, -36.32, 1.43, true],
    [4.8, -3.74, 0.97, true],
    [16.4, -19, 0.74],
    [12.31, -18.1, 0.92, true],
    [14.36, -23.86, 1.12],
  ])
    shelves(x, z, k, cold)
  for (const [x, z, k, count, cold] of [
    [-4.37, 7.92, 0.53, 13, true],
    [-5.55, 11.54, 0.82, 15],
    [-8.11, 17.2, 0.64, 16, true],
    [4.7, 5.5, 0.72, 18, true],
    [5.3, 5.88, 0.47, 9, true],
    [7.9, 12.65, 0.95, 17],
    [9.31, 3.34, 1.04, 14, true],
    [11.4, 5.84, 0.83, 20],
    [-11.78, -3.83, 0.87, 19, true],
    [4.61, -3.1, 0.76, 21],
    [10.7, -3.75, 1.27, 17, true],
    [12, -6.1, 0.95, 16],
    [13.9, -8.6, 1.18, 21],
    [14.3, -7.8, 0.78, 11],
    [12.5, -12.6, 1.15, 18, true],
    [12.28, -18.38, 0.74, 19],
    [11.38, -18.79, 0.68, 16],
    [14, -20.68, 0.86, 17],
    [15.14, -20.71, 0.42, 14],
    [17.23, -21.73, 0.93, 21],
    [14.3, -24.06, 0.95, 15],
    [11.57, -29.6, 1.04, 13],
    [2.71, -30.14, 1.24, 16, true],
    [-1.98, -23.4, 0.71, 18, true],
    [-7.64, 24.6, 0.94, 17, true],
    [-12.26, 15.14, 1.36, 21],
    [-11.84, 10.1, 0.95, 17],
  ])
    worms(x, z, k, count, cold)
  for (const [x, z, k, y, cold] of [
    [-9.22, 16.28, 1.11, -0.49, true],
    [7.65, 11.38, 1.23, 0.06],
    [8.71, 3.27, 1.16, -0.87, true],
    [-4.33, 3.48, 1.03, 0.31],
    [-12.8, -4.64, 1.63, -1.04, true],
    [-12.24, 14.67, 1.37, 0.9],
    [13.63, -5.88, 1.37, 1.22],
    [16.16, -20.85, 1.31, 0.27, true],
    [4.46, -31.79, 1.21, 0.36],
    [-3.51, -26.59, 1.35, -0.4, true],
  ])
    fan(x, z, k, y, cold)
  b.build(standard, scene, true)
}

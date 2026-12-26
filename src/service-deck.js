import { surface, glow, tint } from './geometry.js'
import { tau, v3, sin, cos, random } from './math.js'

const bone = surface(0xbfb7a5, 0.62, 0.18),
  clay = surface(0xcd6127, 0.57, 0.29),
  slate = surface(0x445251, 0.57, 0.38)
const steel = surface(0x919c94, 0.37, 0.65),
  rust = surface(0x753728, 0.77, 0.18),
  carbon = surface(0x101a1f, 0.66, 0.13)
const cable = surface(0x171619, 0.74, 0.16),
  brass = surface(0xb88552, 0.41, 0.67)
const gold = glow(0xffb056, 4.17)
const quarter = Math.PI / 2
const xAxis = [0, quarter, 0]

// External service deck. The lighted collar, ladder and six-dog lock show scale.
// Two loose railings and the sheared conduit lead down to the seafloor.
export function serviceDeck(b, hub, dir) {
  const rng = random(309)
  const root = 6.904
  const joint = (a, r, d = 0) => [root + d, r * cos(a), r * sin(a)]
  b.cyl(slate, [root + 0.02, 0, 0], [root + 0.081, 0, 0], 0.725, 0.656, 32)
  b.cyl(carbon, [root + 0.09, 0, 0], [root + 0.126, 0, 0], 0.58, 0.56, 28)
  b.cyl(steel, [root + 0.126, 0, 0], [root + 0.244, 0, 0], 0.116, 0.096, 18)
  b.ring(clay, [root + 0.229, 0, 0], 0.366, 0.048, xAxis, 28)
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6
    b.cyl(clay, joint(a, 0.08, 0.211), joint(a, 0.35, 0.224), 0.036, 0.029, 7)
    b.box(carbon, joint(a, 0.91, 0.062), [0.148, 0.353, 0.257], 0.022, [a, 0, 0])
    b.box(i === 1 || i === 3 ? rust : steel, joint(a, 0.856, 0.141), [0.097, 0.289, 0.14], 0, [a, 0, 0])
    b.cyl(clay, joint(a, 0.876, 0.173), joint(a, 0.876, 0.269), 0.052, 0.051, 6)
    if (i < 2) continue
    b.box(slate, joint(a, 1.479, 0.048), [0.34, 0.211, 0.488], 0.022, [a, 0, 0])
    for (const h of [-0.098, 0.098])
      b.cyl(steel, joint(a + h, 1.467, 0.182), joint(a + h, 1.467, 0.247), 0.047, 0.047, 7)
  }
  // Low-power safety lamps and an abandoned pressure hose
  b.box(slate, [6.86, 1.449, 0.061], [0.47, 0.21, 1.24], 0.061)
  b.box(carbon, [7.12, 1.416, 0.082], [0.17, 0.147, 1.02])
  b.box(gold, [7.199, 1.381, 0.079], [0.04, 0.082, 0.92])
  for (let i = -1; i <= 1; i += 2) {
    b.cyl(slate, [6.46, 0.83, i * 1.39], [6.6, 1.45, i * 0.46], 0.042, 0.051, 7)
  }
  // A utility shelf with the last two slats bent down under the cable.
  for (let i = 0; i < 15; i++) {
    const z = -1.61 + 0.236 * i
    const twist = i > 12 ? (i - 12) * 0.22 : 0
    b.box(i % 3 === 0 ? rust : slate, [7.03, -1.61 - 0.33 * twist, z], [2.23, 0.091, 0.168], 0, [
      0,
      twist * 0.26,
      twist,
    ])
  }
  for (const side of [-1, 1]) {
    b.box(clay, [7.033, -1.663, side * 1.71], [2.29, 0.161, 0.12])
    b.cyl(steel, [5.2, -2.28, side * 1.005], [7.83, -1.751, side * 1.54], 0.091, 0.079, 8)
    b.cyl(steel, [5.2, -2.84, side * 0.9], [6.88, -1.706, side * 1.6], 0.073, 0.073, 8)
    b.cyl(carbon, [6, -1.227, side * 1.39], [7.1, -1.8, side * 1.634], 0.067, 0.06, 8)
    if (side === 1) continue
    for (let i = 0; i < 4; i++)
      b.cyl(rust, [6 + i * 0.68, -1.62, -1.66], [6 + i * 0.68, -0.64, -1.66], 0.032, 0.032, 7)
    b.cyl(steel, [5.96, -0.64, -1.66], [8.044, -0.64, -1.66], 0.032, 0.032, 7)
  }
  b.pipe(
    steel,
    [
      [6.14, -1.56, 1.53],
      [6.39, -0.94, 1.69],
      [6.88, -0.91, 1.78],
      [7.49, -1.12, 1.93],
      [8.344, -1.61, 2.04],
    ],
    0.036,
    14,
    7
  )
  b.box(carbon, [8.081, -1.668, -0.18], [0.211, 0.181, 3.274])
  for (let i = -1; i <= 1; i++) {
    b.box(i === 1 ? brass : gold, [8.19, -1.673, i * 0.927], [0.044, 0.069, 0.421])
  }
  // A narrow rung ladder runs beside the gallery.
  for (const x of [4.261, 4.891]) {
    b.pipe(
      steel,
      [
        [x, 1.99, 0.54],
        [x, 2.274, 1.36],
        [x, 2.09, 2.29],
        [x, 1.33, 2.512],
        [x, -1.37, 2.503],
      ],
      0.048,
      19,
      7
    )
    b.cyl(clay, [x, 1.47, 2.464], [x, 1.06, 2.52], 0.067, 0.067, 9)
    for (const h of [-0.9, 0.56, 1.39]) b.cyl(slate, [x, h, 1.43], [x, h, 2.509], 0.038, 0.038, 7)
  }
  for (let i = 0; i < 10; i++) {
    const y = -1.08 + i * 0.331,
      z = 2.5 - Math.max(0, y - 1.369) * 0.385
    b.cyl(i % 3 === 1 ? slate : steel, [4.262, y, z], [4.89, y, z], 0.039, 0.036, 7)
  }
  // Strained cables retain their different original radii and attachment points.
  for (let i = 0; i < 3; i++) {
    const x = -3.95 + i * 0.36
    const path = [
      [x, 1.83, 1.04],
      [x - 0.1, 1.31, 2.02],
      [x + 0.48, -0.23, 2.95],
      [x + 0.8, -1.44, 3.36],
      [x + 1.1 + i * 0.23, -3.14, 3.36 - i * 0.18],
      [x + 1.39 - i * 0.81, -7.24, 3.28 + i * 0.23],
    ]
    b.pipe(i === 2 ? rust : cable, path, rng(0.029, 0.061), 25, 7)
  }
  b.pipe(
    cable,
    [
      [-4.3, 1.266, 1.75],
      [-4.18, 0.94, 2.69],
      [-1.3, 0.56, 2.84],
      [1.5, 0.59, 2.76],
      [3.61, 0.78, 2.593],
      [3.89, 1.38, 1.721],
    ],
    0.035,
    25,
    7
  )
  b.pipe(
    cable,
    [
      [5.33, 0.72, 1.91],
      [5.79, -0.76, 1.921],
      [6.23, -1.33, 2.1],
      [7.81, -1.12, 1.766],
      [8.274, -1.72, 1.79],
      [8.41, -3.13, 1.817],
      [8.51, -4.193, 1.634],
    ],
    0.083,
    31,
    7
  )
  b.cyl(brass, [8.444, -3.98, 1.69], [8.516, -4.239, 1.65], 0.113, 0.119, 9)
  for (let i = 0; i < 5; i++) {
    b.pipe(
      i % 2 === 0 ? cable : rust,
      [
        [8.51, -4.22, 1.67],
        [8.59 + i * 0.012, -4.41, 1.67],
        [8.64 + rng(-0.26, 0.32), -4.65, 1.63 + rng(-0.26, 0.26)],
        [8.54 + rng(-0.35, 0.34), rng(-5.47, -4.8), 1.84 + rng(-0.35, 0.36)],
      ],
      0.02,
      12,
      4
    )
  }
  // The acoustic dish has ribs, a feeder cage and a bent support.
  const u = dir
      .clone()
      .cross(v3(0, 1, 0))
      .normalize(),
    v = dir.clone().cross(u)
  const tip = hub.clone().addScaledVector(dir, 1)
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    const radial = u.clone().multiplyScalar(cos(a)).addScaledVector(v, sin(a))
    const rim = hub.clone().addScaledVector(dir, 0.47).addScaledVector(radial, 1.037)
    b.cyl(steel, hub.clone().addScaledVector(dir, 0.021), rim, 0.047, 0.014, 6)
    if (i % 4 === 1) b.cyl(slate, tip, rim, 0.026, 0.019, 7)
  }
  b.cyl(slate, [1.78, 2.31, -0.389], [2.86, 3.25, 0.042], 0.093, 0.075, 9)
  b.pipe(
    carbon,
    [
      [1.44, 2.27, -0.59],
      [2.23, 2.32, -0.761],
      [2.77, 2.36, -0.303],
      [2.58, 3.21, -0.14],
      [2.83, 3.44, 0.16],
    ],
    0.05,
    12
  )
  b.box(steel, [2.83, 3.218, 0.02], [0.62, 0.311, 0.431], 0.032, [0.04, -0.345, 0.21])
  // Knobs and braided cabling on the radio cabinet.
  for (const side of [-1, 1]) {
    for (const x of [-2.112, 0.233])
      b.cyl(slate, [x, 2.44, 0.002], [x + 0.481, 2.76, side * 1.766], 0.027, 0.028, 6)
    b.pipe(
      cable,
      [
        [2.841, 2.53, 0.66],
        [1.89, 2.86, 0.31],
        [0.243, 2.77, side * 0.533],
        [-1.74, 2.75, side * 0.794],
        [-3.34, 1.833, side * 0.91],
      ],
      0.041,
      16
    )
  }
  // Clumps of filter feeders follow a few sheltered points, avoiding the sign.
  const clumps = [
    [4.94, 1.366, 1.712, 0.68],
    [6.14, 0.712, 1.474, 0.61],
    [6.79, 1.499, 0.67, 0.42],
    [7.921, -1.58, -0.23, 0.71],
    [5.48, -1.31, 2.76, 0.65],
    [3.021, -1.33, 2.82, 0.42],
    [-1.94, -1.34, 2.56, 0.47],
    [-4.64, -1.34, 2.91, 0.77],
    [-4.68, 0.89, 1.74, 0.93],
    [-3.41, 1.963, 0.72, 0.68],
    [-1.79, 2.61, 0.61, 0.39],
    [4.66, 1.994, -0.62, 0.64],
  ]
  const olive = surface(0x355e4b, 0.74, 0.15),
    ivory = surface(0xc4c5a5, 0.63, 0.15)
  const blush = surface(0x995a41, 0.81, 0.18),
    phosphor = glow(0x5db7a2, 0.61)
  for (const [x, y, z, size] of clumps) {
    for (let j = 0; j < 14; j++) {
      const a = rng(0, tau),
        r = Math.sqrt(rng()) * size * 0.47
      const p = v3(x + r * cos(a), y - 0.115 * size, z + r * sin(a))
      const h = rng(0.23, 0.75) * size
      const end = p.clone().add(v3(h * 0.47 * cos(a), h, h * 0.52 * sin(a)))
      const width = rng(0.039, 0.137) * size
      if (j % 3 === 1) {
        const stem = p.clone().lerp(end, 0.69)
        stem.y += 0.068
        b.stem(
          [
            [p, width * 0.6, olive],
            [stem, width * 0.55, olive],
            [end, width * 0.44, phosphor],
          ],
          5
        )
      } else {
        const tone = tint(j % 2 ? blush : olive, ivory, rng(0.15, 0.62))
        b.cyl(tone, p, end, width, width * 0.84, 6)
        b.cyl(ivory, end, end.clone().add(v3(0, 0.075 * size, 0)), width * 0.87, width * 0.69, 6)
        const high = end.clone()
        high.y += 0.077 * size
        b.cyl(carbon, high.clone().add(v3(0, -0.02 * size, 0)), high, width * 0.47, width * 0.45, 6)
      }
    }
  }
}

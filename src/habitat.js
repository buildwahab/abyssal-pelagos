import * as T from 'three'
import { Batch, surface, glow } from './geometry.js'
import { tau, v3, sin, cos, random } from './math.js'
import { stationMarkings } from './livery.js'
import { serviceDeck } from './service-deck.js'

const bone = surface(0xafa799, 0.62, 0.18),
  clay = surface(0x934829, 0.67, 0.21),
  slate = surface(0x465255, 0.56, 0.31)
const steel = surface(0x717870, 0.49, 0.65),
  rust = surface(0x713426, 0.77, 0.2),
  carbon = surface(0x121e20, 0.72, 0.15)
const amber = glow(0xff903a, 3.8),
  warm = glow(0xffc982, 7),
  red = glow(0xff4021, 9)
const X = [0, Math.PI / 2, 0]
export const stationAt = v3(-8.3, 2.3, -14.8),
  springAt = v3(9, 1, -27.4),
  buoyAt = v3(-6.2, 3.25, 26.4)
export const stationRotation = new T.Euler(-0.066, -0.34, 0.156, 'YXZ')
export function makeHabitat(ctx) {
  const rng = random(2601),
    g = new T.Group()
  ctx.scene.add(g)
  g.position.copy(stationAt)
  g.rotation.copy(stationRotation)
  const b = new Batch()
  const mark = (finish, id) => [...finish.slice(0, 6), id]
  ctx.uniforms.uOriel = { value: stationMarkings() }
  const tube = (s, x1, x2, r, r2 = r, y = 0, z = 0, n = 40) => b.cyl(s, [x1, y, z], [x2, y, z], r, r2, n)
  // Derelict horizon laboratory. Two pressure shells and a flooded vestibule.
  tube(carbon, -6.38, 5.75, 1.916)
  for (let j = -5; j <= 4; j++) {
    const x = j * 1.03
    tube(j === -4 || j === 3 ? clay : bone, x, x + 1.017, 2.043)
    b.ring(j % 2 ? slate : steel, [x, 0, 0], 2.021, 0.058, X, 48)
  }
  for (const s of [-1, 1]) {
    const x = s * 5.18
    tube(slate, x, x + s * 0.39, 2.105, 2.07)
    b.ball(slate, [x + s * 0.11, 0, 0], [1.66, 1.97, 1.97], 36)
    tube(carbon, x + s * 0.36, x + s * 1.69, 1.54)
    tube(bone, x + s * 0.48, x + s * 1.29, 1.57)
    tube(clay, x + s * 1.29, x + s * 1.47, 1.57)
    tube(steel, x + s * 1.47, x + s * 1.62, 1.61)
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6
      b.cyl(slate, [x, cos(a) * 2, sin(a) * 2], [x + s * 1.64, cos(a) * 1.54, sin(a) * 1.54], 0.093, 0.093, 8)
    }
    const d = x + s * 1.724
    b.ring(steel, [d, 0, 0], 1.38, 0.106, X, 42)
    b.ring(carbon, [d, 0, 0], 1.21, 0.063, X, 52)
    for (let k = 0; k < 12; k++) {
      if ([0, 7, 8, 11].includes(k)) continue
      const arc = []
      for (let i = 0; i <= 6; i++) {
        const a = 0.086 + ((k + (0.83 * i) / 6) * tau) / 12
        arc.push([d + s * 0.065, 1.21 * cos(a), 1.21 * sin(a)])
      }
      b.pipe(k === 1 || k === 6 ? glow(0xc65925, 1.62) : amber, arc, 0.021, 8, 5)
    }
    tube(slate, d, d - s * 0.033, 1.12)
    b.ring(rust, [d + s * 0.012, 0, 0], 0.89, 0.051, X, 40)
    b.ring(carbon, [d + s * 0.032, 0, 0], 0.73, 0.056, X, 40)
    b.ring(steel, [d + s * 0.13, 0, 0], 0.462, 0.055, X, 32)
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24
      b.cyl(
        carbon,
        [d, cos(a) * 1.35, sin(a) * 1.35],
        [d + s * 0.14, cos(a) * 1.35, sin(a) * 1.35],
        0.049,
        0.049,
        6
      )
      if (i % 4 === 0)
        b.cyl(steel, [d + s * 0.146, 0, 0], [d + s * 0.143, cos(a) * 0.47, sin(a) * 0.47], 0.04, 0.04, 8)
    }
  }
  // Wraparound viewing gallery with individual emergency luminaires
  for (const side of [-1, 1]) {
    const z = 2.03 * side
    const angle = [-0.273 * side, 0, 0]
    b.box(slate, [0.8, 1.342, 1.74 * side], [6.11, 1.131, 0.29], 0.036, angle)
    b.box(mark(bone, 2), [0.8, 1.342, 1.911 * side], [5.98, 1.03, 0.05], 0, angle)
    b.box(carbon, [0.8, 1.881, 1.833 * side], [6.17, 0.071, 0.25])
    for (let k of [-1, 1]) {
      b.box(slate, [0.8 + k * 1.69, 1.921, 1.934 * side], [1.41, 0.115, 0.248])
      b.box(glow(0xffb46a, 2.68), [0.8 + k * 1.69, 1.86, 2.023 * side], [1.18, 0.031, 0.119])
    }
    b.box(slate, [-0.3, 0.01, z], [7.6, 1.535, 0.59], 0.11)
    b.box(carbon, [-0.3, 0.03, z + side * 0.31], [7.38, 1.37, 0.11], 0.047)
    for (let i = -3; i <= 3; i++) {
      const x = i * 1.033 - 0.304
      const lit = i !== -2 && i !== 2
      b.box(steel, [x, 0.018, z + side * 0.374], [1, 1.254, 0.092], 0.044)
      b.box(carbon, [x, 0.018, z + side * 0.411], [0.946, 1.13, 0.101], 0.045)
      const pane = lit
        ? glow(i % 2 === 0 ? 0xff833d : 0xea7231, i === 0 ? 1.4 : 0.79)
        : surface(0x163131, 0.2, 0.62)
      b.box(mark(pane, 3), [x, 0.025, z + side * 0.457], [0.837, 0.936, 0.053], 0.022)
      if (lit) {
        b.box(warm, [x, 0.421, z + side * 0.485], [0.78, 0.061, 0.022])
        b.box(amber, [x, -0.35, z + side * 0.486], [0.73, 0.027, 0.026])
        for (let k = 0; k < 4; k++) {
          b.box(
            surface(0x4f2f25, 0.71, 0.3, 0.12),
            [x + rng(-0.34, 0.34), rng(-0.38, -0.21), z + side * 0.49],
            [rng(0.042, 0.094), rng(0.26, 0.46), 0.02]
          )
        }
      }
      b.box(carbon, [x, 0.15, z + side * 0.495], [0.858, 0.041, 0.063])
      b.box(slate, [x - 0.26, 0.03, z + side * 0.513], [0.049, 0.991, 0.07])
    }
    for (let i of [-1, 1]) b.box(slate, [-0.31, i * 0.72, z + side * 0.369], [7.65, 0.093, 0.48])
    // Gantry, rails and electrical conduits
    b.box(carbon, [0, -1.45, side * 2.16], [10.75, 0.19, 1.75])
    b.box(clay, [0, -1.36, side * 3.02], [10.81, 0.167, 0.11])
    for (let i = -5; i <= 5; i++) {
      const x = i * 1.06
      b.box(steel, [x, -1.51, side * 2.11], [0.115, 0.21, 2.13])
      b.cyl(slate, [x, -2.06, side * 0.73], [x, -1.55, side * 2.9], 0.06, 0.06, 6)
      if (side > 0 && (i === 3 || i === 4)) continue
      b.cyl(rust, [x, -1.43, side * 2.97], [x, -0.467, side * 2.97], 0.034, 0.034, 8)
      if (i % 4 === 0) b.box(amber, [x, -1.364, side * 3.087], [0.285, 0.061, 0.03])
    }
    for (let y of [-0.48, -0.854]) {
      b.cyl(steel, [-5.34, y, side * 2.97], [2.12, y, side * 2.97], 0.027, 0.027, 8)
      b.pipe(
        steel,
        [
          [2.12, y, side * 2.97],
          [2.83, y - 0.086, side * 3.07],
          [3.26, y - 0.54, side * 3.31],
          [3.81, y - 0.61, side * 3.52],
        ],
        0.028,
        11,
        6
      )
    }
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * 4.33,
        z = sz * 1.68
      b.box(slate, [x, -1.867, z], [0.77, 0.712, 0.767], 0.083)
      const foot = [x * 1.14, -7.86, z * 1.42]
      b.cyl(steel, [x, -1.81, z], foot, 0.294, 0.249, 16)
      b.cyl(clay, [x, -1.93, z], [x * 1.056, -4.25, z * 1.21], 0.357, 0.33, 16)
      b.cyl(slate, [x * 1.035, -3.44, z * 1.133], [x * 0.528, -1.7, z * 0.6], 0.112, 0.154, 10)
      b.cyl(slate, [x * 1.059, -4.16, z * 1.151], [x, -1.66, -z * 0.81], 0.093, 0.137, 10)
      b.cyl(steel, [x, -1.29, z * 0.98], [x, 1.32, z * 0.98], 0.117, 0.122, 12)
    }
  }
  // Service roof and uplink mast
  b.box(slate, [0, 1.914, 0], [8.62, 0.39, 2.12], 0.115)
  b.box(bone, [-1.4, 2.33, 0.0], [3.82, 0.64, 1.64], 0.095)
  b.box(clay, [1.81, 2.239, 0.0], [1.61, 0.61, 1.67], 0.076)
  b.cyl(steel, [-2.47, 2.4, 0.04], [-2.47, 5.25, 0.04], 0.14, 0.087, 16)
  b.cyl(carbon, [-2.47, 5.2, 0.04], [-2.47, 6.81, 0.04], 0.071, 0.03, 12)
  b.box(slate, [-2.47, 4.84, 0.04], [1.64, 0.095, 0.132])
  b.cyl(amber, [-2.47, 4.18, 0.04], [-2.47, 4.59, 0.04], 0.135, 0.13, 12)
  b.ball(mark(red, 4), [-2.47, 6.84, 0.04], 0.119, 14)
  for (let s of [-1, 1]) {
    b.cyl(steel, [-2.47 + s * 0.77, 4.5, 0.04], [-2.47 + s * 0.77, 5.81, 0.04], 0.036, 0.021, 8)
    b.cyl(carbon, [-2.47, 4.76, 0.04], [-2.47 + s * 1.1, 2.44, 0.58], 0.015, 0.015, 5)
  }
  b.cyl(carbon, [2.83, 1.96, 0.1], [2.83, 3.8, 0.1], 0.19, 0.148)
  const hub = v3(2.83, 3.45, 0.17),
    dir = v3(0.5, 0.55, 0.76).normalize()
  b.cyl(bone, hub, hub.clone().addScaledVector(dir, 0.47), 0.139, 1.052, 32, true)
  b.cyl(carbon, hub, hub.clone().addScaledVector(dir, 1.02), 0.055, 0.055, 9)
  b.ball(amber, hub.clone().addScaledVector(dir, 1.02), 0.075, 12)
  b.ring(
    steel,
    hub.clone().addScaledVector(dir, 0.47),
    1.045,
    0.042,
    new T.Quaternion().setFromUnitVectors(v3(0, 0, 1), dir),
    38
  )
  for (let i = 0; i < 6; i++) {
    b.box(carbon, [-2.47 + i * 0.389, 2.342, 0.826], [0.19, 0.37, 0.061])
  }
  serviceDeck(b, hub, dir)
  b.build(ctx.mesh({ HAB: 1 }, { side: T.DoubleSide }), g)
  return g
}

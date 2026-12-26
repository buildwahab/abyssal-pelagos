import * as T from 'three'
import { Batch, surface, glow } from './geometry.js'
import { tau, sin, cos } from './math.js'
import { buoyAt } from './habitat.js'

const foam = surface(0xe5e3c1, 0.52, 0.19),
  amber = surface(0xef5e18, 0.43, 0.24)
const blue = surface(0x263545, 0.62, 0.32),
  black = surface(0x0e171b, 0.74, 0.19),
  metal = surface(0x838d8a, 0.36, 0.73)
const signal = glow(0x62ffdd, 3.26),
  guidance = glow(0x70ecdb, 1.39),
  lens = glow(0xccfff2, 6.1)
const level = [Math.PI / 2, 0, 0]

export function makeBuoy(ctx) {
  const body = new T.Group(),
    part = new Batch()
  body.position.copy(buoyAt)
  body.rotation.y = 3.02
  ctx.scene.add(body)
  const shaft = (s, a, b, r, q = r, n = 40) => part.cyl(s, [0, a, 0], [0, b, 0], r, q, n)
  const point = (angle, r, h) => [r * cos(angle), h, r * sin(angle)]
  // Positive buoyancy collar, equipment case and a jaw for the surface lift.
  shaft(blue, -1.22, 1.16, 0.697, 0.742)
  shaft(amber, -0.84, 0.756, 0.857, 0.849)
  shaft(amber, -0.69, 0.667, 0.867, 0.866)
  shaft(black, -0.326, 0.28, 0.872)
  shaft(blue, -0.228, 0.196, 0.88)
  for (const sign of [-1, 1]) {
    const y = 0.827 * sign
    part.ring(black, [0, y, 0], 0.801, 0.189, level, 40)
    part.ring(amber, [0, y, 0], 0.833, 0.144, level, 40)
    part.ring(signal, [0, y, 0], 0.971, 0.029, level, 50)
    part.ring(metal, [0, y * 0.721, 0], 0.886, 0.036, level, 42)
    part.ring(guidance, [0, y * 0.463, 0], 0.874, 0.026, level, 40)
    shaft(metal, sign * 0.983, sign * 1.027, 0.814)
    shaft(amber, sign * 1.029, sign * 1.207, 0.762, 0.615)
  }
  for (let k = 0; k < 8; k++) {
    const a = (tau * k) / 8 + tau / 16
    part.cyl(metal, point(a, 1.042, -0.78), point(a, 1.042, 0.79), 0.033, 0.031, 8)
    for (const sign of [-1, 1]) {
      part.cyl(blue, point(a, 0.877, 0.824 * sign), point(a, 1.063, 0.82 * sign), 0.092, 0.071, 9)
      part.cyl(black, point(a, 0.757, 1.017 * sign), point(a, 0.589, 1.171 * sign), 0.038, 0.036, 8)
    }
    const band = a + tau / 16
    for (let i = 0; i < 5; i++) {
      const t = band + (i - 2) * 0.063
      part.cyl(
        k % 2 === 1 ? guidance : signal,
        point(t, 0.891, -0.192),
        point(t, 0.891, 0.137),
        0.014,
        0.013,
        5
      )
    }
  }
  part.ball(foam, [0, 1.165, 0], [0.626, 0.48, 0.621], 27)
  part.ring(blue, [0, 1.452, 0], 0.516, 0.042, level, 35)
  shaft(metal, 1.534, 1.762, 0.33, 0.287)
  shaft(lens, 1.703, 2.091, 0.245)
  shaft(blue, 2.09, 2.164, 0.323, 0.299)
  shaft(amber, 2.14, 2.38, 0.248, 0.127)
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) * tau) / 4
    part.cyl(metal, point(a, 0.29, 1.72), point(a, 0.28, 2.109), 0.021, 0.02, 7)
    part.cyl(black, point(a, 0.971, 0.891), point(a, 0.86, 1.331), 0.063, 0.055, 9)
    part.cyl(metal, point(a, 0.858, 1.331), point(a, 0.093, 2.811), 0.026, 0.026, 7)
    part.cyl(blue, point(a, 0.96, -0.91), point(a, 1.24, -1.309), 0.089, 0.069, 8)
    part.cyl(black, point(a, 1.241, -1.239), point(a, 1.288, -1.416), 0.091, 0.14, 10)
    part.cyl(signal, point(a, 1.288, -1.411), point(a, 1.289, -1.441), 0.119, 0.122, 10)
  }
  shaft(blue, 2.641, 2.981, 0.104, 0.118, 14)
  shaft(metal, 2.976, 3.046, 0.16, 0.16, 18)
  shaft(amber, 3.041, 3.309, 0.092, 0.064, 12)
  shaft(black, 2.211, 47.8, 0.047, 0.041, 9)
  for (let k = 0; k < 20; k++) {
    const y = 4.152 + 1.717 * k
    shaft(blue, y - 0.103, y + 0.151, 0.078, 0.077, 9)
    shaft(guidance, y, y + 0.088, 0.083, 0.083, 9)
  }
  // The optical module is isolated from the main flotation ring.
  shaft(metal, -1.171, -1.37, 0.452, 0.361)
  shaft(blue, -1.36, -1.61, 0.373, 0.262)
  part.ring(guidance, [0, -1.381, 0], 0.351, 0.045, level, 30)
  part.ball(black, [0, -1.57, 0], [0.262, 0.21, 0.262], 18)
  part.ring(metal, [0, -1.638, 0], 0.461, 0.041, level, 24)
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4
    part.cyl(metal, point(a, 0.427, -1.29), point(a, 0.46, -1.65), 0.021, 0.019, 6)
  }
  part.build(ctx.mesh({ BUOY: 1 }), body)
  return body
}

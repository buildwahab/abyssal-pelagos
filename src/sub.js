import * as T from 'three'
import { serviceMarkings } from './livery.js'
import { Batch, surface, glow, tint } from './geometry.js'
import { tau, v3, sin, cos } from './math.js'
const gold = surface(0xf1730d, 0.37, 0.14),
  red = surface(0xd44613, 0.36, 0.13),
  steel = surface(0x94a0a2, 0.29, 0.76),
  ink = surface(0x142026, 0.54, 0.12),
  graphite = surface(0x374047, 0.36, 0.58),
  rubber = surface(0x121719, 0.72, 0.09),
  cream = surface(0xbfc0b6, 0.42, 0.2),
  glass = surface(0x093646, 0.08, 0.85, 0.21)
const signal = glow(0xff6725, 5),
  cool = glow(0x88edff, 3.8),
  bright = glow(0xe3fcff, 14)

// Each blade has a swept tip, a curved chord and a pitch that drops toward
// the rim. The hollow duct stays fixed while the rotor turns inside it.
function rotor(hand) {
  const fan = new Batch()
  const blade = surface(0x4d6569, 0.27, 0.62),
    rim = surface(0xc0ddda, 0.21, 0.62, 0.12)
  for (let i = 0; i < 7; i++) {
    fan.grid(
      10,
      8,
      (t, v) => {
        const u = v * tau,
          q = cos(u),
          h = sin(u)
        const width = 0.071 * (0.65 + 0.52 * sin(t * 2.3)) * Math.sqrt(1 - t * t * t)
        const r = 0.086 + 0.26 * t + 0.007 * q
        const a = ((i + 0.19) * tau) / 7 + hand * (0.31 * t * t - 0.1 * t + (q * width) / r)
        const z = 0.028 * (1 - t) + width * (q * (0.93 - 0.53 * t) + h * 0.144 + 0.18 * (1 - q * q))
        const coat = tint(blade, rim, 0.19 * t + 0.44 * Math.pow(Math.abs(q), 3) + 0.3 * t ** 8)
        fan.point(r * cos(a), r * sin(a), z, coat)
      },
      hand > 0
    )
  }
  fan.cyl(graphite, [0, 0, -0.07], [0, 0, 0.04], 0.114, 0.105, 24)
  return fan
}
export function buildSub(ctx) {
  const marked = (s, id) => [...s.slice(0, 6), id]
  ctx.uniforms.uLivery = { value: serviceMarkings() }
  const sub = new T.Group()
  ctx.scene.add(sub)
  const b = new Batch()
  // Pressure vessel and flotation shell
  b.cyl(graphite, [0, 0, -1.09], [0, 0, 1.14], 0.873, 0.79, 48)
  b.ball(marked(cream, 4), [0, 0, 0.97], [0.802, 0.802, 0.84], 48)
  b.ball(marked(glass, 5), [0, 0.02, -1.01], [0.864, 0.86, 0.99], 56)
  b.cyl(cream, [0, 0, -0.99], [0, 0, 0.97], 0.903, 0.827, 48)
  b.cyl(gold, [0, 0, -0.91], [0, 0, 0.47], 0.923, 0.878, 48)
  for (const [z, r, m] of [
    [-1.06, 0.871, ink],
    [-0.99, 0.888, steel],
    [-0.88, 0.908, gold],
    [0.47, 0.865, graphite],
    [0.62, 0.846, red],
    [1.02, 0.802, graphite],
    [1.23, 0.754, steel],
  ]) {
    b.ring(m, [0, 0, z], r, 0.041, undefined, 64)
  }
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18
    b.ball(steel, [0.889 * cos(a), 0.889 * sin(a), -1.106], 0.035, 8)
  }
  b.box(ink, [0, -0.55, 0.14], [1.92, 0.5, 2.71], 0.15)
  b.box(graphite, [0, -0.85, -0.26], [1.76, 0.18, 2.65], 0.065)
  b.box(gold, [0, -0.68, -0.15], [1.9, 0.26, 2.79], 0.075)
  b.box(ink, [0, 0.68, 0.16], [1.35, 0.43, 1.98], 0.16)
  b.box(marked(gold, 3), [0, 0.8, 0.14], [1.39, 0.38, 2.0], 0.148)
  b.box(cream, [0, 0.955, 0.12], [1.214, 0.11, 1.54], 0.052)
  b.cyl(ink, [0, 0.94, -0.24], [0, 1.04, -0.24], 0.48, 0.44, 48)
  b.cyl(gold, [0, 1.03, -0.24], [0, 1.128, -0.24], 0.437, 0.421, 48)
  b.cyl(steel, [0, 1.12, -0.24], [0, 1.139, -0.24], 0.344, 0.344, 32)
  b.cyl(ink, [0, 1.134, -0.24], [0, 1.14, -0.24], 0.326, 0.326, 32)
  b.ring(steel, [0, 1.169, -0.24], 0.171, 0.02, [Math.PI / 2, 0, 0], 24)
  for (let i = 0; i < 6; i++) {
    const t = (tau * i) / 6
    b.cyl(steel, [0, 1.16, -0.24], [cos(t) * 0.18, 1.17, -0.24 + sin(t) * 0.18], 0.014, 0.014, 6)
  }
  // Instrument rack
  // Hydraulic lift eyes, roof ribs and quick-release clips
  for (let s of [-1, 1]) {
    for (let z of [-0.633, 0.819]) {
      b.box(graphite, [s * 0.556, 0.997, z], [0.16, 0.092, 0.208], 0.044)
      b.ring(steel, [s * 0.551, 1.061, z], 0.058, 0.021, [0, Math.PI / 2, 0], 18, 6)
      b.box(ink, [s * 0.689, 0.803, z], [0.035, 0.183, 0.063], 0.012)
      b.box(steel, [s * 0.71, 0.803, z], [0.029, 0.106, 0.058], 0.012)
    }
    for (let j = 0; j < 6; j++) {
      b.box(graphite, [s * 0.523, 1.015, -0.37 + j * 0.138], [0.123, 0.012, 0.063])
    }
  }
  b.box(ink, [0, 1.071, 0.647], [0.89, 0.13, 0.43], 0.042)
  b.cyl(ink, [0.24, 1.07, 0.65], [0.24, 1.42, 0.65], 0.097, 0.084)
  b.cyl(marked(signal, 6), [0.24, 1.31, 0.65], [0.24, 1.415, 0.65], 0.089, 0.089)
  b.cyl(steel, [0.24, 1.295, 0.65], [0.24, 1.311, 0.65], 0.092)
  b.cyl(steel, [0.24, 1.413, 0.65], [0.24, 1.44, 0.65], 0.091)
  b.cyl(graphite, [-0.24, 1.08, 0.65], [-0.24, 1.84, 0.71], 0.036, 0.021, 10)
  b.ball(cream, [-0.24, 1.85, 0.71], [0.054, 0.122, 0.054], 12)
  b.cyl(ink, [-0.37, 1.08, 0.65], [-0.37, 1.59, 0.69], 0.018, 0.009, 8)
  // Aft circular maintenance door
  for (let j = 0; j < 8; j++) {
    const a = ((j + 0.5) * tau) / 8
    const p = [cos(a) * 0.609, sin(a) * 0.609, 1.4]
    b.box(graphite, p, [0.115, 0.079, 0.34], 0.021, [0, 0, a])
    b.cyl(steel, [p[0], p[1], 1.54], [p[0], p[1], 1.583], 0.035, 0.035, 6)
  }
  b.cyl(ink, [0, 0, 1.42], [0, 0, 1.76], 0.601, 0.477, 40)
  b.ring(steel, [0, 0, 1.75], 0.45, 0.046, undefined, 40)
  b.cyl(gold, [0, 0, 1.74], [0, 0, 1.8], 0.421, 0.416, 48)
  // The heat exchanger is recessed behind angled titanium louvers. A thin
  // shoulder picks up the blue light from the propeller ducts.
  b.cyl(ink, [0, 0, 1.79], [0, 0, 1.819], 0.338, 0.338, 40)
  b.ring(graphite, [0, 0, 1.815], 0.32, 0.024, undefined, 48)
  b.ring(surface(0x799ca1, 0.27, 0.71, 0.07), [0, 0, 1.836], 0.318, 0.008, undefined, 48, 6)
  const vane = surface(0x5d747e, 0.3, 0.59, 0.068)
  for (let i = -3; i <= 3; i++) {
    const y = i * 0.075
    const width = 2 * Math.sqrt(0.291 ** 2 - y * y)
    b.box(vane, [0, y, 1.846], [width, 0.019, 0.06], 0, [-0.49, 0, 0])
    b.box(steel, [0, y + 0.014, 1.87], [width, 0.008, 0.012])
  }
  for (const s of [-1, 1]) {
    b.box(graphite, [s * 0.168, 0, 1.863], [0.015, 0.49, 0.037])
    for (const e of [-1, 1])
      b.cyl(steel, [s * 0.168, e * 0.233, 1.88], [s * 0.168, e * 0.233, 1.894], 0.017, 0.017, 6)
  }
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    b.ball(steel, [cos(a) * 0.384, sin(a) * 0.384, 1.796], 0.024, 8)
  }
  const propellers = []
  for (const side of [-1, 1]) {
    const s = side
    // Skids, external roll cage, battery banks
    b.pipe(
      steel,
      [
        [s * 0.72, -0.87, 1.31],
        [s * 0.72, -1.085, 1.14],
        [s * 0.72, -1.13, 0.63],
        [s * 0.72, -1.13, -1.13],
        [s * 0.72, -1.1, -1.54],
        [s * 0.72, -0.83, -1.79],
      ],
      0.065,
      30,
      8
    )
    b.box(rubber, [s * 0.72, -1.16, -0.19], [0.2, 0.077, 2.93], 0.025)
    for (let z of [-1.08, 0.69]) b.cyl(graphite, [s * 0.73, -0.67, z], [s * 0.73, -1.14, z], 0.069, 0.069, 8)
    b.pipe(
      graphite,
      [
        [s * 0.5, 0.82, -0.98],
        [s * 0.784, 0.65, -0.85],
        [s * 0.94, 0.42, -0.43],
        [s * 0.94, 0.42, 0.84],
        [s * 0.73, 0.47, 1.33],
        [s * 0.37, 0.45, 1.64],
      ],
      0.044,
      27,
      8
    )
    b.cyl(ink, [s * 0.65, 0.22, -0.35], [s * 0.98, 0.16, 1.04], 0.233, 0.222)
    b.cyl(steel, [s * 0.96, -0.47, -0.79], [s * 0.96, -0.47, 1.1], 0.167)
    for (let z of [-0.59, 0.93]) b.ring(ink, [s * 0.96, -0.47, z], 0.165, 0.031, undefined, 20)
    // Main duct and pad-mounted brushless motor
    const x = s * 1.14,
      y = -0.03
    b.pipe(
      rubber,
      [
        [s * 0.323, 0.72, 1.092],
        [s * 0.508, 0.64, 1.422],
        [s * 0.73, 0.45, 1.58],
        [s * 0.832, 0.21, 1.524],
        [s * 0.86, -0.49, 1.37],
        [s * 0.78, -0.621, 1.126],
      ],
      0.046,
      27,
      8
    )
    b.pipe(
      gold,
      [
        [s * 0.487, 0.61, 1.024],
        [s * 0.563, 0.564, 1.4],
        [s * 0.684, 0.371, 1.579],
        [s * 0.69, -0.164, 1.625],
        [s * 0.734, -0.55, 1.369],
      ],
      0.023,
      23,
      7
    )
    b.pipe(
      steel,
      [
        [s * 0.402, -0.65, 1.144],
        [s * 0.603, -0.48, 1.53],
        [s * 0.766, 0.091, 1.67],
        [s * 0.81, 0.32, 1.62],
        [s * 0.895, 0.383, 1.25],
      ],
      0.023,
      22,
      6
    )
    b.box(graphite, [s * 0.885, -0.037, 0.68], [0.831, 0.57, 1.02], 0.102)
    b.cyl(ink, [x, y, -0.035], [x, y, 1.506], 0.331, 0.394, 36)
    b.cyl(marked(gold, 2), [x, y, 0.075], [x, y, 1.327], 0.402, 0.421, 40)
    b.cyl(red, [x, y, 1.18], [x, y, 1.34], 0.427, 0.431, 40)
    b.ring(graphite, [x, y, 0.23], 0.405, 0.011, undefined, 36)
    b.ring(steel, [x, y, 1.121], 0.421, 0.015, undefined, 36)
    for (let j = 0; j < 12; j++) {
      const a = (tau * j) / 12
      b.cyl(
        ink,
        [x + 0.411 * cos(a), y + 0.411 * sin(a), 1.464],
        [x + 0.411 * cos(a), y + 0.411 * sin(a), 1.551],
        0.022,
        0.022,
        7
      )
      b.cyl(
        steel,
        [x + 0.413 * cos(a), y + 0.413 * sin(a), 1.549],
        [x + 0.413 * cos(a), y + 0.413 * sin(a), 1.563],
        0.015,
        0.015,
        6
      )
    }
    b.ring(graphite, [x, y, 0.144], 0.381, 0.034, undefined, 40)
    b.ring(gold, [x, y, 1.414], 0.406, 0.061, undefined, 40)
    b.ring(steel, [x, y, 1.497], 0.407, 0.046, undefined, 48)
    b.ring(glow(0x53e5f4, 2.9), [x, y, 1.518], 0.361, 0.011, undefined, 48)
    b.cyl(graphite, [x, y, 1.49], [x, y, 1.63], 0.127, 0.098, 28)
    b.ball(steel, [x, y, 1.619], [0.102, 0.102, 0.06], 20)
    b.cyl(graphite, [x, y, 1.666], [x, y, 1.692], 0.048, 0.032, 6)
    b.ring(cream, [x, y, 1.646], 0.073, 0.006, undefined, 16, 5)
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) * tau) / 4
      b.cyl(graphite, [x, y, 1.622], [x + 0.4 * cos(a), y + 0.4 * sin(a), 1.535], 0.029, 0.023, 8)
    }
    const motor = rotor(s).build(ctx.paint, sub, true)
    motor.position.set(x, y, 1.497)
    propellers.push(motor)
    b.box(ink, [x, 0.351, 0.75], [0.32, 0.122, 0.82], 0.048)
    b.box(s < 0 ? signal : cool, [x, 0.411, 0.75], [0.139, 0.02, 0.517], 0.008)
    // Inspection lamps on articulated struts
    const lampX = s * 1.013
    b.cyl(steel, [s * 0.77, 0.09, -0.59], [lampX, 0.134, -1.003], 0.086)
    b.cyl(ink, [lampX, 0.165, -0.89], [lampX, 0.165, -1.408], 0.145, 0.215)
    b.cyl(gold, [lampX, 0.165, -1.16], [lampX, 0.165, -1.34], 0.195, 0.222)
    b.cyl(bright, [lampX, 0.165, -1.405], [lampX, 0.165, -1.429], 0.179)
    b.ring(steel, [lampX, 0.165, -1.42], 0.2, 0.021, undefined, 28)
    b.cyl(steel, [s * 0.781, 0.18, -1.033], [s * 1.071, 0.32, -1.139], 0.032, 0.032, 8)
    b.pipe(
      ink,
      [
        [s * 0.721, 0.65, -0.61],
        [s * 0.941, 0.38, -0.706],
        [s * 1.178, 0.23, -0.805],
        [s * 1.167, 0.171, -1.14],
      ],
      0.032,
      16,
      7
    )
    b.cyl(cream, [s * 0.97, -0.642, -0.456], [s * 0.97, -0.648, 0.98], 0.079, 0.074, 14)
    for (let z of [-0.4, 0.14, 0.87]) {
      b.box(graphite, [s * 0.979, -0.628, z], [0.192, 0.189, 0.047], 0.015)
    }
    b.box(ink, [s * 0.669, -0.583, -1.455], [0.389, 0.25, 0.423], 0.045)
    b.box(cool, [s * 0.669, -0.57, -1.671], [0.229, 0.066, 0.042], 0.019)
  }
  const hull = b.build(ctx.paint, sub)
  return { sub, hull, propellers }
}

// Local directional occlusion map. The pressure frame is rigid, so it is baked
// once and follows the instrument assembly without a per-frame shadow pass.
export function bakeHull(ctx, hull) {
  const renderer = ctx.renderer
  const size = 1024
  const target = (ctx.hullShadow ??= new T.WebGLRenderTarget(size, size))
  target.depthTexture ??= new T.DepthTexture(size, size, T.UnsignedIntType)
  const cam = new T.OrthographicCamera(-2.68, 2.68, 2.68, -2.68, 0.1, 12)
  cam.position.set(2.68, 5.04, -2.25)
  cam.lookAt(0, 0, 0)
  cam.updateMatrixWorld()
  const scene = new T.Scene(),
    material = new T.MeshDepthMaterial({ side: T.DoubleSide })
  scene.add(new T.Mesh(hull.geometry, material))
  renderer.setRenderTarget(target)
  renderer.clear()
  renderer.render(scene, cam)
  renderer.setRenderTarget(null)
  material.dispose()
  ctx.uniforms.uShellOcc = { value: target.depthTexture }
  ctx.uniforms.uShellSun = {
    value: new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
  }
}

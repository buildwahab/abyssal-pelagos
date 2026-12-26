import { clamp, lerp, step, v3 } from './math.js'
import { bottom } from './trench.js'
import { stationAt, springAt, buoyAt } from './habitat.js'

const platform = v3(-1.75, 2.73, -12.33)
const dish = v3(-5.82, 6.22, -13.17),
  mast = v3(-11.22, 6.65, -16.1)

// Approach the next signal on a tangent when the direct bearing crosses
// the lab's outer service deck. The pilot retains throttle and depth control.
export function flueApproach(p, bearing) {
  if (p.y > 7.9 || p.x > 3.31 || p.z < platform.z) return bearing
  const dx = platform.x - p.x,
    dz = p.z - platform.z
  const sector = Math.asin(Math.min(1, 5.04 / Math.hypot(dx, dz)))
  const along = Math.atan2(dx, dz)
  return Math.max(bearing, along + sector)
}

// Highest exposed surface of the generated rock meshes. Build an XZ elevation
// field once, then use bounded-time queries for both the pilot and camera.
export function terrainField(scene, material) {
  const x0 = -25,
    z0 = -54,
    s = 0.25,
    w = 201,
    h = 385
  const grid = new Float32Array(w * h).fill(-100)
  for (const mesh of scene.children) {
    if (mesh.material !== material) continue
    const geo = mesh.geometry,
      idx = geo.index.array,
      p = geo.attributes.position.array
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k] * 3,
        b = idx[k + 1] * 3,
        c = idx[k + 2] * 3
      const ax = (p[a] - x0) / s,
        az = (p[a + 2] - z0) / s,
        bx = (p[b] - x0) / s,
        bz = (p[b + 2] - z0) / s,
        cx = (p[c] - x0) / s,
        cz = (p[c + 2] - z0) / s
      const X0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
        X1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)))
      const Z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))),
        Z1 = Math.min(h - 1, Math.floor(Math.max(az, bz, cz)))
      if (X0 > X1 || Z0 > Z1) continue
      const det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az)
      if (Math.abs(det) < 1e-7) continue
      const dx = bx - ax,
        dz = bz - az,
        ex = cx - ax,
        ez = cz - az
      for (let z = Z0; z <= Z1; z++)
        for (let x = X0; x <= X1; x++) {
          const u = ((x - ax) * ez - (z - az) * ex) / det
          const v = ((z - az) * dx - (x - ax) * dz) / det
          if (u < 0 || v < 0 || u + v > 1) continue
          grid[x + z * w] = Math.max(grid[x + z * w], p[a + 1] * (1 - u - v) + u * p[b + 1] + v * p[c + 1])
        }
    }
  }
  function at(x, z) {
    const u = clamp((x - x0) / s, 0, w - 1.0001),
      v = clamp((z - z0) / s, 0, h - 1.0001)
    const i = Math.floor(u),
      j = Math.floor(v),
      k = i + w * j,
      fx = u - i,
      fz = v - j
    const y = lerp(lerp(grid[k], grid[k + 1], fx), lerp(grid[k + w], grid[k + w + 1], fx), fz)
    return y < -12 ? bottom(x, z) : y
  }
  function floor(x, z) {
    let m = at(x, z) + 1.43
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1.26],
      [0, -1.26],
      [0.85, 0.85],
      [0.85, -0.85],
      [-0.85, -0.85],
      [-0.85, 0.85],
    ])
      m = Math.max(m, at(x + a, z + b) + 1.09)
    return m
  }
  // Segments in the local frame of the lab, chimneys and medusa bell.
  const offset = v3(),
    apart = v3(),
    nearest = v3()
  function repel(p, origin, radius, reach) {
    apart.copy(p).sub(origin)
    if (reach !== undefined) apart.y = Math.max(0, p.y - reach)
    const dist = apart.length()
    if (dist < radius && dist > 0) p.addScaledVector(apart, (radius - dist) / dist)
  }
  function solids(p, jelly, radius, camera = false) {
    offset.set(-0.943, 0.0, -0.333)
    const along = clamp((p.x - stationAt.x) * offset.x + (p.z - stationAt.z) * offset.z, -5.69, 5.69)
    const y = stationAt.y - along * 0.153
    nearest.set(stationAt.x + offset.x * along, y, stationAt.z + offset.z * along)
    repel(p, nearest, 3.09 + radius, y)
    repel(p, platform, 2.58 + radius, platform.y)
    // Bound the tall, narrow mast and its crossarm with a capped column.
    // A sphere here would pin a rising vehicle against the west wall.
    repel(p, mast, 1.05 + radius, 7.65)
    repel(p, dish, 1.49 + radius)
    repel(p, springAt, 3.53 + radius, 2.32)
    repel(p, buoyAt, 1.31 + radius)
    if (camera) return
    apart.copy(p).sub(jelly)
    apart.y *= 1.49
    const bell = apart.length()
    if (bell < 3.62 + radius && bell > 0) {
      apart.y /= 1.49
      p.addScaledVector(apart, (3.62 + radius - bell) / bell)
    }
  }
  function constrain(p, previous, dt, jelly) {
    p.x = clamp(p.x, -14.25, 14.25)
    p.z = clamp(p.z, -39, 29)
    solids(p, jelly, 1.93)
    let min = floor(p.x, p.z)
    // A steep face should stop the vehicle. On a monotone slope the ballast
    // controller keeps a little clearance, instead of snapping up through rock.
    const limit = previous.y + 0.033 + dt * 2.9
    if (min > limit) {
      const xOnly = floor(p.x, previous.z),
        zOnly = floor(previous.x, p.z)
      if (xOnly < limit && xOnly < zOnly) p.z = previous.z
      else if (zOnly < limit) p.x = previous.x
      else {
        p.x = previous.x
        p.z = previous.z
        p.y += dt * 2.03
      }
      min = floor(p.x, p.z)
    }
    p.y = clamp(p.y, min, 14.7)
  }
  const probe = v3(),
    local = v3()
  function boom(target, eye, jelly) {
    // Feather the clearance around the camera ray. A hard first-hit test alone
    // can pop the camera several metres when a turn grazes a thin obstruction.
    let amount = 1
    for (let i = 1; i <= 32; i++) {
      const t = i / 32
      if (t - 0.058 > amount) break
      const soft = 2.61 * t
      probe.lerpVectors(target, eye, t)
      local.copy(probe)
      solids(local, jelly, 0.23 + soft, true)
      const hard = at(probe.x, probe.z) + 0.42 - probe.y
      const risk = Math.max(local.distanceTo(probe), hard + soft)
      const zoom = step(0.0, soft, risk)
      amount = Math.min(amount, lerp(1, Math.max(0.248, t - 0.058), zoom))
    }
    return amount
  }
  return { floor, at, constrain, boom, grid, w, h, s }
}

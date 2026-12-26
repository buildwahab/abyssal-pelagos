import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { v3, lerp, cos, sin, tau } from './math.js'
export const Y = v3(0, 1, 0),
  Z = v3(0, 0, 1)
const identity = new T.Quaternion(),
  m = new T.Matrix4(),
  nm = new T.Matrix3(),
  p = v3(),
  n = v3()
const vec = (a) => (a?.isVector3 ? a : v3(...a))
const quat = (a) => (a?.isQuaternion ? a : new T.Quaternion().setFromEuler(new T.Euler(...a)))
export function surface(hex, rough = 0.6, metal = 0.08, light = 0, ao = 1) {
  const col = hex.isColor ? hex : new T.Color(hex)
  return [col.r, col.g, col.b, rough, metal, light, ao]
}
export function glow(hex, light = 2) {
  return surface(hex, 0.55, 0.04, light)
}
export function tint(a, b, t) {
  return a.map((x, i) => lerp(x, b[i], t))
}
const cache = new Map()
function memo(key, fn) {
  if (!cache.has(key)) cache.set(key, fn())
  return cache.get(key)
}

// Subsample an existing parametric lattice. The end rows, surface normals
// and packed material data remain shared with the detailed mesh. A tube
// wraps at its first vertex. An ordinary grid includes its last column.
function sparseGrid(index, start, u, v, flip = false, tube = false) {
  const cols = tube ? 3 : Math.min(u, Math.max(4, Math.ceil(u * 0.48)))
  const rows = Math.min(v, Math.max(2, Math.ceil(v * (tube ? 0.63 : 0.48))))
  const stride = tube ? u : u + 1
  for (let j = 0; j < rows; j++) {
    const row = start + Math.round((j * v) / rows) * stride
    const next = start + Math.round(((j + 1) * v) / rows) * stride
    for (let i = 0; i < cols; i++) {
      const x = Math.round((i * u) / cols),
        y = tube && i === cols - 1 ? 0 : Math.round(((i + 1) * u) / cols)
      const a = row + x,
        b = row + y,
        c = next + y,
        d = next + x
      if (flip) index.push(a, d, b, d, c, b)
      else index.push(a, b, d, b, c, d)
    }
  }
}
// All rigid components in a part share a single indexed mesh and draw call.
// "finish" is roughness, metallic fraction, emitted radiance, ambient occlusion.
export class Batch {
  constructor(sparse = false) {
    this.pos = []
    this.norm = []
    this.cols = []
    this.mat = []
    this.idx = []
    this.sparse = sparse ? [] : null
  }
  site(x, z) {
    this.sites ??= []
    this.sites.push({ start: this.pos.length / 3, x, z })
  }
  point(x, y, z, s, nx = 0, ny = 0, nz = 0) {
    this.pos.push(x, y, z)
    this.norm.push(nx, ny, nz)
    this.cols.push(s[0], s[1], s[2])
    this.mat.push(s[3], s[4], s[5], s[6])
  }
  tri(a, b, c) {
    this.idx.push(a, b, c)
  }
  quad(a, b, c, d) {
    this.idx.push(a, b, d, b, c, d)
  }
  grid(u, v, fn, flip = false) {
    const start = this.pos.length / 3
    for (let j = 0; j <= v; j++)
      for (let i = 0; i <= u; i++) {
        fn(i / u, j / v, i, j)
        if (i < u && j < v) {
          const a = start + i + j * (u + 1)
          if (flip) this.quad(a, a + u + 1, a + u + 2, a + 1)
          else this.quad(a, a + 1, a + u + 2, a + u + 1)
        }
      }
    if (this.sparse) sparseGrid(this.sparse, start, u, v, flip)
  }
  add(geo, s, position, scale = [1, 1, 1], rot = identity) {
    const offset = this.idx.length
    const start = this.pos.length / 3,
      { position: xyz, normal } = geo.attributes
    m.compose(vec(position), quat(rot), vec(scale))
    nm.getNormalMatrix(m)
    for (let i = 0; i < xyz.count; i++) {
      p.fromBufferAttribute(xyz, i).applyMatrix4(m)
      n.fromBufferAttribute(normal, i).applyNormalMatrix(nm)
      this.point(p.x, p.y, p.z, s, n.x, n.y, n.z)
    }
    if (geo.index) for (const k of geo.index.array) this.idx.push(k + start)
    else for (let i = 0; i < xyz.count; i++) this.idx.push(start + i)
    if (this.sparse && !(geo.type === 'SphereGeometry' && xyz.count <= 40)) {
      for (let k = offset; k < this.idx.length; k++) this.sparse.push(this.idx[k])
    }
  }
  box(s, position, size, bevel = 0, rot = identity) {
    if (!bevel)
      this.add(
        memo('cube', () => new T.BoxGeometry()),
        s,
        position,
        size,
        rot
      )
    else
      this.add(
        memo('round' + size + ':' + bevel, () => new RoundedBoxGeometry(...size, bevel > 0.068 ? 2 : 1, bevel)),
        s,
        position,
        undefined,
        rot
      )
  }
  ball(s, position, r, seg = 24, rot = identity) {
    this.add(
      memo('ball' + seg, () => new T.SphereGeometry(1, seg, Math.max(4, seg >> 1))),
      s,
      position,
      typeof r === 'number' ? [r, r, r] : r,
      rot
    )
  }
  cyl(s, a, b, r0, r1 = r0, seg = 24, open = false) {
    a = vec(a)
    b = vec(b)
    const d = b.clone().sub(a),
      h = d.length(),
      mid = a.clone().lerp(b, 0.5)
    const rot = new T.Quaternion().setFromUnitVectors(Y, d.normalize())
    const rad = Math.max(r0, r1)
    this.add(
      memo(
        [r0 / rad, r1 / rad, seg, open].join('_'),
        () => new T.CylinderGeometry(r1 / rad, r0 / rad, 1, seg, 1, open)
      ),
      s,
      mid,
      [rad, h, rad],
      rot
    )
  }
  ring(s, position, radius, r, rot = identity, seg = 48, sides = 8) {
    this.add(
      memo('ring' + [r / radius, seg, sides], () => new T.TorusGeometry(1, r / radius, sides, seg)),
      s,
      position,
      [radius, radius, radius],
      rot
    )
  }
  pipe(s, points, r, segments = 16, sides = 6, closed = false) {
    const curve = new T.CatmullRomCurve3(points.map(vec), closed)
    this.add(new T.TubeGeometry(curve, segments, r, sides, closed), s, [0, 0, 0])
  }
  // Tube with variable width, color and a parallel-transported frame.
  stem(samples, sides = 6, fine = false) {
    let prev
    const first = this.pos.length / 3
    for (let j = 0; j < samples.length; j++) {
      const [point, r, s] = samples[j]
      const dir = samples[Math.min(j + 1, samples.length - 1)][0]
        .clone()
        .sub(samples[Math.max(0, j - 1)][0])
        .normalize()
      const x = (prev || (Math.abs(dir.y) > 0.8 ? Z : Y)).clone()
      x.addScaledVector(dir, -x.dot(dir)).normalize()
      prev = x
      const y = dir.clone().cross(x)
      for (let k = 0; k < sides; k++) {
        const angle = (tau * k) / sides
        const a = cos(angle),
          b = sin(angle),
          nx = x.x * a + y.x * b,
          ny = x.y * a + y.y * b,
          nz = x.z * a + y.z * b
        this.point(point.x + nx * r, point.y + ny * r, point.z + nz * r, s, nx, ny, nz)
        if (j > 0) {
          const m = first + (j - 1) * sides + k,
            o = first + (j - 1) * sides + ((k + 1) % sides)
          this.quad(m, o, o + sides, m + sides)
        }
      }
    }
    if (this.sparse && !fine) sparseGrid(this.sparse, first, sides, samples.length - 1, false, true)
  }
  geometry(calc = false) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.norm, 3))
    g.setAttribute('albedo', new T.Float32BufferAttribute(this.cols, 3))
    g.setAttribute('finish', new T.Float32BufferAttribute(this.mat, 4))
    g.setIndex(this.idx)
    if (this.sparse) g.userData.sparse = g.index.array.constructor.from(this.sparse)
    if (this.sites) g.userData.sites = this.sites
    if (calc) g.computeVertexNormals()
    return g
  }
  build(material, parent, calc = false) {
    const obj = new T.Mesh(this.geometry(calc), material)
    if (parent) parent.add(obj)
    return obj
  }
}

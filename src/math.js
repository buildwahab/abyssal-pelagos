import * as T from 'three'
export const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const tau = Math.PI * 2
export const { sin, cos, sqrt, pow, exp, abs } = Math
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (t) => t * t * (3 - 2 * t)
export const step = (a, b, x) => smooth(clamp((x - a) / (b - a)))
export const damp = (f, dt) => 1 - exp(-f * dt)
export function random(seed = 4489) {
  return (a = 0, b = 1) => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return a + ((b - a) * ((t ^ (t >>> 14)) >>> 0)) / 4294967296
  }
}
const rng = random(1242)
const tab = Float32Array.from({ length: 65536 }, () => rng(-1, 1))
export function noise(x, z, mask = 255) {
  const a = Math.floor(x),
    b = Math.floor(z)
  const u = smooth(x - a),
    v = smooth(z - b)
  const i = a & mask,
    j = (a + 1) & mask,
    k = (b & mask) << 8,
    l = ((b + 1) & mask) << 8
  return lerp(lerp(tab[i + k], tab[j + k], u), lerp(tab[i + l], tab[j + l], u), v)
}
export function fbm(x, z, n = 5) {
  let f = 0,
    w = 0.55
  for (let i = 0; i < n; i++) {
    f += noise(x, z) * w
    w *= 0.52
    ;[x, z] = [1.67 * x - 1.22 * z + 5, 1.22 * x + 1.67 * z + 2.4]
  }
  return f
}
export function roughMap(size = 512) {
  // Seamless multifrequency height, slope and wave-interference map
  const vals = new Float32Array(size * size)
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = x + y * size,
        u = x / size,
        v = y / size
      let h = 0,
        c = 0
      for (let j = 0; j < 7; j++) {
        const k = 4 << j,
          q = noise(u * k, v * k, k - 1)
        h += q * pow(0.71, j)
        if (j < 4) c += q * pow(0.58, j)
      }
      vals[i] = h
      data[i * 4] = clamp(0.5 + 0.215 * h) * 255
      data[i * 4 + 3] = clamp(0.05 + 0.95 * exp(-11 * abs(c))) * 255
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = x + y * size
      const dx = vals[((x + 1) % size) + y * size] - vals[((x + size - 1) % size) + y * size]
      const dy = vals[x + ((y + 1) % size) * size] - vals[x + ((y + size - 1) % size) * size]
      data[4 * i + 1] = clamp(0.5 + 1.1 * dx) * 255
      data[4 * i + 2] = clamp(0.5 + 1.1 * dy) * 255
    }
  const t = new T.DataTexture(data, size, size)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

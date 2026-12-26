// Synthesise a tileable mineral map from scratch. RG store tangent slopes,
// B stores grain, crack and pore occlusion, A is the weathering mask.
// No imagery or textures are read here.
import { writeFile } from 'node:fs/promises'
const { floor, exp, abs, sin, cos, PI, sqrt, max, min } = Math
let seed = 132763
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const n = 512,
  mask = n - 1
const random = Float32Array.from({ length: n * n }, rand)
const wrap = (x, m) => ((x % m) + m) % m
const at = (x, y, w, h, offset = 0) =>
  random[((wrap(x, w) + offset) & mask) + n * ((wrap(y, h) + offset) & mask)]
const mix = (a, b, t) => a + (b - a) * t
const clamp = (x) => max(0, min(1, x))
const smooth = (t) => t * t * (3 - 2 * t)
const step = (a, b, x) => smooth(clamp((x - a) / (b - a)))
function noise(x, y, w, h = w, k = 0) {
  x *= w
  y *= h
  const ix = floor(x),
    iy = floor(y)
  const u = smooth(x - ix),
    v = smooth(y - iy)
  return (
    2 *
      mix(
        mix(at(ix, iy, w, h, k), at(ix + 1, iy, w, h, k), u),
        mix(at(ix, iy + 1, w, h, k), at(ix + 1, iy + 1, w, h, k), u),
        v
      ) -
    1
  )
}
function fractal(x, y, f, k, count = 6) {
  let a = 0.55,
    total = 0
  for (let i = 0; i < count; i++, f *= 2) {
    total += a * noise(x, y, f, f, k + 37 * i)
    a *= 0.54
  }
  return total
}
function cells(x, y, w, h) {
  x *= w
  y *= h
  const X = floor(x),
    Y = floor(y)
  let f = 10,
    g = 10,
    tag = 0
  for (let j = Y - 1; j <= Y + 1; j++)
    for (let i = X - 1; i <= X + 1; i++) {
      const a = i + 0.021 + 0.958 * at(i, j, w, h, 77) - x
      const b = j + 0.031 + 0.938 * at(i, j, w, h, 153) - y
      const d = a * a + b * b
      if (d < f) {
        g = f
        f = d
        tag = at(i, j, w, h, 217)
      } else g = min(g, d)
    }
  return [sqrt(f), sqrt(g) - sqrt(f), tag]
}
const height = new Float32Array(n * n),
  color = new Float32Array(n * n),
  weather = new Float32Array(n * n)
for (let j = 0; j < n; j++)
  for (let i = 0; i < n; i++) {
    const x = i / n,
      y = j / n
    const index = i + j * n
    const f = fractal(x, y, 4, 31),
      g = fractal(x, y, 7, 94),
      grain = fractal(x, y, 40, 164, 4)
    const u = x + 0.071 * f + 0.009 * grain,
      v = y + 0.057 * g + 0.013 * f
    const [d1, s1, t1] = cells(u, v, 6, 8)
    const [d2, s2, t2] = cells(u, v, 17, 24)
    const vein = step(0.055, 0.004, s1) * (0.28 + 0.72 * t1)
    const crack = step(0.093, 0.014, s2) * (0.43 + 0.57 * t2)
    const [df, sf, tf] = cells(x + 0.006 * g, y + 0.003 * grain, 106, 106)
    const pit = step(0.349, 0.092, df) * step(0.37, 0.81, tf)
    const rim = step(0.14, 0.007, abs(df - 0.34)) * step(0.58, 0.91, tf)
    const ridge = sin(PI * 2 * (19 * v + u * 3 + 0.37 * g + 0.13 * grain))
    const sharp = step(0.18, 0.85, ridge) * step(-0.53, 0.55, f + 0.23 * g)
    const lichen = step(0.06, 0.58, 0.73 * g + 0.37 * f + 0.33 * grain + 0.28 * tf - 0.21)
    const fleck = 0.47 * rand() + 0.53 * noise(x, y, 166, 166, 332)
    const bed = fractal(u, v, 5, 235, 6)
    height[index] =
      0.22 * bed +
      0.099 * f -
      0.055 * vein -
      0.026 * crack +
      0.0094 * grain +
      0.011 * sharp +
      0.0089 * (rim * 0.78 - pit * 2.3) +
      0.0031 * fleck +
      0.012 * t1
    color[index] =
      0.56 +
      0.13 * f +
      0.17 * bed +
      0.11 * grain +
      0.11 * fleck +
      0.061 * sharp +
      0.15 * rim +
      0.2 * lichen -
      0.33 * vein -
      0.14 * crack -
      0.356 * pit
    weather[index] = clamp(
      0.46 + 0.39 * grain + 0.34 * f + 0.21 * g - 0.17 * crack + 0.48 * lichen + 0.16 * sharp
    )
  }
const raw = Buffer.alloc(n * n * 4)
const sample = (i, j) => height[(i & mask) + n * (j & mask)]
for (let j = 0; j < n; j++)
  for (let i = 0; i < n; i++) {
    const k = i + j * n
    const x = (sample(i - 1, j) - sample(i + 1, j)) * 0.63 + (sample(i - 2, j) - sample(i + 2, j)) * 0.16
    const y = (sample(i, j - 1) - sample(i, j + 1)) * 0.63 + (sample(i, j - 2) - sample(i, j + 2)) * 0.16
    let shade = 0
    for (let d of [1, 2, 4, 8, 16]) {
      const mean = 0.25 * (sample(i - d, j) + sample(i + d, j) + sample(i, j - d) + sample(i, j + d))
      shade += max(0, mean - height[k]) / (0.6 + d * 0.23)
    }
    const ao = exp(-shade * 5.3)
    raw[4 * k] = Math.round(255 * clamp(0.5 + 0.5 * Math.tanh(27 * x)))
    raw[4 * k + 1] = Math.round(255 * clamp(0.5 + 0.5 * Math.tanh(27 * y)))
    raw[4 * k + 2] = Math.round(255 * clamp(color[k] * ao))
    raw[4 * k + 3] = Math.round(255 * weather[k])
  }
await writeFile(new URL('../assets/mineral.rgba', import.meta.url), raw)
console.log('Packed 512 x 512 RGBA mineral map')

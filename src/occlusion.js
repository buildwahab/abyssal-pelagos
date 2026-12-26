import * as T from 'three'
import { tau, sin, cos, clamp } from './math.js'

// Compress the sky visibility and the elevation of the tallest light blocker
// into the same coordinate system used for navigation. Static geology only.
export function sunlightAtlas({ grid, w, h, s }) {
  const mask = new Uint8Array(w * h * 4)
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (tau * i) / 12
    return [2, 4, 7, 11, 17, 26, 39].map((dist) => [
      Math.round(cos(a) * dist),
      Math.round(sin(a) * dist),
      1 / (s * dist),
    ])
  })
  const direction = Array.from({ length: 53 }, (_, i) => {
    const d = 0.61 + i * 0.41
    return [Math.round((d * 0.397) / 0.874 / s), Math.round((-d * 0.279) / 0.874 / s), d]
  })
  const encode = (y) => Math.round(255 * clamp((y + 12) / 60))
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = i + j * w,
        top = grid[k]
      let obstruction = 0
      for (const ray of rays) {
        let slope = 0
        for (const [u, v, falloff] of ray) {
          const x = i + u,
            z = j + v
          if (x < 0 || x >= w || z < 0 || z >= h) break
          slope = Math.max(slope, (grid[x + z * w] - top - 0.09) * falloff)
        }
        obstruction += slope / Math.sqrt(1 + slope * slope)
      }
      let shade = -20
      for (const [u, v, d] of direction) {
        const x = i + u,
          z = j + v
        if (x < 0 || x >= w || z < 0 || z >= h) break
        shade = Math.max(shade, grid[x + z * w] - d)
      }
      mask[4 * k] = encode(top)
      mask[4 * k + 1] = Math.round(255 * clamp(1 - obstruction / 12))
      mask[4 * k + 2] = encode(shade)
      mask[4 * k + 3] = 255
    }
  const t = new T.DataTexture(mask, w, h)
  t.minFilter = t.magFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}

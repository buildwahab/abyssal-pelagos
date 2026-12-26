import { PNG } from 'pngjs'
import assert from 'node:assert/strict'

// A GL error check will miss non-finite shader output. Our darkest water still
// carries blue light. Look for square regions where the HDR passes lost *all*
// radiance and left only the final black point and two or three bits of grain.
export function inspectFrame(bytes, label, width, height) {
  const image = PNG.sync.read(bytes),
    pixels = image.data
  assert.equal(image.width, width, 'Incorrect frame width at ' + label)
  assert.equal(image.height, height, 'Incorrect frame height at ' + label)
  const cols = Math.ceil(width / 16),
    rows = Math.ceil(height / 16)
  const dark = new Uint16Array(cols * rows)
  let sum = 0,
    darkest = 0,
    bright = 0
  for (let y = 0; y < height; y++) {
    const row = cols * (y >> 4)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const m = Math.max(pixels[i], pixels[i + 1], pixels[i + 2])
      sum += m
      if (m > 130) bright++
      if (m < 6) darkest = Math.max(darkest, ++dark[row + (x >> 4)])
    }
  }
  const mean = sum / (width * height)
  assert.ok(mean > 9 && mean < 234 && bright > 24, 'Blank or washed out frame at ' + label)
  assert.ok(
    darkest < 113,
    'Contiguous black patch at ' + label + '. Inspect geometry normals and shader output.'
  )
  return { meanPeakChannel: +mean.toFixed(3), bright, darkest }
}

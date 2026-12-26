import { fbm, cos, sin, step } from './math.js'

// A short bathymetric sketch while the vehicle, terrain and shaders are built.
// Each progress step advances only when the preceding work has finished.
export function arrival() {
  const contours = document.querySelector('#contours')
  for (let k = 0; k < 17; k++) {
    const layer = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    let path = ''
    for (let x = 0; x <= 460; x += 2) {
      const basin = step(149, 25, Math.abs(x - 228 + sin(k * 0.23) * 16))
      const strata = fbm(x * 0.027, k * 0.106, 4)
      const ridge = cos(x * 0.046 + k * 0.26) * 5 + sin(x * 0.072 + k * 0.16) * 7
      const y = 19 + 4.27 * k + basin * 56 + (ridge + 23 * strata) * (1 - 0.56 * basin)
      path += (x ? 'L' : 'M') + x + ' ' + y.toFixed(2)
    }
    layer.setAttribute('d', path)
    layer.setAttribute('opacity', String(0.17 + (0.43 * k) / 16))
    contours.append(layer)
  }
  const text = document.querySelector('#loadText'),
    line = document.querySelector('#steps')
  return (completed, task) => {
    text.textContent = task
    line.style.setProperty('--progress', String(completed))
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }
}

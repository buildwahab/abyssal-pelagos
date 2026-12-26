import { browser, logErrors } from '../tools/browser.mjs'
const url = process.env.ABYSS_URL || 'http://127.0.0.1:3000/'
const width = Number(process.env.WIDTH || 1280)
const b = await browser(),
  p = await b.newPage({ viewport: { width, height: Math.round((width * 9) / 16) } })
logErrors(p)
try {
  await p.goto(url + '?manual' + (process.env.QUERY || ''), { timeout: 90000 })
  await p.waitForSelector('body[data-ready]', { state: 'attached', timeout: 90000 })
  const { state, timeline } = await p.evaluate(() => ({ state: dive.state(), timeline: dive.timeline }))
  console.log(state.hardware, state.size, state.stats)
  console.log(
    'Drawing milestones in ms',
    Object.fromEntries(Object.entries(timeline).map(([k, v]) => [k, Math.round(v)]))
  )
  for (const pair of [0, 1, 2, 3]) {
    const report = await p.evaluate(() => {
      const gl = document.getElementById('ocean').getContext('webgl2')
      const buffer = new Uint8Array(4)
      const t = performance.now()
      window.dive.advance(0.034)
      const submit = performance.now()
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buffer)
      return {
        submission: Math.round(submit - t),
        fence: Math.round(performance.now() - submit),
        pixel: Array.from(buffer),
      }
    })
    console.log('Frame', pair, report)
  }
} finally {
  await b.close()
}

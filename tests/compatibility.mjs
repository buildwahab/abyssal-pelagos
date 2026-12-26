// Simulate a device without HDR color attachments and check a range of
// desktop layouts. This runs only inside the isolated test browser.
import { browser, logErrors } from '../tools/browser.mjs'
import { inspectFrame } from '../tools/inspect.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const root = process.env.ABYSS_URL || 'http://127.0.0.1:3000/'
const out = process.env.ABYSS_OUT || 'test-output'
await mkdir(out, { recursive: true })
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1024, height: 576 } })
  p.setDefaultTimeout(120000)
  const errors = logErrors(p)
  await p.addInitScript(() => {
    // This context exposes only the standard WebGL 2 color target formats.
    const fp = new Set(['EXT_color_buffer_float', 'EXT_color_buffer_half_float'])
    const gl = WebGL2RenderingContext.prototype,
      ext = gl.getExtension,
      supported = gl.getSupportedExtensions
    gl.getExtension = function (name) {
      return fp.has(name) ? null : ext.call(this, name)
    }
    gl.getSupportedExtensions = function () {
      return supported.call(this)?.filter((v) => !fp.has(v))
    }
  })
  await p.goto(root + '?manual')
  await p.waitForSelector('body[data-ready]', { state: 'attached' })
  const tick = (dt, draw = true) => p.evaluate(([t, d]) => dive.advance(t, d), [dt, draw])
  const shot = async (id, t) => {
    const s = await tick(t)
    const { width, height } = p.viewportSize()
    const image = await p.screenshot({ path: out + '/' + id + '.png' })
    console.log(id, s.mode, s.glError, s.hdr, s.count, inspectFrame(image, id, width, height))
    assert.equal(s.hdr, false)
    assert.equal(s.glError, 0)
    return s
  }
  await shot('low-title', 3.86)
  await p.keyboard.press('Enter')
  await p.keyboard.press('g')
  for (let i = 0; i < 4; i++) {
    await p.keyboard.down('w')
    const st = await p.evaluate(() => {
      for (let j = 0; j < 400; j++) {
        const s = dive.advance(0.05, false)
        if (s.mode === 'complete' || (s.target < 3 && s.range < 10.5)) return s
      }
      return dive.state()
    })
    await p.keyboard.up('w')
    if (i === 3) {
      assert.equal(st.mode, 'complete')
      await shot('low-complete', 1.58)
    } else {
      await p.keyboard.press('Space')
      await shot('low-scan' + i, 0.64)
      assert.equal((await tick(1.12, false)).count, i + 1)
    }
  }
  await p.getByRole('button', { name: 'Dive again' }).click()
  await tick(2.2)
  for (const [width, height] of [
    [1366, 768],
    [1280, 800],
    [1536, 864],
    [1720, 720],
    [1024, 768],
    [800, 600],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForFunction(() => document.getElementById('ocean').width === innerWidth)
    await tick(0.01, false)
    // A control may be present in the DOM but covered on a short screen.
    const check = async (id) => {
      const buttons = await p.evaluate(() =>
        [...document.querySelectorAll('button')]
          .filter((el) => el.clientWidth && el.clientHeight)
          .map((el) => {
            const { x, y, width: w, height: h } = el.getBoundingClientRect()
            const under = document.elementFromPoint(x + w / 2, y + h / 2)
            return {
              button: el.id || el.dataset.action,
              left: x,
              top: y,
              width: w,
              height: h,
              blocked: !el.contains(under),
              fits: x >= -1 && y >= -1 && x + w <= innerWidth + 1 && y + h <= innerHeight + 1,
            }
          })
      )
      const invalid = buttons.filter((btn) => !btn.fits || btn.blocked)
      console.log(id, width, height, buttons.length, invalid)
      assert.ok(buttons.length >= 5)
      assert.equal(invalid.length, 0)
    }
    await check('flight')
    await p.keyboard.press('Escape')
    await check('paused')
    await p.keyboard.press('Escape')
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}

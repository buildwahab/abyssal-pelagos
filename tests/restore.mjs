// Ask the browser to simulate a temporary WebGL interruption after one
// discovery. Three.js should rebuild the targets and meshes on restoration.
import { browser, logErrors } from '../tools/browser.mjs'
import { inspectFrame } from '../tools/inspect.mjs'
import { PNG } from 'pngjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const out = process.env.ABYSS_OUT || 'test-output',
  url = process.env.ABYSS_URL || 'http://127.0.0.1:3000/'
const b = await browser(),
  width = 832,
  height = 468
const p = await b.newPage({ viewport: { width, height } })
const errors = logErrors(p)
const step = (dt = 0, draw = false) => p.evaluate(([dt, draw]) => window.dive.advance(dt, draw), [dt, draw])
const press = (k) => p.keyboard.press(k)
p.setDefaultTimeout(120000)
await mkdir(out, { recursive: true })
try {
  await p.goto(url + '?manual')
  await p.waitForSelector('body[data-ready]', { state: 'attached' })
  await p.getByRole('button', { name: 'Begin dive' }).click()
  await press('g')
  await p.keyboard.down('w')
  await step(2.78)
  await p.keyboard.up('w')
  await press('Space')
  const before = await step(2.37, true)
  assert.equal(before.count, 1)
  const reference = await p.screenshot({ path: out + '/before-reset.png' })
  inspectFrame(reference, 'before reset', width, height)
  // A held button must be released even if there is no keyup during the loss.
  await p.keyboard.down('a')
  const supported = await p.evaluate(() => {
    const gl = document.getElementById('ocean').getContext('webgl2')
    const testing = gl.getExtension('WEBGL_lose_context')
    if (!testing) return false
    window.restoreForTest = () => testing.restoreContext()
    testing.loseContext()
    return true
  })
  if (supported) {
    await p.waitForSelector('#progress', { state: 'visible' })
    await press('Escape')
    assert.equal(await p.getAttribute('body', 'data-mode'), 'pause')
    await p.evaluate(() => window.restoreForTest())
    await p.waitForSelector('#progress', { state: 'hidden' })
    await p.getByRole('button', { name: 'Resume' }).click()
    const restored = await step(0, true)
    assert.equal(restored.glError, 0)
    assert.equal(restored.mode, 'play')
    assert.equal(restored.count, 1)
    assert.equal(restored.assist, true)
    assert.deepEqual(restored.pos, before.pos)
    assert.equal(restored.time, before.time)
    const image = await p.screenshot({ path: out + '/after-reset.png' })
    inspectFrame(image, 'after reset', width, height)
    const a = PNG.sync.read(reference).data,
      b = PNG.sync.read(image).data
    let sum = 0
    for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i])
    const difference = sum / (width * height * 3)
    console.log('Mean absolute change after graphics reset', difference.toFixed(4), 'of 255')
    assert.ok(difference < 0.31, 'The previous image, including the hull shadow, must be restored')
    await p.keyboard.up('a')
    await p.keyboard.down('w')
    const resumed = await step(2)
    assert.ok(resumed.range < restored.range - 0.31, 'Pilot can still move after restoration')
    await p.keyboard.up('w')
    console.log('WebGL context restored. Discovery, guide and pose preserved. Input works.')
  } else console.log('Browser does not expose WEBGL_lose_context. Restoration test skipped.')
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}

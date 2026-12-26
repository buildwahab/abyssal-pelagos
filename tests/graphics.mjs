// A fixed clock lets all four render paths draw the same pilot pose. Exercise
// keyboard and mouse input and the real pause menu while switching programs.
import { browser, logErrors } from '../tools/browser.mjs'
import { inspectFrame } from '../tools/inspect.mjs'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const out = process.env.ABYSS_OUT || 'test-output',
  url = process.env.ABYSS_URL || 'http://127.0.0.1:3000/'
const width = 832,
  height = 468
const b = await browser(),
  p = await b.newPage({ viewport: { width, height } })
const errors = logErrors(p),
  modes = []
const tick = (dt = 0, draw = false) => p.evaluate(([dt, draw]) => window.dive.advance(dt, draw), [dt, draw])
const press = (k) => p.keyboard.press(k)
p.setDefaultTimeout(90000)
await mkdir(out, { recursive: true })
try {
  await p.goto(url + '?manual')
  await p.waitForSelector('body[data-ready]', { state: 'attached' })
  await press('Enter')
  await press('g')
  const from = await tick(1.78)
  assert.equal(from.mode, 'play')
  assert.equal(from.effects.status, 'off', 'All sound is opt-in')
  assert.equal(from.assist, true)
  await p.mouse.move(359, 170)
  await p.mouse.down()
  await p.mouse.move(397, 177, { steps: 4 })
  await p.mouse.up()
  const turned = await tick(0.75)
  assert.equal(turned.assist, false)
  assert.ok(turned.yaw > from.yaw + 0.09, 'Dragging the water steers and releases alignment')
  await press('h')
  assert.equal(await p.locator('#pilot').isVisible(), false)
  await press('h')
  assert.equal(await p.locator('#pilot').isVisible(), true)
  for (const mode of ['Auto', 'Eco', 'High', 'Ultra', 'Auto']) {
    if (mode === 'Eco') {
      await press('p')
      await p.locator('[data-action="quality"]').click()
      assert.equal(await p.locator('#qualityName').textContent(), mode)
      await p.locator('[data-action="pause"].primary').click()
    } else if (modes.length) await press('v')
    const s = await tick(0, true)
    assert.equal(s.mode, 'play')
    assert.equal(s.quality, mode)
    assert.equal(s.eco, mode === 'Eco')
    assert.deepEqual(s.pos, turned.pos)
    assert.equal(s.glError, 0)
    assert.equal(s.time, turned.time)
    const image = await p.screenshot({ path: out + '/render-' + mode + '.png' })
    const measured = inspectFrame(image, mode, width, height)
    modes.push({ mode, beams: s.hdr ? 'HDR' : '8-bit', size: s.size, triangles: s.stats.triangles, measured })
  }
  const [normal, eco, high, ultra, back] = modes
  assert.ok(eco.triangles < normal.triangles * 0.85, 'Coarse index ranges must be active')
  assert.equal(high.triangles, normal.triangles)
  assert.ok(ultra.size[0] > high.size[0])
  assert.equal(normal.triangles, back.triangles)
  assert.ok(
    Math.abs(normal.measured.meanPeakChannel - back.measured.meanPeakChannel) < 0.6,
    'Switching back restores the original image'
  )
  assert.ok(
    Math.abs(normal.measured.meanPeakChannel - eco.measured.meanPeakChannel) < 12,
    'Eco retains the lighting'
  )
  // Use Chromium's live audio graph to check that effects are opt-in and
  // that the master bus falls silent after pausing. No recording is needed.
  await press('m')
  const getSignal = async () =>
    p.waitForFunction(
      () => {
        const s = window.dive.state().effects
        return s.status === 'running' && s.peak > 0.001 && s.peak < 1
      },
      null,
      { timeout: 10000 }
    )
  await getSignal()
  await press('l')
  await press('Space')
  await getSignal()
  await press('Escape')
  await p.waitForFunction(() => window.dive.state().effects.peak < 0.0001, null, { timeout: 10000 })
  assert.equal(await p.locator('#sound').getAttribute('aria-pressed'), 'true')
  await p.screenshot({ path: out + '/pause-sound.png' })
  await press('Escape')
  await getSignal()
  await press('Escape')
  await p.locator('#sound').click()
  assert.equal((await tick()).effects.status, 'off')
  console.log(
    'Effects start off, produce a measured signal on request, fade on pause, resume and switch off again.'
  )
  assert.deepEqual(errors, [])
  console.log(
    'Keyboard begin, pointer steer, hidden HUD and all four graphics settings passed.',
    modes.map((s) => [s.mode, s.size, s.triangles])
  )
  await writeFile(out + '/graphics.json', JSON.stringify(modes, null, 2))
} finally {
  await b.close()
}

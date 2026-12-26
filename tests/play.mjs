import { browser, logErrors } from '../tools/browser.mjs'
import { inspectFrame } from '../tools/inspect.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const out = process.env.ABYSS_OUT || 'test-output',
  url = process.env.ABYSS_URL || 'http://127.0.0.1:3000/'
const width = Number(process.env.WIDTH || 960)
const b = await browser(),
  events = []
const page = await b.newPage({ viewport: { width, height: Math.round((width * 9) / 16) } })
const errors = logErrors(page)
await mkdir(out, { recursive: true })
async function advance(dt = 0, draw = false) {
  const st = await page.evaluate(({ dt, draw }) => window.dive.advance(dt, draw), { dt, draw })
  assert.equal(st.glError, 0)
  return st
}
const state = () => page.evaluate(() => window.dive.state())
async function checkpoint(label) {
  const st = await advance(0, true)
  console.log(
    label,
    st.mode,
    'at',
    st.time.toFixed(2) + 's',
    'position',
    st.pos.map((n) => +n.toFixed(2)),
    'range',
    st.range.toFixed(2),
    'scans',
    st.count,
    'camera clearance',
    st.boom.toFixed(2)
  )
  const image = await page.screenshot({ path: out + '/play-' + label + '.png', timeout: 90000 })
  const exposure = inspectFrame(image, label, width, Math.round((width * 9) / 16))
  events.push({ label, ...st, exposure })
  return st
}
const press = (code) => page.keyboard.press(code)
try {
  await page.goto(url + '?manual', { timeout: 90000 })
  await page.waitForSelector('body[data-ready]', { state: 'attached', timeout: 90000 })
  assert.equal((await state()).mode, 'intro')
  await page.getByRole('button', { name: 'Begin dive' }).click()
  let st = await state()
  assert.equal(st.mode, 'play')
  await press('Space')
  st = await state()
  assert.equal(st.notice, 'Signal too faint')
  await press('g')
  assert.equal((await state()).assist, true)
  for (let i = 0; i < 4; i++) {
    await page.keyboard.down('w')
    // Draw the passage back across the basin as well. Some wildlife is
    // visible only here, so the launch image cannot validate those shaders.
    if (i === 3) {
      const crossing = await page.evaluate(() => {
        for (let n = 0; n < 400; n++) {
          const current = window.dive.advance(0.05, false)
          if (current.pos[2] >= -1.45) return current
        }
      })
      assert.equal(crossing?.mode, 'play')
      assert.equal(crossing.count, 3)
      await checkpoint('homeward')
    }
    st = await page.evaluate(() => {
      for (let n = 0; n < 400; n++) {
        const state = window.dive.advance(0.05, false)
        if (state.mode === 'complete' || state.range <= (state.target === 3 ? 5.7 : 10.6)) return state
      }
      return window.dive.state()
    })
    await page.keyboard.up('w')
    if (i === 3) {
      assert.equal(st.mode, 'complete')
      await advance(1.64)
      await checkpoint('extraction')
      break
    }
    assert.equal(st.target, i)
    if (i === 1) {
      await press('l')
      await advance(0.4)
      assert.equal((await state()).lamp, false)
      await press('Space')
      assert.equal((await state()).notice, 'Light needed')
      await checkpoint('dark')
      await press('l')
      await advance(0.42)
    }
    await press('Space')
    await advance(0.78)
    st = await checkpoint('scan-' + (i + 1))
    assert.ok(st.scan > 0.4 && st.scan < 0.6)
    st = await advance(0.96)
    assert.equal(st.count, i + 1)
    await checkpoint('discovery-' + (i + 1))
  }
  assert.equal(st.count, 3)
  await page.getByRole('button', { name: 'Free dive' }).click()
  assert.equal((await advance(0.2)).mode, 'free')
  await press('Escape')
  assert.equal((await state()).mode, 'pause')
  const before = (await state()).time
  await advance(0.3)
  assert.equal((await state()).time, before)
  await page.getByRole('button', { name: 'Resume' }).click()
  assert.equal((await state()).mode, 'free')
  await press('Escape')
  await page.getByRole('button', { name: 'End dive' }).click()
  assert.equal((await state()).mode, 'intro')
  assert.equal((await state()).count, 0)
  assert.deepEqual(errors, [])
  await writeFile(out + '/browser-route.json', JSON.stringify(events, null, 2))
  console.log('3 scans, light gating, extraction, free dive, pause, reset OK. No page or GL errors.')
} finally {
  await b.close()
}

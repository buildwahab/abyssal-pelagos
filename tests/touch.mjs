import { browser, logErrors } from '../tools/browser.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const out = process.env.ABYSS_OUT || 'test-output',
  url = process.env.ABYSS_URL || 'http://127.0.0.1:3000/'
const b = await browser(),
  p = await b.newPage({
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
    viewport: { width: 852, height: 393 },
  })
const errors = logErrors(p),
  session = await p.context().newCDPSession(p)
const point = async (sel, id = 1) => {
  const rect = await p.locator(sel).boundingBox()
  assert.ok(rect, sel + ' is visible')
  return { x: Math.round(rect.x + rect.width * 0.5), y: Math.round(rect.y + rect.height * 0.5), id }
}
const touch = (type, ...pts) => session.send('Input.dispatchTouchEvent', { type, touchPoints: pts })
const tap = (sel) => p.locator(sel).tap()
// Chromium can defer a pointermove to the next rendered frame. The manual
// simulation must not advance 20 seconds while that event is still queued.
const stickActive = () =>
  p.waitForFunction(
    () => {
      const style = document.getElementById('knob').style.transform
      return style.includes('px, -') || style.includes('px,-')
    },
    null,
    { polling: 30, timeout: 15000 }
  )
const released = () =>
  p.waitForFunction(() => !document.getElementById('knob').style.transform, null, {
    polling: 30,
    timeout: 15000,
  })
const tick = (dt = 0, draw = false) => p.evaluate(({ dt, draw }) => window.dive.advance(dt, draw), { dt, draw })
async function shot(tag) {
  const st = await tick(0, true)
  console.log(
    tag,
    st.mode,
    st.pos.map((x) => +x.toFixed(1)),
    st.count,
    st.lamp
  )
  assert.equal(st.glError, 0)
  await p.screenshot({ path: out + '/touch-' + tag + '.png', timeout: 90000 })
  if (st.playing) {
    const info = await p.evaluate(() => {
      const canvas = document.getElementById('ocean').getBoundingClientRect()
      const hud = document.getElementById('pilot').getBoundingClientRect()
      return [canvas.width, canvas.height, hud.width, hud.height, innerWidth, innerHeight]
    })
    const { width, height } = p.viewportSize()
    assert.deepEqual(
      info,
      [width, height, width, height, width, height],
      'HUD and camera fill the viewport ' + tag
    )
  }
}
await mkdir(out, { recursive: true })
try {
  await p.goto(url + '?manual', { timeout: 90000 })
  await p.waitForSelector('body[data-ready]', { state: 'attached', timeout: 90000 })
  await shot('intro')
  await tap('#begin')
  assert.equal((await tick(0.1)).mode, 'play')
  const pad = await point('#stick'),
    rise = await point('[data-hold="KeyR"]', 2)
  await touch('touchStart', pad)
  const up = { ...pad, y: pad.y - 34 }
  await touch('touchMove', up)
  await stickActive()
  await touch('touchStart', up, rise)
  let st = await tick(0.78)
  assert.ok(st.pos[1] > 3.3 && st.pos[2] < 17.3, 'held stick and rise together')
  await touch('touchEnd')
  await released()
  await tap('#lamps')
  assert.equal((await tick()).lamp, false)
  await tap('#lamps')
  await tap('#guide')
  assert.equal((await tick()).assist, true)
  await tick(1.16)
  await shot('piloting')
  for (let i = 0; i < 4; i++) {
    const stick = await point('#stick')
    const forward = { ...stick, y: stick.y - 35 }
    await touch('touchStart', stick)
    await touch('touchMove', forward)
    await stickActive()
    st = await p.evaluate(() => {
      for (let n = 0; n < 400; n++) {
        const state = window.dive.advance(0.05, false)
        if (state.mode === 'complete' || state.range <= (state.target === 3 ? 5.7 : 10.45)) return state
      }
      return window.dive.state()
    })
    if (i === 3) {
      await touch('touchEnd')
      assert.equal(st.mode, 'complete')
      break
    }
    assert.equal(st.target, i)
    assert.ok(st.range <= 10.45, 'Stick reached ' + i + ' before the scan')
    if (i === 0) {
      await touch('touchStart', forward, await point('#scan', 2))
      assert.equal(await p.locator('#scanText').textContent(), 'Scanning')
    }
    await touch('touchEnd')
    await released()
    if (i !== 0) await tap('#scan')
    await tick(0.68)
    if (i === 1) await shot('station')
    st = await tick(1.1)
    assert.equal(st.count, i + 1)
  }
  await tick(1.64)
  await shot('extracted')
  await tap('[data-action=restart]')
  await tick(2.7)
  await p.setViewportSize({ width: 390, height: 844 })
  await tick(0.4)
  await shot('portrait')
  await tap('#pauseBtn')
  await shot('pause')
  await tap('[data-action=back]')
  await shot('portrait-intro')
  assert.deepEqual(errors, [])
  console.log(
    'Emulated dual touch thrust and lift, lamps, heading assist, three scans, extraction, restart, portrait resize, pause and title OK.'
  )
} finally {
  await b.close()
}

// Cold, unmodified player entry and real browser time. No diagnostic URL,
// synthetic simulation clock, CSS overrides, or prior browser cache.
import { browser, logErrors } from '../tools/browser.mjs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { entry } from '../tools/host.mjs'
import assert from 'node:assert/strict'

const url = process.env.ABYSS_URL || 'http://127.0.0.1:3000/'
const out = process.env.ABYSS_OUT || 'test-output'
const width = Number(process.env.WIDTH || 1280)
const b = await browser(),
  p = await b.newPage({ viewport: { width, height: Math.round((width * 9) / 16) } })
const failures = logErrors(p),
  requests = []
p.on('request', (r) => requests.push(r.url()))
p.setDefaultTimeout(120000)
const testStart = Date.now()
const elapsed = () => Math.round((Date.now() - testStart) / 10) / 100
await mkdir(out, { recursive: true })
try {
  const response = await p.goto(url, { waitUntil: 'domcontentloaded' })
  assert.equal(response.status(), 200)
  assert.ok(
    (await response.body()).equals(await readFile(entry)),
    'Served page must match the single-file build.'
  )
  await p.waitForSelector('body[data-mode="intro"][data-ready]', { state: 'attached' })
  const loaded = elapsed()
  assert.equal(await p.evaluate(() => typeof window.dive), 'undefined')
  const scene = await p.evaluate(() => {
    const c = document.querySelector('#ocean'),
      gl = c.getContext('webgl2')
    return { pixels: [c.width, c.height], viewport: [innerWidth, innerHeight], glError: gl.getError() }
  })
  assert.equal(scene.glError, 0)
  console.log('Cold title after ' + loaded + ' wall s', scene)
  const play = p.getByRole('button', { name: 'Begin dive' })
  assert.ok(await play.isVisible())
  await play.click()
  assert.equal(await p.getAttribute('body', 'data-mode'), 'play')
  const activated = elapsed()
  await p.keyboard.down('w')
  await p.waitForFunction(() => Number(document.getElementById('speed').value) > 0.2)
  await p.keyboard.up('w')
  await p.waitForFunction(() => Number(getComputedStyle(document.getElementById('pilot')).opacity) > 0.88)
  const moved = elapsed()
  await p.keyboard.press('l')
  assert.equal(await p.getAttribute('#lamps', 'aria-pressed'), 'false')
  await p.keyboard.press('l')
  assert.equal(await p.getAttribute('#lamps', 'aria-pressed'), 'true')
  await p.keyboard.press('g')
  assert.equal(await p.getAttribute('#guide', 'aria-pressed'), 'true')
  await p.screenshot({ path: out + '/first-gesture.png' })
  await p.keyboard.press('Escape')
  assert.ok(await p.locator('#pause').isVisible())
  await p.getByRole('button', { name: 'Resume' }).click()
  assert.equal(await p.getAttribute('body', 'data-mode'), 'play')
  assert.equal(await p.evaluate(() => document.getElementById('ocean').getContext('webgl2').getError()), 0)
  assert.equal(requests.length, 1, 'The game must not request other resources.')
  assert.deepEqual(failures, [])
  const result = { scene, loaded, activated, moved, elapsed: elapsed(), requests, failures }
  await writeFile(out + '/first-gesture.json', JSON.stringify(result, null, 2))
  console.log('First click, real-time thrust, lamps, guide, pause and resume passed.', result)
} finally {
  await b.close()
}

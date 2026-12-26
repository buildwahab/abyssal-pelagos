import { browser, logErrors } from './browser.mjs'
import { hostEntry } from './host.mjs'
import { mkdir } from 'node:fs/promises'
const [name = 'test', width = '1280', seek = '4', mode = 'manual', baseUrl = process.env.ABYSS_URL] =
  process.argv.slice(2)
const out = process.env.ABYSS_OUT || 'test-output'
await mkdir(out, { recursive: true })
const b = await browser(),
  w = +width,
  h = Math.round((w * 9) / 16)
let local
try {
  if (!baseUrl) local = await hostEntry()
  const url = baseUrl || local.url
  const p = await b.newPage({ viewport: { width: w, height: h } })
  const errors = logErrors(p)
  console.time('load')
  await p.goto(url + '?' + mode, { timeout: 90000 })
  if (errors.length) throw Error(errors.join('\n'))
  await p.waitForSelector('body[data-ready]', { state: 'attached', timeout: 120000 })
  console.timeEnd('load')
  const snap = async (label) => {
    console.time(label)
    await p.screenshot({ path: out + '/' + name + '-' + label + '.png', timeout: 120000 })
    console.timeEnd(label)
    console.log(await p.evaluate(() => dive.state()))
  }
  if (mode === 'qa') {
    await snap('cold')
    await p.locator('#begin').click()
    await p.keyboard.down('w')
    await p.waitForFunction(() => dive.state().pilotTime > 0.26, null, { timeout: 45000 })
    await p.keyboard.up('w')
    await snap('helm')
  } else {
    for (const sec of seek.split(',')) {
      if (sec.startsWith('p')) await p.locator('#begin').click()
      const n = +sec.replace('p', '')
      await p.evaluate((dt) => dive.advance(dt), n)
      await snap(sec)
    }
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  local?.server.close()
  await b.close()
}

// Render the real UI and canvas in Chromium. Variable wall time on a CPU renderer
// never changes the 60 Hz physics steps or the 30 Hz output cadence.
import { mkdir, readFile, writeFile, stat, rename } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { parseArgs } from 'node:util'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { browser, logErrors } from './browser.mjs'
import { hostEntry, entry } from './host.mjs'
import { FPS, LENGTH, START, inputs, control } from './tour.mjs'
import { inspectFrame } from './inspect.mjs'
const { values: opts } = parseArgs({
  options: {
    out: { type: 'string', default: 'capture' },
    width: { type: 'string', default: '1920' },
    scale: { type: 'string', default: '1' },
    stride: { type: 'string', default: '1' },
    end: { type: 'string', default: String(LENGTH) },
    start: { type: 'string', default: '0' },
    resume: { type: 'boolean' },
    'frames-only': { type: 'boolean' },
    'encode-only': { type: 'boolean' },
    software: { type: 'boolean' },
  },
})
const width = Number(opts.width),
  height = Math.round((width * 9) / 16),
  scale = Number(opts.scale)
const stride = Number(opts.stride),
  start = Number(opts.start),
  end = Number(opts.end)
assert.ok(
  Number.isInteger(width) && width >= 320 && width <= 3840 && !(width % 2) && !(height % 2),
  'Use even 16:9 dimensions'
)
assert.ok(
  Number.isInteger(start) &&
    Number.isInteger(end) &&
    Number.isInteger(stride) &&
    stride >= 1 &&
    start >= 0 &&
    end <= LENGTH &&
    start < end &&
    scale >= 0.25 &&
    scale <= 2
)
const out = resolve(opts.out),
  frames = join(out, 'frames')
const full = stride === 1 && start === 0 && end === LENGTH,
  encode = full && !opts['frames-only']
const video = join(out, 'ABYSSAL-Gameplay.mp4')
const manifest = join(out, 'run.json')
const config = {
  width,
  height,
  scale,
  fps: FPS,
  length: LENGTH,
  inputs,
  sha256: createHash('sha256')
    .update(await readFile(entry))
    .digest('hex'),
}
await mkdir(frames, { recursive: true })
if (existsSync(manifest)) {
  assert.ok(
    opts.resume || opts['encode-only'],
    'Output already has a run. Use --resume for the same build, or --out with a new location.'
  )
  assert.deepEqual(
    JSON.parse(await readFile(manifest, 'utf8')),
    config,
    'Cannot mix different plays or build settings'
  )
} else await writeFile(manifest, JSON.stringify(config, null, 2))
if (encode) {
  assert.ok(!existsSync(video), 'An output video already exists')
  assert.equal(
    spawnSync('ffmpeg', ['-version']).status,
    0,
    'FFmpeg must be on PATH. Use --frames-only to capture without encoding.'
  )
}
const name = (i) => join(frames, 'frame-' + String(i).padStart(4, '0') + '.png')
const digest = (data) => createHash('sha256').update(data).digest('hex')
if (!opts['encode-only']) {
  if (!opts.software) process.env.HARDWARE = '1'
  const { server, url } = await hostEntry()
  let b
  try {
    b = await browser()
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
    const errors = logErrors(p),
      trace = []
    await p.goto(url + '?manual&scale=' + scale, { timeout: 120000 })
    await p.waitForSelector('body[data-ready]', { state: 'attached', timeout: 120000 })
    const initial = await p.evaluate(() => window.dive.state())
    console.log(initial.hardware, initial.size)
    assert.equal(initial.effects.status, 'off', 'Keep this recording silent')
    const begin = Date.now()
    let count = 0,
      last = START,
      previous = ''
    for (let i = START; i < end; i++) {
      const commands = inputs.filter((a) => a[0] === i)
      const output = i >= start && (i - start) % stride === 0
      if (!output && commands.length === 0 && i !== end - 1) continue
      let keep = output,
        exposure
      if (output && opts.resume && existsSync(name(i))) {
        // Files are normally written atomically. Check their contents as well,
        // so a truncated file can be redrawn after an interrupted transfer.
        try {
          const cached = await readFile(name(i))
          exposure = inspectFrame(cached, i, width, height)
          const hash = digest(cached)
          assert.notEqual(hash, previous, 'Duplicate frame ' + i)
          previous = hash
          keep = false
        } catch (err) {
          console.warn('Redrawing frame ' + i + ' during resume.', err.message)
        }
      }
      const state = await p.evaluate(
        ([n, fps, draw]) => {
          let s
          if (!n) return window.dive.state()
          for (let j = 0; j < n; j++) s = window.dive.advance(1 / fps, draw && j === n - 1)
          return s
        },
        [i - last, FPS, keep]
      )
      last = i
      if (errors.length) throw Error(errors.join('\n'))
      assert.equal(state.glError, 0, 'GL error on frame ' + i)
      assert.equal(state.effects.status, 'off')
      trace.push({ frame: i, ...state, exposure })
      if (keep) {
        const tmp = name(i) + '.part'
        let image = await p.screenshot({ path: tmp, type: 'png', timeout: 120000 })
        if (digest(image) === previous) {
          // Wait for the compositor without advancing the fixed simulation clock.
          await p.evaluate(
            () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          )
          image = await p.screenshot({ path: tmp, type: 'png', timeout: 120000 })
        }
        assert.notEqual(digest(image), previous, 'Duplicate frame ' + i)
        previous = digest(image)
        trace.at(-1).exposure = inspectFrame(image, i, width, height)
        await rename(tmp, name(i))
        count++
        if (count % 15 === 1 || stride !== 1 || i === end - 1) {
          console.log(
            'frame ' +
              i +
              '/' +
              (end - 1) +
              ' · ' +
              state.mode +
              ' · ' +
              state.count +
              ' logged · ' +
              state.boom.toFixed(2) +
              ' camera · ' +
              ((Date.now() - begin) / 1000 / count).toFixed(2) +
              ' wall s/frame'
          )
        }
      }
      for (const command of commands) await control(p, command)
    }
    await writeFile(join(out, 'timeline.json'), JSON.stringify(trace, null, 2))
    if (end === LENGTH) assert.equal(trace.at(-1).mode, 'complete', 'The recorded route must reach extraction.')
    assert.deepEqual(errors, [])
  } finally {
    if (b) await b.close()
    server.close()
  }
}
if (encode) {
  let last
  for (let i = 0; i < LENGTH; i++) {
    const image = await readFile(name(i))
    assert.ok(image.length > 1024, 'Incomplete capture at frame ' + i)
    const hash = digest(image)
    assert.notEqual(hash, last, 'Duplicate frame ' + i)
    last = hash
    if (opts['encode-only'] || opts.resume) inspectFrame(image, i, width, height)
  }
  const ffmpeg = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'warning',
      '-n',
      '-framerate',
      String(FPS),
      '-start_number',
      '0',
      '-i',
      join(frames, 'frame-%04d.png'),
      '-frames:v',
      String(LENGTH),
      '-an',
      '-vf',
      'scale=iw:ih:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '16',
      '-maxrate',
      '17M',
      '-bufsize',
      '6M',
      '-g',
      String(FPS * 2),
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-movflags',
      '+faststart',
      '-metadata',
      'title=ABYSSAL | Pelagos Trench',
      '-metadata',
      'comment=Real WebGL2 gameplay. Deterministic keyboard input and a 30 Hz capture clock.',
      video,
    ],
    { stdio: 'inherit' }
  )
  assert.equal(ffmpeg.status, 0, 'Encoding failed')
  console.log('Saved ' + video + ' · ' + (await stat(video)).size + ' bytes')
}

// Inspect the encoded stream independently of the browser and the encoder.
// This check includes the packet cadence, 1 s peak rate, a full video decode,
// the first active controls, all discoveries and extraction.
import { parseArgs } from 'node:util'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile, writeFile, stat } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'
import { LENGTH, FPS, inputs } from './tour.mjs'

const { values: options } = parseArgs({ options: { out: { type: 'string', default: 'capture' } } })
const folder = resolve(options.out)
const video = join(folder, 'ABYSSAL-Gameplay.mp4')
const json = async (name) => JSON.parse(await readFile(join(folder, name), 'utf8'))
const config = await json('run.json')
const trace = await json('timeline.json')
const frames = trace.filter((s) => s.frame >= 0)
assert.equal(config.fps, FPS)
assert.equal(config.length, LENGTH)
assert.deepEqual(config.inputs, inputs, 'This capture used a different pilot input sequence')
assert.equal(frames.length, LENGTH)
for (const [i, s] of frames.entries()) {
  assert.equal(s.frame, i)
  assert.equal(s.glError, 0)
  assert.equal(s.effects.status, 'off')
  assert.ok(Math.abs(s.time - frames[0].time - i / FPS) < 0.0005, 'Simulation cadence at frame ' + i)
}
assert.equal(frames[0].mode, 'play')
assert.ok(Math.hypot(...frames[0].velocity) > 1)
assert.ok(frames[20].pos[1] > frames[0].pos[1] + 0.3)
assert.ok(frames[20].yaw > frames[0].yaw + 0.05)
assert.ok(frames.some((s) => !s.lamp))
assert.ok(frames.find((s) => s.count === 1)?.frame < 5 * FPS)
assert.equal(frames.at(-1).mode, 'complete')
assert.equal(frames.at(-1).count, 3)
const events = {
  firstScan: frames.find((s) => s.scan > 0)?.frame,
  discoveries: [1, 2, 3].map((n) => frames.find((s) => s.count === n)?.frame),
  extraction: frames.find((s) => s.mode === 'complete')?.frame,
}

function run(program, args) {
  const r = spawnSync(program, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
  if (r.error) throw r.error
  assert.equal(r.status, 0, r.stderr || program + ' failed')
  return r.stdout
}
const probe = JSON.parse(
  run('ffprobe', [
    '-v',
    'error',
    '-of',
    'json',
    '-show_entries',
    'format=duration,bit_rate:stream=width,height,codec_type,codec_name,pix_fmt,avg_frame_rate,r_frame_rate,nb_frames,color_range,color_space,color_primaries,color_transfer:packet=dts_time,pts_time,size',
    video,
  ])
)
assert.equal(probe.streams.length, 1, 'There must be no sound or extra streams')
const [s] = probe.streams
assert.equal(s.codec_type, 'video')
assert.equal(s.codec_name, 'h264')
assert.equal(s.pix_fmt, 'yuv420p')
assert.equal(s.color_range, 'tv')
for (const key of ['color_space', 'color_primaries', 'color_transfer']) assert.equal(s[key], 'bt709')
assert.equal(s.width, config.width)
assert.equal(s.height, config.height)
assert.equal(s.avg_frame_rate, FPS + '/1')
assert.equal(s.r_frame_rate, FPS + '/1')
assert.equal(+s.nb_frames, LENGTH)
const duration = Number(probe.format.duration),
  bps = Number(probe.format.bit_rate)
assert.ok(Math.abs(duration - LENGTH / FPS) < 0.0001)
assert.ok(duration >= 15 && duration <= 25)
assert.ok(bps < 25e6)
assert.equal(probe.packets.length, LENGTH)
const pts = probe.packets.map((p) => Number(p.pts_time)).sort((a, b) => a - b)
const bytes = probe.packets.map((p) => Number(p.size))
let sum = 0,
  peak = 0
for (let i = 0; i < LENGTH; i++) {
  assert.ok(Math.abs(pts[i] - i / FPS) < 0.00001, 'Unexpected presentation timestamp at ' + i)
  sum += bytes[i]
  if (i >= FPS) sum -= bytes[i - FPS]
  peak = Math.max(peak, sum * 8)
}
assert.ok(peak < 25e6, 'One-second peak exceeds the limit')
const hashes = run('ffmpeg', [
  '-v',
  'error',
  '-xerror',
  '-i',
  video,
  '-map',
  '0:v:0',
  '-f',
  'framehash',
  '-hash',
  'sha256',
  '-',
])
  .split(/\r?\n/)
  .filter((line) => line.length && line[0] !== '#')
  .map((line) => line.split(',').at(-1).trim())
assert.equal(hashes.length, LENGTH, 'Full frame decode failed')
assert.equal(new Set(hashes).size, LENGTH, 'Unexpected duplicate image after encoding')
const report = {
  size: (await stat(video)).size,
  sha256: createHash('sha256')
    .update(await readFile(video))
    .digest('hex'),
  build: config.sha256,
  stream: s,
  duration,
  frames: LENGTH,
  uniqueDecodedFrames: new Set(hashes).size,
  bitsPerSecond: bps,
  peakOneSecondBits: peak,
  events,
}
console.log(JSON.stringify(report, null, 2))
await writeFile(join(folder, 'audit.json'), JSON.stringify(report, null, 2) + '\n')

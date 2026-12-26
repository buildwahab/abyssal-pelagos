import * as T from 'three'
import { makeTrench } from '../src/trench.js'
import { terrainField } from '../src/collision.js'
import { Dive } from '../src/dive.js'
import { crownPosition } from '../src/medusa.js'
import assert from 'node:assert/strict'

const scene = new T.Scene(),
  rock = new T.MeshBasicMaterial(),
  standard = new T.MeshBasicMaterial()
makeTrench({ scene, rock, standard })
const terrain = terrainField(scene, rock),
  d = new Dive(terrain)
const stick = { forward: 0, yaw: 0, vertical: 0, side: 0, lookX: 0, lookY: 0, boost: false }
const jelly = new T.Vector3(2, 7, -0.3)
const step = (seconds = 1 / 60) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    d.advance(1 / 60, stick, crownPosition(jelly, d.clock + 1 / 60, d.releaseAt))
    assert.ok(d.pos.toArray().every(Number.isFinite))
  }
}
console.log('Initial clearance', d.pos.y - terrain.floor(d.pos.x, d.pos.z))
d.begin()
d.pulse()
assert.ok(!d.scan)
d.guide()
function print() {
  console.log(
    'time',
    d.routeTime.toFixed(2),
    'position',
    d.pos
      .toArray()
      .map((x) => x.toFixed(1))
      .join(','),
    'range',
    d.range.toFixed(2),
    'bearing',
    d.bearing.toFixed(2),
    'mode',
    d.mode
  )
}
for (let target = 0; target < 4; target++) {
  stick.forward = 1
  print()
  for (let i = 0; i < 60 * 23; i++) {
    step()
    if (i % 120 === 119) print()
    if (d.canScan || d.mode === 'complete') break
  }
  stick.forward = 0
  print()
  if (target === 3) {
    assert.equal(d.mode, 'complete')
    break
  }
  assert.equal(d.target, target)
  if (target === 1) {
    d.lights()
    d.pulse()
    assert.equal(d.scan, null)
    d.lights()
  }
  d.pulse()
  assert.ok(d.scan)
  step(1.6)
  assert.equal(d.count, target + 1)
}
assert.equal(d.count, 3)
d.free()
assert.equal(d.mode, 'free')
console.log('Survey complete. Travelled', d.distance, 'm')

// Steer to the lab independently first. The HUD should follow what is in
// reach. Interrupt the optical log, restore the lamps and finish the dive.
d.reset()
d.begin()
stick.yaw = -1
stick.forward = 1
step(0.55)
stick.yaw = 0
for (let i = 0; i < 60 * 12 && !(d.target === 1 && d.canScan); i++) step()
assert.equal(d.target, 1, 'Select the nearby lab without needing an out-of-range ping')
assert.ok(d.canScan)
stick.forward = 0
d.pulse()
step(0.52)
assert.equal(d.scan.index, 1)
d.lights()
assert.equal(d.scan, null)
assert.equal(d.count, 0)
assert.equal(d.notice.title, 'Optical link lost')
d.lights()
d.pulse()
step(1.7)
assert.equal(d.done[1], true)
assert.equal(d.target, 0)
d.guide()
stick.forward = 1
for (let i = 0; i < 60 * 54 && d.mode !== 'complete'; i++) {
  step()
  if (d.canScan) d.pulse()
}
assert.equal(d.count, 3)
assert.equal(d.mode, 'complete')
console.log('Visiting Oriel first, interrupted log, retry and extraction passed.')

d.reset()
d.begin()
d.guide()
for (let i = 0; i < 60 * 10 && !d.canScan; i++) step()
assert.ok(d.canScan)
d.pulse()
stick.forward = -1
stick.boost = true
step(1.54)
assert.equal(d.count, 0)
assert.equal(d.scan, null)
assert.equal(d.notice?.title, 'Signal lost')
console.log('Reversing out of scan range lost the signal without granting a record.')

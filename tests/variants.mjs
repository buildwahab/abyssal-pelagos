// Regressions in moving targets, coast distance or station clearance can be
// timing dependent. Exercise late departures and both held and pulsed thrust.
import assert from 'node:assert/strict'
import * as T from 'three'
import { makeTrench } from '../src/trench.js'
import { terrainField } from '../src/collision.js'
import { Dive } from '../src/dive.js'
import { crownPosition } from '../src/medusa.js'
import { random } from '../src/math.js'

const scene = new T.Scene(),
  rock = new T.MeshBasicMaterial(),
  standard = new T.MeshBasicMaterial()
makeTrench({ scene, rock, standard })
const terrain = terrainField(scene, rock),
  bell = new T.Vector3()
const trials = 120
for (let i = 0; i < trials; i++) {
  const dive = new Dive(terrain),
    t = i * 1.119
  const stick = { forward: 0, yaw: 0, vertical: 0, side: 0, lookX: 0, lookY: 0, boost: i % 2 === 0 }
  const advance = () => dive.advance(1 / 60, stick, crownPosition(bell, dive.clock + 1 / 60, dive.releaseAt))
  dive.advance(t, stick, crownPosition(bell, t))
  dive.begin()
  stick.forward = 1
  const delay = Math.round((i % 3) * 0.79 * 60)
  for (let j = 0; j < delay; j++) advance()
  dive.guide()
  const pattern = Math.floor(i / 3) % 4
  let wait = 0
  for (let j = 0; j < 60 * 90; j++) {
    stick.forward = Number(wait <= 0)
    advance()
    wait--
    const trigger = dive.data.range - (Math.floor(i / 5) % 8) * 0.612
    if (dive.canScan && dive.range < trigger) dive.pulse()
    if (dive.scan && pattern < 3) wait = Math.round([1.67, 0.27, 0.42][pattern] * 60)
    if (dive.mode === 'complete') break
  }
  assert.equal(dive.mode, 'complete', 'Pilot case ' + i + ' failed to reach ' + dive.data.name)
  assert.equal(dive.count, 3)
}
console.log('All ' + trials + ' variations of departure, throttle, guide and scan timing reached extraction.')

// Issue only discrete keyboard-equivalent controls at roughly 9 Hz. There is
// no guidance or navigation assistance in these runs. Varying the outer frame
// rate also exercises the input and acceleration integrator on high refresh.
const rates = [24, 30, 60, 75, 90, 120, 144, 165]
for (const hz of rates)
  for (const boost of [false, true]) {
    const d = new Dive(terrain)
    const stick = { forward: 0, yaw: 0, vertical: 0, side: 0, lookX: 0, lookY: 0, boost }
    d.begin()
    let next = 0
    for (let frame = 0; frame < hz * 90; frame++) {
      if (d.clock >= next) {
        const error = d.bearing - d.turn * 0.19
        stick.yaw = Math.abs(error) > 0.086 ? Math.sign(error) : 0
        const vertical = d.focus.y - d.pos.y - d.vel.y * 0.41
        stick.vertical = Math.abs(vertical) > 0.65 ? Math.sign(vertical) : 0
        stick.forward = Number(Math.abs(error) < 0.67 && (d.target === 3 || d.range > 9.91))
        if (d.canScan) d.pulse()
        next = d.clock + 0.101
      }
      let dt = 1 / hz
      while (dt > 0.000001) {
        const h = Math.min(dt, 1 / 60)
        d.advance(h, stick, crownPosition(bell, d.clock + h, d.releaseAt))
        dt -= h
      }
      if (d.mode === 'complete') break
    }
    assert.equal(d.assist, false)
    assert.equal(d.mode, 'complete', 'Could not finish without assistance at ' + hz + ' Hz')
    assert.equal(d.count, 3)
    assert.ok(d.routeTime < 45)
  }
console.log(
  'All ' +
    2 * rates.length +
    ' unassisted steering runs reached the buoy at simulated update rates from 24 to 165 Hz.'
)

// Depart from the guided route on a different leg each time. Release the
// controls, turn guidance back on, and hold only forward after the detour.
// This includes approaches to the back of the lab and the west mast gap.
const detours = Number(process.env.DETOURS || 360),
  rng = random(Number(process.env.DETOUR_SEED || 1589))
let longest = 0
for (let i = 0; i < detours; i++) {
  const d = new Dive(terrain),
    leg = i % 4
  const stick = { forward: 1, yaw: 0, vertical: 0, side: 0, lookX: 0, lookY: 0, boost: i % 2 === 0 }
  const t = rng(0, 32)
  d.advance(t, stick, crownPosition(bell, t))
  d.begin()
  d.guide()
  let until = -1
  for (let frame = 0; frame < 60 * 85 && d.mode !== 'complete'; frame++) {
    if (d.count === leg && until < 0) {
      until = frame + Math.round(rng(10, 360))
      stick.yaw = rng(-1, 1)
      stick.vertical = rng(-1, 1)
      stick.side = rng(-0.8, 0.8)
      stick.forward = rng(-0.41, 1)
    }
    if (frame === until) {
      stick.yaw = stick.vertical = stick.side = 0
      stick.forward = 1
      if (!d.assist) d.guide()
    }
    if (frame >= until && d.canScan) d.pulse()
    if (until >= 0 && d.count === leg && frame - until > 60 * 30) break
    d.advance(1 / 60, stick, crownPosition(bell, d.clock + 1 / 60, d.releaseAt))
  }
  assert.equal(d.mode, 'complete', 'Detour ' + i + ' stalled on approach to ' + d.data.name)
  assert.equal(d.count, 3)
  longest = Math.max(longest, d.finishAt)
}
console.log('All ' + detours + ' detours reached extraction. Longest dive ' + longest.toFixed(2) + ' s.')

// Fail fast on mistimed commands, before starting a full frame capture.
import * as T from 'three'
import assert from 'node:assert/strict'
import { makeTrench } from '../src/trench.js'
import { terrainField } from '../src/collision.js'
import { Dive } from '../src/dive.js'
import { crownPosition } from '../src/medusa.js'
import { stationAt, stationRotation } from '../src/habitat.js'
import { inputs, FPS, LENGTH, START } from '../tools/tour.mjs'

const scene = new T.Scene(),
  rock = new T.MeshBasicMaterial(),
  standard = new T.MeshBasicMaterial()
makeTrench({ scene, rock, standard })
const terrain = terrainField(scene, rock)
const bell = new T.Vector3()
const dive = new Dive(terrain)
const model = { sub: new T.Group(), propellers: [] }
const ctx = { camera: new T.PerspectiveCamera(46, 16 / 9, 0.085, 154), uniforms: {} }
for (const id of [
  'uTime',
  'uLamp',
  'uSub',
  'uBeacon',
  'uFlare',
  'uLightDir',
  'uLampL',
  'uLampR',
  'uScanCenter',
  'uScan',
]) {
  ctx.uniforms[id] = { value: new T.Vector3() }
}
const deck = new T.Box3(new T.Vector3(5.55, -1.8, -1.78), new T.Vector3(8.52, -0.79, 2.16))
const gallery = new T.Box3(new T.Vector3(-5.45, -1.74, -3.09), new T.Vector3(5.45, 0.82, 3.09))
const axis = new T.Quaternion().setFromEuler(stationRotation).invert()
const probes = [
  [0, 0, -2.01],
  [0, 0, 1.83],
  [0, 1.3, 0.49],
  [0, -0.91, 0.16],
]
for (const side of [-1, 1]) {
  probes.push(
    [side * 1.58, 0, 1.46],
    [side * 1.58, 0, 0.33],
    [side * 1.18, 0.21, -1.5],
    [side * 0.77, -1.16, 1.11],
    [side * 0.77, -1.16, -1.61]
  )
}
let hullGap = Infinity,
  cameraGap = Infinity,
  minimumBoom = 1,
  cameraStep = 0
const last = new T.Vector3()
function clearance() {
  dive.pose(ctx, model, 1 / 60)
  const camera = ctx.camera.position
  if (process.env.TRACE && dive.clock > 0.03 && (dive.boom < 0.95 || camera.distanceTo(last) > 0.37))
    console.log(
      'move',
      Math.round(dive.clock * 30),
      dive.boom.toFixed(2),
      camera.distanceTo(last).toFixed(2),
      'sub',
      dive.pos.toArray().map((n) => +n.toFixed(1)),
      'eye',
      camera.toArray().map((n) => +n.toFixed(1))
    )
  if (dive.clock > 0.03) cameraStep = Math.max(cameraStep, camera.distanceTo(last))
  last.copy(camera)
  const at = camera.clone().sub(stationAt).applyQuaternion(axis)
  cameraGap = Math.min(
    cameraGap,
    deck.distanceToPoint(at),
    gallery.distanceToPoint(at),
    camera.y - terrain.at(camera.x, camera.z)
  )
  minimumBoom = Math.min(minimumBoom, dive.boom)
  for (const coords of probes) {
    const p = new T.Vector3(...coords).applyQuaternion(model.sub.quaternion).add(model.sub.position)
    const local = p.clone().sub(stationAt).applyQuaternion(axis)
    hullGap = Math.min(
      hullGap,
      deck.distanceToPoint(local),
      gallery.distanceToPoint(local),
      p.y - terrain.at(p.x, p.z)
    )
  }
}
const stick = { forward: 0, yaw: 0, vertical: 0, side: 0, lookX: 0, lookY: 0, boost: false }
function event(action, key) {
  if (action === 'begin') return dive.begin()
  if (key === 'w') stick.forward = Number(action === 'down')
  else if (key === 'e') stick.side = Number(action === 'down')
  else if (key === 'a' || key === 'd') stick.yaw = action === 'down' ? (key === 'a' ? -1 : 1) : 0
  else if (key === 'r') stick.vertical = Number(action === 'down')
  else if (key === 'Shift') stick.boost = action === 'down'
  else if (key === 'l') dive.lights()
  else if (key === 'g') dive.guide()
  else if (key === 'Space') {
    assert.ok(dive.canScan && dive.lit, 'No signal at ' + dive.clock.toFixed(2) + 's')
    dive.pulse()
  } else throw new Error('Unrecognized key ' + key)
}
const steps = 60 / FPS
assert.ok(Number.isInteger(steps))
let finished
for (let frame = START; frame < LENGTH; frame++) {
  if (frame > START)
    for (let n = 0; n < steps; n++) {
      dive.advance(1 / 60, stick, crownPosition(bell, dive.clock + 1 / 60, dive.releaseAt))
      clearance()
    }
  for (const [at, action, key] of inputs) {
    if (at !== frame) continue
    event(action, key)
    if (action === 'tap') console.log(frame, key, dive.data.name, dive.range.toFixed(2) + ' m')
  }
  if (frame === 0) assert.ok(dive.active && dive.vel.length() > 1, 'Start the video already piloting.')
  if (frame === 5 * FPS - 1) assert.ok(dive.count >= 1, 'Show a scan completing within five seconds.')
  if (dive.mode === 'complete') finished ??= frame
}
assert.equal(dive.count, 3)
assert.equal(dive.mode, 'complete')
assert.ok(LENGTH - finished > FPS * 0.9, 'Allow at least 0.9 s to see the ending')
console.log(
  'Extraction at frame ' +
    finished +
    ' in ' +
    dive.routeTime.toFixed(2) +
    ' s of piloting, ' +
    dive.distance.toFixed(1) +
    ' m travelled.'
)
console.log('Closest instrumented clearances', { hullGap, cameraGap, minimumBoom, cameraStep })
assert.ok(hullGap > 0.19, 'Keep vehicle clear of the station and rocks.')
assert.ok(cameraGap > 0.31, 'Keep camera clear of the station and rocks.')
assert.ok(minimumBoom > 0.72 && cameraStep < 0.43, 'No large camera jumps in the tour.')

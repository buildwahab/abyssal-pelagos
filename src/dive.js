import { v3, step, clamp, sin, cos, damp, tau, lerp } from './math.js'
import { stationAt, springAt, buoyAt } from './habitat.js'
import { flueApproach } from './collision.js'

export const records = [
  {
    name: 'Crown medusa',
    kind: 'Biology',
    range: 11.6,
    note: 'A ring of light circles the bell. Smaller lights answer below.',
  },
  {
    name: 'Oriel Station',
    kind: 'Archive',
    range: 11.3,
    note: '04:17  “Follow the green plume. The young are still here.”',
  },
  {
    name: 'Glass chimneys',
    kind: 'Geology',
    range: 11.4,
    note: 'Young medusae ride the warm current. The vents shelter a nursery.',
  },
  {
    name: 'Return buoy',
    kind: 'Extraction',
    range: 5.7,
    note: 'Surface link established. The survey is safe aboard.',
  },
]
const yawTo = (d) => Math.atan2(d.x, -d.z)
const delta = (a, b) => Math.atan2(sin(a - b), cos(a - b))
const approach = (from, to, f) => from + delta(to, from) * f
const home = v3(-2, 3, 18)
export class Dive {
  constructor(terrain) {
    this.terrain = terrain
    this.reset()
  }
  reset() {
    this.mode = 'intro'
    this.resumeMode = 'play'
    this.clock = 0
    this.elapsed = 0
    this.routeTime = 0
    this.pos = home.clone()
    this.vel = v3()
    this.yaw = 0.21
    this.turn = 0
    this.pitch = 0
    this.look = 0
    this.roll = 0
    this.cameraYaw = 0.21
    this.cameraPitch = 0
    this.cameraSpeed = 0
    this.boom = 1
    this.lamp = true
    this.lumens = 1
    this.distance = 0
    this.assist = false
    this.rotor = 0
    this.done = [false, false, false]
    this.at = [Infinity, Infinity, Infinity]
    this.target = 0
    this.scan = null
    this.notice = null
    this.targets = [
      v3(2, 7, -0.3),
      stationAt.clone().add(v3(-0.46, 0, 2.12)),
      springAt.clone().add(v3(-0.14, 1, 0.15)),
      buoyAt.clone(),
    ]
    this.releaseAt = Infinity
    this.pingOrigin = v3()
    this.ping = 0
    this.finishAt = null
    this.endDistance = 0
    this.hud = true
    this.recoveredAt = null
    this.recoveryShot = 0
    this.blocked = 0
    this.clearance = 0
    this.sightingAt = Infinity
  }
  get active() {
    return this.mode === 'play' || this.mode === 'free'
  }
  get count() {
    return this.done.filter(Boolean).length
  }
  get data() {
    return records[this.target]
  }
  get focus() {
    return this.targets[this.target]
  }
  get range() {
    return this.focus.distanceTo(this.pos)
  }
  get bearing() {
    return delta(yawTo(this.focus.clone().sub(this.pos)), this.yaw)
  }
  nearby(visibleOnly = false) {
    let best = -1,
      closest = Infinity
    for (let i = 0; i < 3; i++) {
      if (this.done[i]) continue
      const point = this.targets[i],
        distance = point.distanceTo(this.pos)
      if (distance > records[i].range || distance >= closest) continue
      const yaw = Math.atan2(point.x - this.pos.x, this.pos.z - point.z)
      if (visibleOnly && Math.abs(delta(yaw, this.yaw)) > 1.03) continue
      best = i
      closest = distance
    }
    return best
  }
  get canScan() {
    return this.mode === 'play' && this.target < 3 && this.range <= this.data.range && !this.scan
  }
  get lit() {
    return this.target !== 1 || this.lamp
  }
  get depth() {
    return 3843 - this.pos.y
  }
  begin() {
    if (this.mode === 'intro') {
      this.mode = 'play'
      this.elapsed = 0
    }
  }
  pause() {
    if (this.mode === 'pause') {
      this.mode = this.resumeMode
      return
    }
    if (this.active) {
      this.resumeMode = this.mode
      this.mode = 'pause'
    }
  }
  free() {
    if (this.mode !== 'complete') return
    this.mode = 'free'
    this.assist = false
    this.notice = null
    this.hud = true
  }
  say(title, body, duration = 3.2, type = 'hint') {
    this.notice = { title, body, until: this.elapsed + duration, type }
  }
  lights() {
    if (!this.active) return
    this.lamp = !this.lamp
    if (this.lamp && ['Light needed', 'Optical link lost'].includes(this.notice?.title)) this.notice = null
    if (!this.lit && this.scan) {
      this.scan = null
      this.say('Optical link lost', 'Switch the lamps on and scan again.')
    }
  }
  guide() {
    if (!this.active || this.mode === 'free') return
    this.assist = !this.assist
    if (this.assist && this.notice?.type !== 'discovery')
      this.say('Bearing locked', 'Use forward thrust to approach. Steer to release.', 2.5)
    else if (this.notice?.title === 'Bearing locked') this.notice = null
  }
  pulse() {
    if (!this.active || this.scan) return
    this.ping = 0.01
    this.pingOrigin.copy(this.pos)
    if (this.mode === 'free') {
      return
    }
    if (this.target === 3) {
      this.say('Recovery line', 'Approach the buoy to complete your dive.')
      return
    }
    // Unordered discoveries are permitted. The marked object wins ties.
    if (!this.canScan) {
      const found = this.nearby()
      if (found >= 0) this.target = found
    }
    if (!this.canScan) {
      this.say(
        'Signal too faint',
        'Move ' + Math.max(1, Math.ceil(this.range - this.data.range)) + ' m closer to scan.',
        2.35
      )
      return
    }
    if (!this.lit) {
      this.say('Light needed', 'Turn on the lamps to read the station log.', 2.5)
      return
    }
    this.scan = { index: this.target, progress: 0 }
    this.notice = null
  }
  finishScan() {
    const index = this.scan.index
    this.done[index] = true
    this.at[index] = this.clock
    if (index === 0) this.releaseAt = this.clock
    this.scan = null
    this.say(records[index].name, records[index].note, 4.35, 'discovery')
    this.notice.index = index
    this.target = this.done.findIndex((x) => !x)
    if (this.target < 0) this.target = 3
  }
  advance(dt, input, jelly) {
    if (this.mode === 'pause') return
    this.clock += dt
    this.targets[0].copy(jelly)
    this.lumens += (Number(this.lamp) - this.lumens) * damp(10, dt)
    if (this.mode === 'intro' || this.mode === 'complete') return
    this.elapsed += dt
    if (this.mode === 'play') this.routeTime += dt
    if (this.notice && this.notice.until < this.elapsed) this.notice = null
    if (
      this.canScan &&
      this.notice &&
      ['Signal too faint', 'Signal lost', 'Bearing locked'].includes(this.notice.title)
    )
      this.notice = null
    if (this.ping > 0) {
      this.ping += dt * 11.2
      if (this.ping >= 27) this.ping = 0
    }
    if (input.yaw || input.lookX) {
      this.assist = false
      if (this.notice?.title === 'Bearing locked') this.notice = null
    }
    const old = this.pos.clone()
    this.yaw += input.lookX * 0.0039
    this.look = clamp(this.look - input.lookY * 0.0031, -0.46, 0.49)
    if (input.vertical) this.look *= Math.exp(-dt * 2)
    if (this.assist)
      this.look += (clamp((this.focus.y - this.pos.y) * 0.034, -0.22, 0.24) - this.look) * damp(2.9, dt)
    const lead =
      this.assist && this.target === 2
        ? delta(flueApproach(this.pos, yawTo(this.focus.clone().sub(this.pos))), this.yaw)
        : this.bearing
    const yawRate = this.assist ? clamp(lead * 2.86, -1.58, 1.58) : input.yaw * 1.26
    this.turn += (yawRate - this.turn) * damp(5.25, dt)
    this.yaw += this.turn * dt
    this.yaw = delta(this.yaw, 0)
    const speed = input.boost ? 7.4 : 4.85
    const aim = this.assist && input.forward > 0 ? step(0.13, 1, cos(lead)) : 1
    const slow = this.assist && input.forward > 0 ? step(3.1, 8.3, this.range) : 1
    const forward = input.forward * speed * aim * slow * (input.forward < 0 ? 0.69 : 1)
    const side = input.side * 3.63
    // A pilot can approach the far side of the station or a narrow cliff.
    // If the guide is pointing ahead but cannot make headway, use the same
    // thrusters to rise a little above the lab's highest instrument. Releasing
    // the throttle stops the manoeuvre. Any manual depth input overrides it.
    const guided = this.assist && input.forward > 0 && !input.vertical && !input.side
    if (!guided || this.canScan || this.scan) this.clearance = this.blocked = 0
    const depthGoal = this.clearance > 0 ? 11.4 : this.focus.y
    const lift = input.vertical
      ? input.vertical * 3.19
      : this.assist
        ? clamp((depthGoal - this.pos.y) * 0.78, -1.68, this.clearance > 0 ? 2.89 : 1.68) *
          Math.abs(input.forward)
        : 0
    const desired = v3(
      forward * sin(this.yaw) + cos(this.yaw) * side,
      lift,
      -forward * cos(this.yaw) + sin(this.yaw) * side
    )
    if (desired.length() > speed * 1.02) desired.setLength(speed * 1.02)
    this.vel.lerp(desired, damp(this.scan ? 2.9 : 1.86, dt))
    this.pos.addScaledVector(this.vel, dt)
    this.terrain.constrain(this.pos, old, dt, jelly)
    this.distance += old.distanceTo(this.pos)
    // A pilot surveying independently may reach the lab before the medusa.
    // Mark a new subject in the pilot's view if the current one is out of
    // range. Never divert the guide or interrupt an existing scan.
    if (this.mode === 'play' && this.target < 3 && !this.assist && !this.canScan && !this.scan) {
      const subject = this.nearby(true)
      if (subject >= 0) this.target = subject
    }
    if (dt > 0 && guided && !this.scan && !this.canScan) {
      const headway = ((this.pos.x - old.x) * sin(this.yaw) - (this.pos.z - old.z) * cos(this.yaw)) / dt
      const obstacle = forward > 1 && Math.abs(lead) < 0.72 && headway < forward * 0.31
      this.blocked = obstacle ? this.blocked + dt : Math.max(0, this.blocked - 2 * dt)
      if (this.blocked > 0.54) this.clearance = 2.33
      else this.clearance = Math.max(0, this.clearance - dt)
    }
    if (dt > 0)
      for (const k of ['x', 'y', 'z']) {
        const moved = (this.pos[k] - old[k]) / dt
        if (Math.abs(moved) < Math.abs(this.vel[k]) * 0.28) this.vel[k] *= 0.49
      }
    this.pitch +=
      (clamp(0.105 * this.vel.y, -0.33, 0.33) - 0.026 * forward - 0.016 - this.pitch) * damp(2.49, dt)
    this.roll += (-0.162 * this.turn - 0.066 * side - this.roll) * damp(2.86, dt)
    this.cameraYaw = approach(this.cameraYaw, this.yaw, damp(5.4, dt))
    this.cameraPitch += (this.look - this.cameraPitch) * damp(4.8, dt)
    if (this.scan) {
      if (this.range > this.data.range + 2.24) {
        this.scan = null
        this.say('Signal lost', 'Move closer and scan again.')
      } else if ((this.scan.progress += dt / 1.53) >= 1) {
        this.finishScan()
      }
    }
    if (this.target === 3 && this.pos.z >= -10) this.sightingAt = Math.min(this.sightingAt, this.clock)
    if (this.mode === 'play' && this.target === 3 && this.range <= records[3].range) {
      this.mode = 'complete'
      this.finishAt = this.routeTime
      this.recoveredAt = this.clock
      this.endDistance = this.distance
      this.notice = null
      this.vel.set(0, 0, 0)
      this.assist = false
    }
  }
  pose(ctx, model, dt) {
    const { sub, propellers } = model,
      { camera, uniforms: u } = ctx
    const { pos, yaw, clock: time, elapsed } = this
    sub.position.copy(pos)
    sub.position.y += 0.116 * sin(time * 0.92) + 0.034 * sin(time * 1.19 + 0.3)
    sub.rotation.set(this.pitch + 0.019 * sin(time * 0.94), -yaw, this.roll + 0.017 * sin(time * 0.83), 'YXZ')
    const thrust = this.vel.x * sin(yaw) - this.vel.z * cos(yaw)
    this.rotor += dt * (1.68 + thrust * 1.32)
    propellers.forEach((motor, i) => (motor.rotation.z = (1 - 2 * i) * this.rotor))
    const slide = step(0, 5.25, time),
      blend = step(0, 2.16, elapsed)
    const side = 6.43 - 1.26 * slide + 0.24 * sin(time * 0.4),
      back = 6.62 + 1.87 * slide
    const tall = step(1.37, 0.56, camera.aspect)
    const pitch = this.cameraPitch
    const theatre = lerp(Math.atan2(side, back), 0.136 - 0.019 * slide, tall)
    const complete = this.mode === 'complete'
    this.recoveryShot = complete
      ? step(0, 1.23, time - this.recoveredAt)
      : this.recoveryShot * Math.exp(-3.3 * dt)
    const reveal = this.recoveryShot * (1 - tall)
    let theta =
      lerp(theatre, lerp(0.46, 0.15, tall), blend) - delta(this.cameraYaw, 0.21) * blend + -0.21 * blend
    if (reveal > 0.0001) theta = approach(theta, 1.012 - yawTo(this.targets[3].clone().sub(pos)), reveal)
    this.cameraSpeed += (this.vel.length() - this.cameraSpeed) * damp(3.04, dt)
    const range = lerp(Math.hypot(side, back), 9.58 + this.cameraSpeed * 0.108, blend) * (1 + tall * 0.51)
    const lift =
      lerp(
        1.62 + 0.47 * slide + 0.13 * sin(time * 0.63),
        2.27 + this.pitch * 0.64 + sin(pitch) * -range,
        blend
      ) +
      tall * 1.23
    let cam = v3(range * sin(theta), lift + 0.69 * reveal, range * cos(theta)).add(pos)
    const gaze = v3(lerp(-0.04, 0.93, tall), 0.43 + 0.31 * slide, -8.22 - slide * 0.54).add(pos)
    gaze.lerp(
      v3(lerp(0.82, 0.32, tall), 0.47 + 13 * sin(pitch), -13)
        .applyAxisAngle(v3(0, 1, 0), -this.cameraYaw)
        .add(pos),
      blend
    )
    gaze.y += tall * (2.36 - 0.91 * blend)
    if (reveal > 0.0001) {
      const offset = (range * 0.132 * camera.aspect) / 1.778
      gaze.lerp(v3(-offset * cos(theta), 0.31, offset * sin(theta)).add(pos), reveal)
    }
    if (blend > 0) {
      // Crane over the tallest chimneys before the camera crosses the hot plume.
      // Counter-tilt the sight line to keep the vehicle in the same part of frame.
      const springDistance = Math.hypot(cam.x - springAt.x, cam.z - springAt.z)
      const crane = step(12, 2.6, springDistance) * clamp(8.48 - cam.y, 0, 4.45)
      cam.y += crane
      gaze.y -= (crane * 10.9) / range
      const amount = this.terrain.boom(sub.position, cam, this.targets[0])
      this.boom = amount < this.boom ? amount : lerp(this.boom, amount, damp(3, dt))
      cam.lerpVectors(sub.position, cam, this.boom)
      const floor = this.terrain.at(cam.x, cam.z)
      cam.y = Math.max(cam.y, floor + 0.33)
    }
    camera.position.copy(cam)
    camera.lookAt(gaze)
    camera.rotateZ(this.roll * 0.11 * blend)
    camera.updateMatrixWorld()
    const acquire = step(0.08, 1.92, time)
    const arc = sin(Math.PI * step(0.41, 2.83, time))
    u.uTime.value = time
    u.uLamp.value = this.lumens * (0.51 + 0.49 * step(0.12, 0.86, time) + 0.16 * arc)
    u.uSub.value.copy(sub.position)
    u.uBeacon.value.set(0.24, 1.36, 0.65).applyQuaternion(sub.quaternion).add(sub.position)
    u.uFlare.value = (0.5 + 0.5 * cos(time * 3.66 + 2.03)) ** 5
    // The optical heads finish a short startup sweep by the time control settles.
    u.uLightDir.value
      .set(-0.135 * (1 - acquire), -0.053 - 0.19 * (1 - acquire) + 0.13 * arc, -1)
      .normalize()
      .applyQuaternion(sub.quaternion)
    // The optical heads trim their pitch as the operator holds a bearing.
    const aim = this.target === 3 ? this.focus.clone().add(v3(0, -0.48, 0)) : this.focus.clone()
    aim.sub(sub.position).normalize()
    const trim =
      (this.scan ? 0.82 : this.assist ? 0.52 : 0) *
      step(0.76, 0.98, aim.dot(u.uLightDir.value)) *
      step(25, 11, this.range)
    u.uLightDir.value.lerp(aim, trim).normalize()
    u.uLampL.value.set(-1.013, 0.165, -1.437).applyQuaternion(sub.quaternion).add(sub.position)
    u.uLampR.value.set(1.013, 0.165, -1.437).applyQuaternion(sub.quaternion).add(sub.position)
    u.uScanCenter.value.copy(this.pingOrigin)
    u.uScan.value = this.ping
  }
  snapshot() {
    return {
      mode: this.mode,
      playing: this.active,
      time: this.clock,
      pilotTime: this.elapsed,
      routeTime: this.routeTime,
      yaw: this.yaw,
      turn: this.turn,
      pos: this.pos.toArray(),
      velocity: this.vel.toArray(),
      lamp: this.lamp,
      assist: this.assist,
      target: this.target,
      focus: this.focus.toArray(),
      range: this.range,
      bearing: this.bearing,
      scan: this.scan?.progress ?? 0,
      done: [...this.done],
      count: this.count,
      notice: this.notice?.title,
      boom: this.boom,
    }
  }
}

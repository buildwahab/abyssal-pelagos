import { step, clamp, tau } from './math.js'
import { records } from './dive.js'
const $ = (id) => document.getElementById(id)
const obj = {}
const put = (id, value) => {
  if (obj[id] !== value) {
    obj[id] = value
    $(id).textContent = value
  }
}
const show = (id, yes) => ($(id).hidden = !yes)
const pad = (n) => String(Math.round(n)).padStart(2, '0')
const heading = (y) => ((Math.round((y * 360) / tau) % 360) + 360) % 360
const timecode = (t) => pad(Math.floor(t / 60)) + ':' + pad(Math.floor(t % 60))
export function setupHud() {
  const item = (d, i) =>
    '<li><svg aria-hidden="true"><use href="#record' +
    i +
    '"/></svg><div><h3>' +
    d.name +
    '</h3><p>' +
    d.note +
    '</p></div></li>'
  $('log').innerHTML = records.slice(0, 3).map(item).join('')
  const ticks = $('ticks')
  for (let i = -12; i <= 12; i++) {
    const el = document.createElement('i')
    el.style.left = (i + 12) * 12 + 'px'
    ticks.append(el)
  }
}
export function updateHud(dive, ctx, quality) {
  const { width: innerWidth, height: innerHeight } = ctx
  const { mode, active, scan, target, data, focus, range, notice, elapsed, lamp, assist } = dive
  const title = mode === 'intro',
    departing = mode === 'play' && elapsed < 0.42
  show('intro', title || departing)
  if (title || departing) {
    const fade = title ? 0 : step(0, 0.42, elapsed)
    $('intro').inert = !title
    $('intro').style.opacity = String(1 - fade)
    $('intro').style.transform = 'translateY(' + -fade * 10 + 'px)'
  }
  show('pilot', active && dive.hud)
  show('complete', mode === 'complete')
  show('pause', mode === 'pause')
  put('qualityName', quality)
  document.body.dataset.mode = mode
  if (mode === 'complete') {
    put('summary', timecode(dive.finishAt) + '   /   ' + Math.round(dive.endDistance) + ' m travelled')
    const age = dive.clock - dive.recoveredAt
    $('complete').style.opacity = String(step(0.04, 0.43, age))
    $('complete').style.setProperty('--entered', String(step(0.17, 0.71, age)))
    $('complete').inert = age < 0.23
  }
  if (!active || !dive.hud) return
  const free = mode === 'free'
  $('pilot').style.opacity = free ? '1' : String(step(0.06, 0.74, elapsed))
  put('depth', Math.round(dive.depth).toLocaleString('en-US'))
  put('speed', dive.vel.length().toFixed(1))
  put('heading', String(heading(dive.yaw)).padStart(3, '0') + '°')
  $('ticks').style.transform = 'translateX(' + -(((heading(dive.yaw) + 2.5) % 5) - 2.5) * 2.4 + 'px)'
  put('count', pad(dive.count) + ' / 03')
  put('mission', free ? 'Free dive' : dive.count === 3 ? 'Return to the buoy' : 'Scan three discoveries')
  put('lightText', lamp ? 'Lights on' : 'Lights off')
  $('lamps').classList.toggle('on', lamp)
  $('lamps').setAttribute('aria-pressed', String(lamp))
  $('guide').classList.toggle('on', assist)
  $('guide').setAttribute('aria-pressed', String(assist))
  put('aimText', assist ? 'Guiding' : 'Align')
  show('guide', !free)
  const info = free ? 'Pulse' : scan ? 'Scanning' : target === 3 ? 'Pulse' : dive.canScan ? 'Scan' : 'Ping'
  put('scanText', info)
  $('scan').classList.toggle('ready', (dive.canScan && dive.lit) || !!scan)
  $('lamps').classList.toggle('needed', dive.canScan && !dive.lit)
  $('scan').style.setProperty('--scan', (scan?.progress || 0) * 100 + '%')
  show('marker', !free)
  if (!free) {
    const cam = ctx.camera
    const offset = focus.clone().sub(cam.position).applyQuaternion(cam.quaternion.clone().invert())
    const point = focus.clone().project(cam)
    let x = (point.x + 1) * innerWidth * 0.5,
      y = (1 - point.y) * innerHeight * 0.5
    const hx = innerWidth * 0.5,
      hy = innerHeight * 0.5
    const w = Math.max(46, hx - 97),
      h = Math.max(50, hy - (innerHeight <= 580 ? 82 : 129))
    const inFront = offset.z < 0
    if (!inFront) {
      x = hx + Math.sign(dive.bearing || 1) * innerWidth
      y = hy
    }
    const ratio = Math.max(1, Math.abs(x - hx) / w, Math.abs(y - hy) / h)
    const off = !inFront || ratio > 1
    const marker = $('marker')
    const left = hx + (x - hx) / ratio,
      top = hy + (y - hy) / ratio
    const spacing = clamp(innerWidth * (target === 0 ? 0.121 : target === 2 ? 0.147 : 0.083), 38, 268)
    const reserve = clamp(innerWidth * 0.105, 133, 206) + 22
    const flip = !off && left > hx && left + spacing + reserve >= innerWidth
    const lead = Math.max(5, Math.min(spacing, (flip ? left : innerWidth - left) - reserve))
    // A signal can pass behind the sub while the pilot turns. Keep the reticle
    // registered to the subject and gently lift only its text above the hull.
    const vehicle = ctx.uniforms.uSub.value.clone().project(cam)
    const sx = (vehicle.x + 1) * hx,
      sy = (1 - vehicle.y) * hy
    const nearHull =
      step(0.31, 0.11, Math.abs(left - sx) / innerHeight) * step(0.24, 0.08, Math.abs(top - sy) / innerHeight)
    const rise = Math.min(
      Math.max(Math.min(lead * 0.404, 61), nearHull * (top - sy + innerHeight * 0.273)),
      Math.max(5, top - (innerHeight <= 580 ? 72 : 102))
    )
    marker.style.left = left + 'px'
    marker.style.top = top + 'px'
    marker.classList.toggle('flip', flip)
    marker.style.setProperty('--lead', lead + 'px')
    marker.style.setProperty('--rise', rise + 'px')
    marker.style.setProperty('--direction', Math.atan2(y - hy, x - hx) + 'rad')
    marker.classList.toggle('off', off)
    marker.classList.toggle('inrange', dive.canScan || !!scan)
    marker.setAttribute(
      'aria-label',
      (scan ? 'Scanning ' : dive.canScan ? 'Scan ' : assist ? 'Stop guidance to ' : 'Align with ') + data.name
    )
    $('arc').setAttribute('stroke-dashoffset', String(1 - (scan?.progress || 0)))
    put('object', data.name)
    put('meters', scan ? Math.floor(scan.progress * 100) + '% logged' : Math.round(range) + ' m')
    const discoveryAge = notice?.type === 'discovery' ? dive.clock - dive.at[notice.index] : Infinity
    // The medusa lights up in response. Let its light travel down the bell
    // before writing the next subject's name over the glowing tissue.
    const answering = notice?.index === 0 && !off && !dive.canScan && !scan
    const reacquire = answering ? step(1.33, 1.98, discoveryAge) : step(0.55, 1.19, discoveryAge)
    marker.style.opacity = String(step(0.31, 1.09, elapsed) * reacquire)
    marker.inert = reacquire < 0.38
  }
  const promptReady = dive.canScan && notice?.type === 'discovery' && notice.until - elapsed < 2.7
  const showNotice = !!notice && !scan && !promptReady
  show('notice', showNotice)
  if (notice) {
    put('announce', notice.title)
    put('detail', notice.body)
    $('notice').classList.toggle('found', notice.type === 'discovery')
    $('notice').dataset.kind = notice.index !== undefined ? records[notice.index].kind : ''
    $('notice').style.opacity = String(step(0, 0.49, notice.until - elapsed))
  }
  show('hint', !showNotice && !free)
  const suggestAlign = !assist && !dive.canScan && Math.abs(dive.bearing) > 0.42
  let label = ''
  if (scan)
    label =
      'Recording ' + records[scan.index].kind.toLowerCase() + '  ·  ' + Math.floor(scan.progress * 100) + '%'
  else if (dive.canScan) label = dive.lit ? 'Scan ' + data.name : 'Switch on the lights to read the log'
  else if (suggestAlign) label = target === 3 ? 'Align with the return buoy' : 'Align with the next signal'
  else if (target === 3) label = 'Reach the buoy for extraction'
  else if (elapsed < 8.6 && dive.count === 0) label = 'Approach the first signal'
  else label = 'Move within ' + Math.floor(data.range) + ' m'
  put('prompt', label)
  let action = dive.canScan ? (dive.lit ? 'SPACE' : 'L') : suggestAlign ? 'G' : 'W'
  put('hotkey', action)
  let touchkey = dive.canScan ? (dive.lit ? 'Scan' : 'Lights') : suggestAlign ? 'Align' : 'Stick'
  put('mobileKey', touchkey)
  show('hintKeys', !scan)
  show('learn', elapsed < 12 && !notice && !dive.canScan && !scan && !free)
}

import { clamp } from './math.js'
const $ = (id) => document.getElementById(id)
const movement = [
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'KeyQ',
  'KeyE',
  'KeyR',
  'KeyF',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
]
export function controls(dive, { quality, fullscreen, sound, redraw }) {
  const pressed = new Set(),
    touch = new Map(),
    look = { x: 0, y: 0 },
    stick = { x: 0, y: 0, active: -1 }
  let pointer = null
  const actions = {
    begin: () => dive.begin(),
    scan: () => dive.pulse(),
    lamps: () => dive.lights(),
    guide: () => dive.guide(),
    signal: () => {
      if (!dive.scan) dive.canScan ? dive.pulse() : dive.guide()
    },
    pause: () => dive.pause(),
    restart: () => {
      dive.reset()
      dive.begin()
    },
    back: () => dive.reset(),
    free: () => dive.free(),
    quality,
    fullscreen,
    sound,
  }
  function act(name) {
    if (['pause', 'back', 'restart', 'free'].includes(name)) clear()
    actions[name]?.()
    redraw()
  }
  for (const el of document.querySelectorAll('[data-action]')) {
    const name = el.dataset.action
    const instrument = ['lamps', 'guide', 'scan', 'signal'].includes(name)
    let touchTime = -Infinity
    // A second finger on an instrument may not produce a mouse-style click
    // while a thumb owns the stick. Receive that touch directly and suppress
    // the compatibility click for this one button.
    if (instrument)
      el.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType !== 'touch' || !dive.active) return
        ev.preventDefault()
        touchTime = performance.now()
        el.blur()
        act(name)
      })
    el.addEventListener('click', (ev) => {
      ev.preventDefault()
      el.blur()
      if (instrument && (ev.pointerType === 'touch' || (ev.detail && performance.now() - touchTime < 500)))
        return
      act(name)
    })
  }
  function clear() {
    pressed.clear()
    touch.clear()
    pointer = null
    stick.x = stick.y = 0
    stick.active = -1
    look.x = look.y = 0
    $('knob').style.transform = ''
    document.querySelectorAll('.held').forEach((el) => el.classList.remove('held'))
  }
  window.addEventListener('keydown', (e) => {
    if (!$('progress').hidden) return
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if ((e.code === 'Space' || e.code === 'Enter') && document.activeElement?.tagName === 'BUTTON') return
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if (e.repeat) return
    const key = e.code
    pressed.add(key)
    if (key === 'KeyM' && dive.mode !== 'intro') {
      act('sound')
      return
    }
    if (dive.mode === 'intro') {
      if (movement.includes(key) || key === 'Enter' || key === 'Space') act('begin')
      return
    }
    if (dive.mode === 'complete') {
      if (key === 'Enter') act('free')
      return
    }
    if (key === 'Escape' || key === 'KeyP' || key === 'Slash') {
      act('pause')
      return
    }
    if (!dive.active) return
    if (key === 'KeyL') act('lamps')
    if (key === 'KeyG') act('guide')
    if (key === 'Space') act('scan')
    if (key === 'KeyH') {
      dive.hud = !dive.hud
      redraw()
    }
    if (key === 'KeyV') act('quality')
  })
  window.addEventListener('keyup', (e) => pressed.delete(e.code))
  window.addEventListener('blur', clear)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clear()
      if (dive.active) act('pause')
    }
  })
  const ocean = $('ocean')
  ocean.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    if (dive.mode === 'intro') {
      act('begin')
      return
    }
    if (!dive.active || pointer) return
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY }
    ocean.setPointerCapture(e.pointerId)
  })
  ocean.addEventListener('pointermove', (e) => {
    if (!pointer || e.pointerId !== pointer.id) return
    const scale = e.pointerType === 'touch' ? 1.8 : 1
    look.x += (e.clientX - pointer.x) * scale
    look.y += (e.clientY - pointer.y) * scale
    pointer.x = e.clientX
    pointer.y = e.clientY
  })
  ocean.addEventListener('lostpointercapture', () => (pointer = null))
  const pad = $('stick')
  function stickMove(e) {
    if (e.pointerId !== stick.active) return
    const box = pad.getBoundingClientRect(),
      r = box.width * 0.35
    let x = (e.clientX - box.x - box.width * 0.5) / r,
      y = (e.clientY - box.y - box.height * 0.5) / r
    const scale = Math.max(1, Math.hypot(x, y))
    x /= scale
    y /= scale
    stick.x = Math.abs(x) < 0.135 ? 0 : x
    stick.y = Math.abs(y) < 0.135 ? 0 : y
    $('knob').style.transform = 'translate(' + x * r + 'px,' + y * r + 'px)'
  }
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    stick.active = e.pointerId
    pad.setPointerCapture(e.pointerId)
    stickMove(e)
  })
  pad.addEventListener('pointermove', stickMove)
  pad.addEventListener('lostpointercapture', (e) => {
    if (stick.active === e.pointerId) {
      stick.x = stick.y = 0
      stick.active = -1
      $('knob').style.transform = ''
    }
  })
  for (const el of document.querySelectorAll('[data-hold]')) {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      touch.set(e.pointerId, el.dataset.hold)
      el.classList.add('held')
    })
    el.addEventListener('lostpointercapture', (e) => {
      touch.delete(e.pointerId)
      el.classList.remove('held')
    })
  }
  const key = (...keys) => Number(keys.some((k) => pressed.has(k) || Array.from(touch.values()).includes(k)))
  return {
    clear,
    read() {
      const sample = {
        forward: clamp(key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') - stick.y, -1, 1),
        yaw: clamp(key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') + stick.x, -1, 1),
        vertical: key('KeyR') - key('KeyF'),
        side: key('KeyE') - key('KeyQ'),
        lookX: look.x,
        lookY: look.y,
        boost: key('ShiftLeft', 'ShiftRight'),
      }
      look.x = look.y = 0
      return sample
    },
  }
}

import { clamp, step } from './math.js'
import { arrival } from './arrival.js'
import { createPipeline } from './render.js'
import { makeHabitat, buoyAt } from './habitat.js'
import { makeBuoy } from './recovery.js'
import { makeSpring } from './spring.js'
import { makeShoals } from './shoal.js'
import { makeSkate } from './skate.js'
import { makeTrench } from './trench.js'
import { makeReef } from './reef.js'
import { buildSub, bakeHull } from './sub.js'
import { makeJellies } from './medusa.js'
import { makeSnow, makeWake } from './life.js'
import { sunlightAtlas } from './occlusion.js'
import { tileTrench, movableDetail } from './culling.js'
import { terrainField } from './collision.js'
import { Dive } from './dive.js'
import { controls } from './controls.js'
import { effects } from './effects.js'
import { setupHud, updateHud } from './hud.js'

const $ = (id) => document.getElementById(id)
const options = new URLSearchParams(location.search)
const manual = options.has('manual'),
  qa = options.has('qa')
async function start() {
  const timeline = {}
  const tick = (name) => {
    if (qa || manual) timeline[name] = performance.now()
  }
  tick('start')
  const stage = arrival()
  await stage(0.05, 'Preparing MERO')
  const ctx = createPipeline($('ocean'))
  tick('pipeline')
  const model = buildSub(ctx)
  tick('hull')
  bakeHull(ctx, model.hull)
  tick('bake')
  await stage(0.27, 'Mapping the trench')
  const rootPlants = makeTrench(ctx)
  tick('terrain')
  const terrain = terrainField(ctx.scene, ctx.rock)
  await stage(0.53, 'Charting the reef')
  rootPlants(terrain)
  makeReef(ctx, terrain)
  ctx.uniforms.uRelief = { value: sunlightAtlas(terrain) }
  const cull = tileTrench(ctx)
  tick('field')
  await stage(0.71, 'Locating signals')
  makeHabitat(ctx)
  const spring = makeSpring(ctx),
    buoy = makeBuoy(ctx)
  const jellies = makeJellies(ctx),
    snow = makeSnow(ctx),
    shoals = makeShoals(ctx, terrain)
  const skate = makeSkate(ctx, terrain)
  const wake = makeWake(ctx, model.sub)
  const detail = movableDetail(ctx.scene)
  tick('scene')
  const dive = new Dive(terrain)
  const gl = ctx.renderer.getContext(),
    ext = gl.getExtension('WEBGL_debug_renderer_info')
  const hardware = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL 2'
  const software = /SwiftShader|llvmpipe|Software/i.test(hardware)
  const levels = ['Auto', 'Eco', 'High', 'Ultra']
  const mobile = matchMedia('(pointer:coarse)').matches
  let quality = (manual || qa) && options.has('eco') ? 1 : 0,
    estimate = 1,
    scale = 1,
    slow = 0,
    fast = 0,
    draw = true,
    clock = 0,
    eco = false
  function layout() {
    const innerWidth = document.documentElement.clientWidth,
      innerHeight = document.documentElement.clientHeight
    ctx.width = innerWidth
    ctx.height = innerHeight
    const area = Math.max(1, innerWidth * innerHeight),
      budget = software ? 430000 : mobile ? 1160000 : 2100000
    const automatic = Math.min(devicePixelRatio, Math.sqrt(budget / area)) * estimate
    const preset = [
      automatic,
      Math.min(1, Math.sqrt((software ? 296000 : 810000) / area)),
      Math.min(Math.max(devicePixelRatio, 1), Math.sqrt(2600000 / area)),
      Math.min(1.38 * Math.max(1, devicePixelRatio), Math.sqrt(4450000 / area)),
    ]
    eco =
      quality === 1 ||
      (quality === 0 && !manual && (software || estimate < 0.72 || (mobile && estimate < 0.88)))
    detail(eco)
    scale = clamp(+options.get('scale') || (manual && quality === 0 ? 1 : preset[quality]), 0.25, 2.5)
    ctx.camera.fov = 46 + step(1.37, 0.51, innerWidth / innerHeight) * 16
    ctx.resize(innerWidth, innerHeight, scale, eco)
    snow()
    spring()
    draw = true
  }
  function cycleQuality() {
    quality = (quality + 1) % levels.length
    layout()
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen()
    } catch {
      /* Some embedded browsers disallow fullscreen. */
    }
  }
  function adaptive(dt) {
    if (quality || manual || options.has('scale') || document.hidden || dive.mode === 'pause') return
    if (dt > 0.027) {
      slow++
      fast = 0
    } else if (dt < 0.019) {
      fast++
      slow = Math.max(0, slow - 1)
    } else {
      fast = 0
      slow = Math.max(0, slow - 1)
    }
    if (slow >= 40 && estimate > 0.62) {
      estimate = Math.max(0.62, estimate * 0.87)
      slow = 0
      layout()
    }
    if (fast >= 210 && estimate < 1) {
      estimate = Math.min(1, estimate * 1.08)
      fast = 0
      layout()
    }
  }
  setupHud()
  layout()
  const sound = effects($('sound'), manual || qa)
  function refresh() {
    draw = true
    sound.sync(dive)
    updateHud(dive, ctx, levels[quality])
  }
  const input = controls(dive, { quality: cycleQuality, fullscreen, sound: sound.toggle, redraw: refresh })
  let interrupted = false,
    retryMessage
  window.addEventListener('resize', () => {
    if (!interrupted) layout()
  })
  const advance = (dt = 0, render = true) => {
    if (interrupted) return
    let left = dt
    do {
      const subdt = Math.min(1 / 60, left),
        hold = dive.mode === 'pause'
      jellies(dive.clock + (hold ? 0 : subdt), dive.releaseAt)
      dive.advance(subdt, input.read(), ctx.uniforms.uJelly.value)
      dive.pose(ctx, model, hold ? 0 : subdt)
      wake(dive.clock, hold ? 0 : subdt, dive.vel)
      left -= subdt
    } while (left > 1e-8)
    shoals(dive.clock, dive.vel)
    skate(dive.clock - dive.sightingAt)
    buoy.position.y = buoyAt.y + 0.12 * Math.sin(0.91 * dive.clock)
    ctx.uniforms.uHome.value.copy(buoy.position)
    ctx.uniforms.uAges.value.set(
      Math.max(-1, dive.clock - dive.at[0]),
      Math.max(-1, dive.clock - dive.at[1]),
      Math.max(-1, dive.clock - dive.at[2])
    )
    ctx.uniforms.uDock.value = dive.count === 3 ? 1 : 0
    ctx.uniforms.uLink.value = dive.finishAt === null ? -1 : dive.clock - dive.recoveredAt
    sound.sync(dive)
    updateHud(dive, ctx, levels[quality])
    if (render) {
      cull(ctx.camera, eco)
      ctx.render()
      draw = false
    }
  }
  function loop(now) {
    const dt = clock ? Math.max(0, (now - clock) * 0.001) : 0
    clock = now
    if (!interrupted && !document.hidden && (draw || dive.mode !== 'pause')) {
      adaptive(dt)
      advance(clamp(dt, 0, 0.14))
    }
    requestAnimationFrame(loop)
  }
  tick('layout')
  await stage(0.89, 'Calibrating lights')
  advance(0)
  tick('firstDraw')
  $('progress').hidden = true
  document.body.dataset.ready = 'true'
  // Some devices reclaim GPU memory when a tab is backgrounded. Keep
  // navigation state on the CPU, release all controls and wait for Three.js
  // to recreate the GL resources before presenting the paused dive.
  const panels = ['intro', 'pilot', 'pause', 'complete'].map($)
  $('ocean').addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    interrupted = true
    input.clear()
    if (dive.active) dive.pause()
    refresh()
    for (const el of panels) el.inert = true
    $('progress').hidden = false
    $('loadText').textContent = 'Restoring the view'
    retryMessage = setTimeout(() => {
      if (interrupted) $('loadText').textContent = 'Waiting for graphics. Reload if the view does not return.'
    }, 14000)
  })
  $('ocean').addEventListener('webglcontextrestored', () => {
    clearTimeout(retryMessage)
    interrupted = false
    clock = 0
    for (const el of panels) el.inert = false
    // Buffers and source textures are uploaded again automatically. The
    // directional occlusion map was itself rendered, so regenerate it here.
    bakeHull(ctx, model.hull)
    layout()
    advance(0)
    $('progress').hidden = true
  })
  if (manual || qa) {
    const state = () => ({
      ...dive.snapshot(),
      hdr: ctx.hdr,
      stats: { ...ctx.renderer.info.render },
      glError: gl.getError(),
      hardware,
      size: [$('ocean').width, $('ocean').height],
      quality: levels[quality],
      scale,
      eco,
      effects: sound.state(),
    })
    window.dive = {
      state,
      timeline,
      advance: (dt = 0, draw = true) => {
        advance(dt, draw)
        return state()
      },
    }
  }
  if (!manual) requestAnimationFrame(loop)
}
const load = async () => {
  try {
    await start()
  } catch (error) {
    $('loadText').textContent = 'Could not initialize the dive. Enable WebGL 2 and reload.'
    console.error(error)
  }
}
load()

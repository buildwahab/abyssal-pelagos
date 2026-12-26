import { clamp, random } from './math.js'

// Optional hydrophone and cabin effects. The entire source is seeded noise.
// Filtering models the low-frequency movement of the water, duct turbulence
// and the short, resonant return of the scanner. No audio files or music.
function hydrophone(audio, metered) {
  const rng = random(67430)
  const noise = audio.createBuffer(1, Math.round(audio.sampleRate * 8.17), audio.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = rng(-1, 1)
  const master = audio.createGain()
  master.gain.value = 0
  const cutoff = audio.createBiquadFilter()
  cutoff.type = 'highpass'
  cutoff.frequency.value = 32
  cutoff.Q.value = 0.64
  const safety = audio.createDynamicsCompressor()
  safety.threshold.value = -15
  safety.knee.value = 7
  safety.ratio.value = 6
  safety.attack.value = 0.005
  safety.release.value = 0.25
  master.connect(cutoff).connect(safety)
  const meter = metered ? audio.createAnalyser() : null
  const trace = metered ? new Float32Array(meter.fftSize) : null
  if (meter) safety.connect(meter).connect(audio.destination)
  else safety.connect(audio.destination)
  function band(f, q, pan) {
    const source = audio.createBufferSource(),
      filter = audio.createBiquadFilter(),
      level = audio.createGain()
    source.buffer = noise
    filter.type = 'bandpass'
    filter.frequency.value = f
    filter.Q.value = q
    level.gain.value = 0
    source.connect(filter).connect(level)
    if (pan && audio.createStereoPanner) {
      const speaker = audio.createStereoPanner()
      speaker.pan.value = pan
      level.connect(speaker).connect(master)
    } else level.connect(master)
    return { source, frequency: filter.frequency, volume: level.gain }
  }
  function current(f, q, pan, amount) {
    const stem = band(f, q, pan)
    stem.source.loop = true
    stem.volume.value = amount
    stem.source.start(0, rng(0, 7))
    return stem
  }
  current(83, 0.57, -0.74, 0.181)
  current(111, 0.61, 0.76, 0.153)
  const duct = current(82, 1.6, 0, 0.11),
    wash = current(331, 1.13, 0.11, 0)
  function burst(delay, duration, start, end, q, level, pan = 0, rise = 0.005) {
    const t = audio.currentTime + delay
    const { source, volume, frequency } = band(start, q, pan)
    volume.setValueAtTime(0, t)
    volume.linearRampToValueAtTime(level, t + rise)
    volume.exponentialRampToValueAtTime(0.0001, t + duration)
    frequency.setValueAtTime(start, t)
    frequency.exponentialRampToValueAtTime(end, t + duration)
    source.start(t, rng(0, 6))
    source.stop(t + duration + 0.08)
  }
  let moving = false,
    previous = null,
    lastUpdate = -1
  const level = (gain, value, seconds) => gain.setTargetAtTime(value, audio.currentTime, seconds)
  function sync(d) {
    const open = !document.hidden && (d.active || d.mode === 'complete')
    if (moving !== open) {
      moving = open
      level(master.gain, open ? 0.83 : 0, open ? 0.099 : 0.021)
      if (open && audio.state === 'suspended') audio.resume().catch(() => {})
    }
    if (!open) {
      previous = null
      return
    }
    if (audio.currentTime - lastUpdate > 0.03 || !previous) {
      const speed = clamp(d.vel.length() / 7.4),
        turn = clamp(Math.abs(d.turn) * 0.54)
      level(duct.frequency, 78 + 143 * speed + 24 * turn, 0.31)
      level(duct.volume, 0.11 + 0.271 * speed + 0.073 * turn, 0.22)
      level(wash.frequency, 280 + 374 * speed, 0.24)
      level(wash.volume, 0.108 * speed * speed + 0.064 * turn, 0.19)
      lastUpdate = audio.currentTime
    }
    if (previous) {
      if (d.lamp !== previous.lamp) {
        // Relay clack and the short hydraulic tail of the shutter.
        burst(0, 0.062, 1550, 490, 2.25, 0.82, -0.21)
        burst(0.049, 0.23, 425, 232, 1.17, 0.43, 0.31)
      }
      if (d.ping > 0 && (d.ping < previous.ping || previous.ping === 0)) {
        // A broadband impulse through a sweeping narrow filter. Reflections
        // arrive later from either side, attenuated at high frequencies.
        burst(0, 0.068, 713, 279, 1.2, 1.21)
        burst(0.022, 0.41, 1640, 710, 34, 2.28)
        burst(0.168, 0.49, 1440, 713, 18, 0.55, -0.7)
        burst(0.341, 0.52, 1130, 656, 11, 0.26, 0.73)
      }
      if (d.count > previous.count) {
        burst(0, 0.84, 334, 1260, 2.63, 0.62, -0.2, 0.16)
        for (let j = 0; j < 6; j++) {
          const frequency = rng(362, 2100)
          burst(
            rng(0.127, 0.704),
            rng(0.08, 0.4),
            frequency,
            frequency * 1.46,
            rng(9, 25),
            rng(0.29, 0.85),
            rng(-0.92, 0.92)
          )
        }
      }
      if (d.mode === 'complete' && previous.mode !== 'complete') {
        burst(0, 0.71, 188, 60, 0.97, 2.03)
        burst(0.09, 1.52, 1220, 207, 1.23, 0.39, 0.32, 0.16)
        burst(0.21, 0.15, 825, 448, 1.61, 0.81, -0.3)
      }
    }
    previous = { lamp: d.lamp, count: d.count, ping: d.ping, mode: d.mode }
  }
  return {
    sync,
    close() {
      level(master.gain, 0, 0.011)
      setTimeout(() => audio.close().catch(() => {}), 140)
    },
    state() {
      let peak = 0
      if (meter) {
        meter.getFloatTimeDomainData(trace)
        for (const v of trace) peak = Math.max(peak, Math.abs(v))
      }
      return { status: audio.state, peak }
    },
  }
}

// No AudioContext exists until the pilot explicitly opts in. A browser
// without Web Audio can still run the complete expedition.
export function effects(button, metered) {
  const Context = window.AudioContext || window.webkitAudioContext
  const caption = button.querySelector('em')
  let field = null
  if (!Context) button.hidden = true
  function toggle() {
    if (!Context || button.disabled) return
    if (field) {
      field.close()
      field = null
    } else {
      let audio
      const unavailable = () => {
        audio?.close().catch(() => {})
        field = null
        button.disabled = true
        caption.textContent = 'Unavailable'
        button.setAttribute('aria-pressed', 'false')
      }
      try {
        audio = new Context()
        field = hydrophone(audio, metered)
        const current = field
        audio.resume().catch(() => {
          if (field === current) unavailable()
        })
      } catch {
        unavailable()
        return
      }
    }
    caption.textContent = field ? 'On' : 'Off'
    button.setAttribute('aria-pressed', String(!!field))
  }
  return { toggle, sync: (d) => field?.sync(d), state: () => field?.state() || { status: 'off', peak: 0 } }
}

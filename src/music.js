// Музика арени. Якщо в src/assets/music лежить файл forest/battle/tavern/city (mp3, ogg, wav),
// грає він. Інакше мелодія синтезується прямо в браузері (Web Audio), без жодних файлів.

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12)

export function createMusic(files = {}) {
  let ctx = null
  let master = null
  let noiseBuf = null
  let vol = 0.6
  let cur = null

  const ensure = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = vol
      master.connect(ctx.destination)
      const len = ctx.sampleRate * 2
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate)
      const d = noiseBuf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') ctx.resume()
  }

  // ---- building blocks ----
  const noise = (out, type, freq, q, gain) => {
    const src = ctx.createBufferSource()
    src.buffer = noiseBuf
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = q
    const g = ctx.createGain()
    g.gain.value = gain
    src.connect(filter)
    filter.connect(g)
    g.connect(out)
    src.start()
    return { src, filter }
  }

  const lfo = (target, rate, depth) => {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = rate
    g.gain.value = depth
    o.connect(g)
    g.connect(target)
    o.start()
    return o
  }

  const tone = (out, f, t, dur, { type = 'sine', gain = 0.2, attack = 0.01 } = {}) => {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.value = f
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(gain, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g)
    g.connect(out)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  const pluck = (out, f, t, dur = 0.5, gain = 0.16) => {
    tone(out, f, t, dur, { type: 'triangle', gain })
    tone(out, f * 2, t, dur * 0.5, { type: 'sine', gain: gain * 0.35 })
  }

  const kick = (out, t) => {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.setValueAtTime(150, t)
    o.frequency.exponentialRampToValueAtTime(40, t + 0.14)
    g.gain.setValueAtTime(0.9, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25)
    o.connect(g)
    g.connect(out)
    o.start(t)
    o.stop(t + 0.3)
  }

  const hit = (out, t, { freq = 1800, dur = 0.12, gain = 0.4, type = 'highpass' } = {}) => {
    const s = ctx.createBufferSource()
    s.buffer = noiseBuf
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    s.connect(f)
    f.connect(g)
    g.connect(out)
    s.start(t, Math.random())
    s.stop(t + dur + 0.02)
  }

  // Lookahead sequencer: calls onStep(step, time) for every step of the grid
  const sequencer = (bpm, stepsPerBeat, onStep) => {
    const dur = 60 / bpm / stepsPerBeat
    let step = 0
    let next = ctx.currentTime + 0.1
    const tick = () => {
      while (next < ctx.currentTime + 0.25) {
        onStep(step++, next)
        next += dur
      }
    }
    tick()
    const id = setInterval(tick, 80)
    return () => clearInterval(id)
  }

  // Calls fn at random intervals
  const every = (fn, min, max) => {
    let id
    const loop = () => {
      fn()
      id = setTimeout(loop, min + Math.random() * (max - min))
    }
    id = setTimeout(loop, 300)
    return () => clearTimeout(id)
  }

  // ---- tracks: every one gets an output node and returns a cleanup function ----
  const synth = {
    forest(out) {
      const stops = []
      const wind = noise(out, 'lowpass', 420, 0.5, 0.3)
      const w = lfo(wind.filter.frequency, 0.12, 180)
      stops.push(() => {
        wind.src.stop()
        w.stop()
      })
      const pad = () => {
        const t = ctx.currentTime
        ;[55, 82.4, 110].forEach((f) => tone(out, f, t, 9, { gain: 0.05, attack: 2.5 }))
      }
      pad()
      const padId = setInterval(pad, 6000)
      stops.push(() => clearInterval(padId))
      stops.push(
        every(() => {
          const t = ctx.currentTime
          const base = 2000 + Math.random() * 1500
          const n = 2 + Math.floor(Math.random() * 3)
          for (let i = 0; i < n; i++) {
            const o = ctx.createOscillator()
            const g = ctx.createGain()
            const s = t + i * 0.16
            o.frequency.setValueAtTime(base, s)
            o.frequency.exponentialRampToValueAtTime(base * 1.4, s + 0.1)
            g.gain.setValueAtTime(0.0001, s)
            g.gain.linearRampToValueAtTime(0.07, s + 0.02)
            g.gain.exponentialRampToValueAtTime(0.0001, s + 0.12)
            o.connect(g)
            g.connect(out)
            o.start(s)
            o.stop(s + 0.15)
          }
        }, 1500, 5000)
      )
      const penta = [57, 60, 62, 64, 67, 69, 72]
      stops.push(
        every(() => pluck(out, hz(penta[Math.floor(Math.random() * penta.length)]), ctx.currentTime, 1.6, 0.08), 1800, 4200)
      )
      return () => stops.forEach((s) => s())
    },

    battle(out) {
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 700
      lp.connect(out)
      const bass = [40, 40, 52, 40, 43, 40, 45, 43, 40, 40, 52, 40, 47, 45, 43, 40]
      const stop = sequencer(150, 2, (step, t) => {
        const s = step % 16
        if (s % 2 === 0) kick(out, t)
        if (s % 4 === 2) hit(out, t, { freq: 1200, dur: 0.18, gain: 0.5 })
        hit(out, t, { freq: 7000, dur: 0.04, gain: 0.12 })
        tone(lp, hz(bass[s]), t, 0.22, { type: 'sawtooth', gain: 0.14 })
        if (step % 32 === 0) {
          tone(lp, hz(52), t, 3, { type: 'sawtooth', gain: 0.1, attack: 0.2 })
          tone(lp, hz(59), t, 3, { type: 'sawtooth', gain: 0.08, attack: 0.2 })
        }
      })
      return stop
    },

    tavern(out) {
      const stops = []
      const melody = [
        62, null, 65, 67, 69, null, 67, 65, 64, null, 62, 64, 65, null, 62, null,
        69, null, 72, 74, 72, null, 69, 67, 65, null, 64, 62, 64, null, 62, null,
      ]
      stops.push(
        sequencer(116, 2, (step, t) => {
          const s = step % melody.length
          if (melody[s]) pluck(out, hz(melody[s]), t, 0.5)
          if (s % 4 === 0) pluck(out, hz(s % 8 === 0 ? 38 : 45), t, 0.7, 0.14)
          if (s % 8 === 4) [57, 62, 65].forEach((n) => pluck(out, hz(n), t, 0.4, 0.05))
        })
      )
      const crowd = noise(out, 'bandpass', 700, 0.6, 0.05)
      const c = lfo(crowd.filter.frequency, 0.08, 150)
      stops.push(() => {
        crowd.src.stop()
        c.stop()
      })
      stops.push(
        every(() => {
          const t = ctx.currentTime
          tone(out, 2400, t, 0.35, { gain: 0.05 })
          tone(out, 3100, t + 0.04, 0.3, { gain: 0.04 })
        }, 4500, 9000)
      )
      return () => stops.forEach((s) => s())
    },

    city(out) {
      const stops = []
      const crowd = noise(out, 'bandpass', 500, 0.5, 0.14)
      const c = lfo(crowd.filter.frequency, 0.07, 120)
      stops.push(() => {
        crowd.src.stop()
        c.stop()
      })
      stops.push(
        every(() => {
          const t = ctx.currentTime
          tone(out, hz(67), t, 3.5, { gain: 0.12 })
          tone(out, hz(67) * 2.76, t, 2, { gain: 0.04 })
          tone(out, hz(67) * 5.4, t, 1.2, { gain: 0.02 })
        }, 9000, 16000)
      )
      const flute = [72, 74, 76, 79, 81]
      stops.push(
        every(() => tone(out, hz(flute[Math.floor(Math.random() * flute.length)]), ctx.currentTime, 1.4, { gain: 0.07, attack: 0.08 }), 2500, 5000)
      )
      stops.push(
        every(() => {
          const t = ctx.currentTime
          for (let i = 0; i < 4; i++) hit(out, t + i * 0.28, { freq: 900, dur: 0.07, gain: 0.3, type: 'bandpass' })
        }, 7000, 13000)
      )
      return () => stops.forEach((s) => s())
    },
  }

  // ---- public API ----
  const stop = () => {
    if (!cur) return
    const c = cur
    cur = null
    c.stop()
  }

  const play = (kind) => {
    stop()
    if (files[kind]) {
      const a = new Audio(files[kind])
      a.loop = true
      a.volume = vol
      a.play().catch(() => {})
      cur = { kind, stop: () => a.pause(), setVol: (v) => { a.volume = v } }
      return
    }
    ensure()
    const tg = ctx.createGain()
    tg.gain.setValueAtTime(0.0001, ctx.currentTime)
    tg.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.5)
    tg.connect(master)
    const cleanup = synth[kind](tg)
    cur = {
      kind,
      stop() {
        const t = ctx.currentTime
        tg.gain.cancelScheduledValues(t)
        tg.gain.setValueAtTime(Math.max(tg.gain.value, 0.0001), t)
        tg.gain.linearRampToValueAtTime(0.0001, t + 0.35)
        setTimeout(() => {
          cleanup()
          tg.disconnect()
        }, 450)
      },
    }
  }

  const setVolume = (v) => {
    vol = v
    if (master) master.gain.value = v
    cur?.setVol?.(v)
  }

  return { play, stop, setVolume }
}

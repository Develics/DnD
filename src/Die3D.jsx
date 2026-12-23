// Об’ємний кубик як React-компонент. Коли змінюється rollId, кубик підлітає, крутиться, підскакує й лягає числом value догори.
import { useEffect, useRef } from 'react'
import { drawDie, HOPS, ones, qAxis, qMul, restOf, split100, tens, tumble } from './dice3d'
import { clamp, glowSprite, reduced } from './fxKit'

const qInv = (a) => [-a[0], -a[1], -a[2], a[3]]
let sprites = null
const spark = (k) => {
  sprites ||= {
    crit: glowSprite([[0, 'rgba(255,255,240,1)'], [0.25, 'rgba(255,214,110,.9)'], [1, 'rgba(255,160,40,0)']]),
    fail: glowSprite([[0, 'rgba(255,190,170,1)'], [0.3, 'rgba(230,60,50,.8)'], [1, 'rgba(90,0,10,0)']]),
    dust: glowSprite([[0, 'rgba(217,164,65,.55)'], [1, 'rgba(217,164,65,0)']]),
  }
  return sprites[k]
}

// room — у скільки разів полотно більше за сам кубик (місце для підскоків та іскор)
export default function Die3D({ sides = 20, value, rollId = 0, tone = '', idle = false, dur = 1250, room = 1.7, lift = 0.62, onHit, className = '' }) {
  const cv = useRef(null)
  const live = useRef({ tone, value, onHit })
  const st = useRef({ start: 0, seed: 1, mix: 0, parts: [] })

  useEffect(() => {
    live.current = { tone, value, onHit }
  })

  useEffect(() => {
    if (!rollId) return
    st.current.start = performance.now()
    st.current.seed = (rollId * 7919 + 13) >>> 0
    st.current.mix = 0
    st.current.hit = -1
  }, [rollId])

  useEffect(() => {
    const el = cv.current
    const ctx = el.getContext('2d')
    const S = st.current
    const calm = reduced()
    let raf = 0
    let seen = true
    let size = 0
    let last = performance.now()

    const fit = () => {
      const w = el.clientWidth
      const d = Math.min(2, window.devicePixelRatio || 1)
      size = w
      el.width = el.height = Math.max(2, Math.round(w * d))
      ctx.setTransform(el.width / Math.max(1, w), 0, 0, el.width / Math.max(1, w), 0, 0)
    }
    const burst = (kind, n, r) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const v = (0.5 + Math.random() * 1.6) * r
        S.parts.push({ x: 0, y: r * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - r * (kind === 'crit' ? 0.9 : 0.2), t: 0, life: 0.7 + Math.random() * 0.8, s: (0.04 + Math.random() * 0.09) * r, k: kind })
      }
    }
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (el.clientWidth !== size) fit()
      const { tone: tn, value: v, onHit: hitCb } = live.current
      const c = size / 2
      const r = (size / room) * 0.5
      const k = S.start ? clamp((now - S.start) / dur) : 1
      ctx.clearRect(0, 0, size, size)
      const rolling = k < 1 && !calm
      const two = sides === 100 ? split100(v) : null
      let q
      let h = 0
      let dx = 0
      let hit = 0
      if (rolling) {
        const T = tumble(two ? 10 : sides, two ? two[0] : v, S.seed, k)
        q = T.q
        h = T.h
        dx = T.dx
        hit = T.hit
        const n = HOPS.filter((x) => k >= x).length
        if (n > S.hit) {
          if (n > 0) {
            hitCb?.(n)
            burst('dust', 7 - n * 2, r)
          }
          S.hit = n
        }
      } else {
        q = restOf(two ? 10 : sides, two ? two[0] : v)
        // повільно крутиться сам (за курсором не стежить): число завжди лишається спереду.
        // Після кидка рух починається плавно з того місця, де кубик ліг
        if (idle && !calm) {
          const t = Math.max(0, (now - (S.start ? S.start + dur + 500 : 0)) / 1000)
          const a = S.start ? clamp(t / 2.5) : 1
          q = qMul(qMul(qAxis([1, 0, 0], Math.sin(t * 0.7) * 0.1 * a), qAxis([0, 1, 0], Math.sin(t * 0.9) * 0.2 * a)), q)
        }
        if (S.hit !== 99 && S.start) {
          S.hit = 99
          if (tn && !calm) burst(tn, tn === 'crit' ? 46 : 26, r)
        }
      }
      S.mix += ((k >= 1 && tn ? 1 : 0) - S.mix) * Math.min(1, dt * 7)
      const y = c - h * r * lift
      // тінь на столі
      const sh = ctx.createRadialGradient(c + dx * r * 0.4, c + r * 1.02, 0, c + dx * r * 0.4, c + r * 1.02, r * (0.95 + h * 0.3))
      sh.addColorStop(0, `rgba(0,0,0,${0.5 - h * 0.28})`)
      sh.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.save()
      ctx.translate(0, (c + r * 1.02) * 0.78)
      ctx.scale(1, 0.22)
      ctx.fillStyle = sh
      ctx.fillRect(0, 0, size, size * 4)
      ctx.restore()
      if (S.mix > 0.02) {
        ctx.globalAlpha = S.mix * (0.34 + 0.1 * Math.sin(now / 380))
        ctx.drawImage(spark(tn || 'crit'), c - r * 1.65, c - r * 1.65, r * 3.3, r * 3.3)
        ctx.globalAlpha = 1
      }
      ctx.save()
      ctx.translate(c + dx * r * 0.4, y + r)
      ctx.scale(1 + hit * 0.05, 1 - hit * 0.07)
      const size1 = r * (1 - Math.min(0.06, h * 0.05))
      if (two) {
        // два d10: десятки ліворуч, одиниці праворуч
        const q2 = rolling ? tumble(10, two[1], S.seed + 5, k).q : qMul(q, qMul(qInv(restOf(10, two[0])), restOf(10, two[1])))
        drawDie(ctx, 10, q, -r * 0.5, -r * 1.12, size1 * 0.68, { mix: 0, label: tens })
        drawDie(ctx, 10, q2, r * 0.52, -r * 0.84, size1 * 0.68, { mix: 0, label: ones })
      } else drawDie(ctx, sides, q, 0, -r, size1, { tone: tn || 'base', mix: tn ? S.mix : 0 })
      ctx.restore()
      if (S.parts.length) {
        ctx.globalCompositeOperation = 'lighter'
        S.parts = S.parts.filter((p) => p.t < p.life)
        for (const p of S.parts) {
          p.t += dt
          p.x += p.vx * dt
          p.y += p.vy * dt
          p.vy += r * (p.k === 'fail' ? 0.7 : 1.9) * dt
          p.vx *= 1 - dt * 0.8
          ctx.globalAlpha = clamp(1 - p.t / p.life)
          ctx.drawImage(spark(p.k), c + p.x - p.s, c + p.y - p.s, p.s * 2, p.s * 2)
        }
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
      }
      const busy = rolling || S.parts.length > 0 || (idle && !calm) || (tn && k >= 1 && !calm) || S.mix > 0.02
      raf = seen && busy ? requestAnimationFrame(frame) : 0
    }
    const wake = () => {
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }
    S.wake = wake
    wake()
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      if (seen) wake()
    })
    io.observe(el)
    const ro = new ResizeObserver(wake)
    ro.observe(el)
    // шрифт Forum міг завантажитися пізніше за перший малюнок
    document.fonts?.ready.then(wake)
    return () => {
      cancelAnimationFrame(raf)
      raf = -1
      io.disconnect()
      ro.disconnect()
    }
  }, [sides, idle, dur, room, lift])

  useEffect(() => st.current.wake?.(), [rollId, value, tone])

  return <canvas ref={cv} className={`die3d ${className}`} style={{ '--room': room }} aria-hidden="true" />
}

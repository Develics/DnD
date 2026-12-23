// Стіл лотка: жменя справжніх об’ємних кубиків вилітає з-за краю, котиться, підскакує й розкладається рядами.
import { useEffect, useRef } from 'react'
import { drawDie, ones, qAxis, qMul, restOf, split100, tens, tumble } from './dice3d'
import { clamp, drawGlow, reduced, rng } from './fxKit'

// d100 лежить як два d10
const flat = (groups) =>
  groups.flatMap((g) =>
    g.vals.flatMap((v) =>
      g.sides === 100
        ? split100(v).map((n, k) => ({ sides: 10, n, add: k ? v : 0, label: k ? ones : tens, pair: k }))
        : [{ sides: g.sides, n: v, add: v, tone: g.sides === 20 ? (v === 20 ? 'crit' : v === 1 ? 'fail' : '') : '' }]
    )
  )

// Найбільший радіус, за якого всі кубики влазять у w×h
function layout(n, w, h) {
  for (let r = Math.min(66, h * 0.4); r > 9; r -= 1) {
    const cw = r * 2.18
    const ch = r * 2.24
    const cols = Math.max(1, Math.floor((w - r * 0.4) / cw))
    const rows = Math.ceil(n / cols)
    if (rows * ch <= h - r * 0.25) {
      const per = Math.ceil(n / rows)
      return { r, at: (i) => {
        const row = Math.floor(i / per)
        const inRow = Math.min(per, n - row * per)
        return [w / 2 + ((i % per) - (inRow - 1) / 2) * cw, h / 2 + (row - (rows - 1) / 2) * ch]
      } }
    }
  }
  return { r: 9, at: (i) => [12 + (i % 20) * 20, 12 + Math.floor(i / 20) * 20] }
}

export default function DiceTable({ roll, onLand, onDone }) {
  const cv = useRef(null)
  const cb = useRef({})
  useEffect(() => {
    cb.current = { onLand, onDone }
  })

  const { id, groups, rolling } = roll
  const first = useRef(rolling)
  first.current = rolling
  const list = useRef(groups)
  list.current = groups

  useEffect(() => {
    const el = cv.current
    const ctx = el.getContext('2d')
    const R = rng(id % 1e9)
    const play = first.current && !reduced()
    const side = R() < 0.5 ? -1 : 1
    const dice = flat(list.current).map((d, i, all) => ({ ...d, seed: Math.floor(R() * 1e6), delay: (i / Math.max(8, all.length)) * 420 + R() * 60, dur: 1050 + R() * 320, turn: (R() - 0.5) * 0.42, sx: side * (0.72 + R() * 0.35), sy: 0.5 + R() * 0.7, mix: 0, down: !play }))
    let raf = 0
    let W = 0
    let H = 0
    let L = null
    let parts = []
    let done = !play
    let got = 0
    const t0 = performance.now()
    let last = t0
    if (first.current && !play) cb.current.onDone?.()

    const fit = () => {
      W = el.clientWidth
      H = el.clientHeight
      const d = Math.min(2, window.devicePixelRatio || 1)
      el.width = Math.max(2, Math.round(W * d))
      el.height = Math.max(2, Math.round(H * d))
      ctx.setTransform(el.width / Math.max(1, W), 0, 0, el.height / Math.max(1, H), 0, 0)
      L = layout(dice.length, W, H)
    }
    const frame = (now) => {
      raf = 0
      if (el.clientWidth !== W || el.clientHeight !== H) fit()
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const { r } = L
      ctx.clearRect(0, 0, W, H)
      let busy = false
      const view = dice.map((d, i) => {
        const [tx, ty] = L.at(i)
        const k = d.down ? 1 : clamp((now - t0 - d.delay) / d.dur)
        if (k < 1) busy = true
        if (k >= 1 && !d.down) {
          d.down = true
          got += d.add
          cb.current.onLand?.(got)
          if (d.tone) for (let p = 0; p < (d.tone === 'crit' ? 40 : 22); p++) parts.push({ x: tx, y: ty, a: R() * 6.283, v: r * (1 + R() * 4), t: 0, life: 0.6 + R() * 0.8, s: r * (0.08 + R() * 0.16), k: d.tone })
        }
        const T = k < 1 ? tumble(d.sides, d.n, d.seed, k) : null
        const e = 1 - (1 - k) ** 3
        return { d, k, r, h: T ? T.h : 0, hit: T ? T.hit : 0, x: tx + d.sx * W * (1 - e), y: ty + d.sy * H * (1 - e), q: qMul(qAxis([0, 0, 1], d.turn * e), T ? T.q : restOf(d.sides, d.n)) }
      })
      // спершу тіні, потім кубики від дальніх до ближніх
      for (const v of view) {
        if (v.k <= 0) continue
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * (1.1 + v.h * 0.5))
        g.addColorStop(0, `rgba(0,0,0,${0.62 - v.h * 0.4})`)
        g.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.save()
        ctx.translate(v.x + r * (0.12 + v.h * 0.5), v.y + r * (0.55 + v.h * 0.35))
        ctx.scale(1, 0.62)
        ctx.fillStyle = g
        ctx.fillRect(-r * 1.7, -r * 1.7, r * 3.4, r * 3.4)
        ctx.restore()
      }
      for (const v of [...view].sort((a, b) => a.y + a.h * r - b.y - b.h * r)) {
        if (v.k <= 0) continue
        const { d } = v
        if (d.tone && d.down) d.mix = Math.min(1, d.mix + dt * 4)
        if (d.mix > 0 && d.mix < 1) busy = true
        if (d.mix > 0) {
          ctx.globalCompositeOperation = 'lighter'
          drawGlow(ctx, d.tone === 'crit' ? 'gold' : 'red', v.x, v.y, r * 1.9, 0.5 * d.mix)
          ctx.globalCompositeOperation = 'source-over'
        }
        drawDie(ctx, d.sides, v.q, v.x, v.y - v.h * H * 0.42, r * (0.94 + v.h * 0.16), { tone: d.tone || 'base', mix: d.mix, label: d.label, plain: r < 30 })
      }
      if (parts.length) {
        busy = true
        ctx.globalCompositeOperation = 'lighter'
        parts = parts.filter((p) => p.t < p.life)
        for (const p of parts) {
          p.t += dt
          const k = p.t / p.life
          const far = p.v * (1 - (1 - k) ** 2) * p.life
          drawGlow(ctx, p.k === 'crit' ? 'gold' : 'red', p.x + Math.cos(p.a) * far, p.y + Math.sin(p.a) * far + k * k * r, p.s * (1 - k * 0.5), 1 - k)
        }
        ctx.globalCompositeOperation = 'source-over'
      }
      if (!done && dice.every((d) => d.down)) {
        done = true
        cb.current.onDone?.()
      }
      if (busy) raf = requestAnimationFrame(frame)
    }
    const wake = () => {
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }
    wake()
    const ro = new ResizeObserver(wake)
    ro.observe(el)
    document.fonts?.ready.then(wake)
    return () => {
      cancelAnimationFrame(raf)
      raf = -1
      ro.disconnect()
    }
  }, [id])

  return <canvas ref={cv} className="dt-table" aria-hidden="true" />
}

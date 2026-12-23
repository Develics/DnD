// Вхідні сцени світів (грають через SceneCanvas): «Дев’ять великих сонць» і «Велике сплетіння сфер».
import { clamp, drawGlow, easeIn, easeInOut, easeOut, glowSprite, lerp, rng } from './fxKit'

const TAU = Math.PI * 2

export const SUNS_LOOK = { tint: [0.34, 0.2, 0.16], warm: [1, 0.84, 0.5], light: [0.5, 0.3], hits: [[1.75, 0.3], [2.55, 0.9]], rays: 0.55 }
export const WEAVE_LOOK = { tint: [0.16, 0.1, 0.42], warm: [0.82, 0.8, 1], light: [0.5, 0.48], hits: [[1.62, 1.2]], rays: 0.9 }

/* Дев’ять іскор летять у порожнечу й спалахують сонцями над першою водою. Сьоме гасне, решта розгоряються. */
const HUES = [[255, 196, 92], [255, 164, 74], [255, 226, 150], [255, 150, 128], [255, 210, 104], [255, 128, 62], [255, 232, 128], [150, 214, 255], [214, 160, 255]]
export function suns(W, H) {
  const R = rng(9)
  const u = Math.min(W, H)
  const sea = H * 0.68
  const glows = HUES.map(([r, g, b]) => glowSprite([[0, 'rgba(255,255,248,1)'], [0.16, `rgba(${(r + 255) / 2 | 0},${(g + 255) / 2 | 0},${(b + 255) / 2 | 0},.95)`], [0.34, `rgba(${r},${g},${b},.34)`], [0.62, `rgba(${r},${g},${b},.09)`], [1, `rgba(${r},${g},${b},0)`]]))
  const list = HUES.map((c, i) => {
    const k = i / 8
    const mid = 1 - Math.abs(i - 4) / 4
    return { i, c, x: W * (0.075 + 0.85 * k), y: H * (0.47 - 0.3 * Math.sin(k * Math.PI)), r: u * (0.022 + 0.026 * mid) * (W < H ? 0.72 : 1), at: 0.55 + Math.abs(i - 4) * 0.13 + (i > 4 ? 0.06 : 0), bend: (R() - 0.5) * W * 0.25, ph: R() * TAU, tongues: Array.from({ length: 16 }, (_, q) => ({ a: (q / 16) * TAU + R() * 0.3, l: 0.5 + R() * 0.9, s: 2 + R() * 4, ph: R() * TAU })) }
  })
  const waves = Array.from({ length: 230 }, () => ({ s: Math.floor(R() * 9), d: R() ** 1.4, off: (R() - 0.5) * 2, ph: R() * TAU, sp: 1.5 + R() * 3, w: 0.4 + R() }))
  const stars = Array.from({ length: 90 }, () => ({ x: R() * W, y: R() * sea * 0.95, s: 1 + R() * 2.4, ph: R() * TAU }))
  const DARK = 2.55 // сьоме сонце зірвано
  return {
    dur: 4.1,
    draw(ctx, t) {
      const env = 1 - clamp((t - 3.5) / 0.6)
      const dark = clamp((t - DARK + 0.5) / 0.5) // світло втягується
      const after = clamp((t - DARK) / 0.5)
      ctx.globalCompositeOperation = 'lighter'
      for (const s of stars) drawGlow(ctx, 'white', s.x, s.y, s.s * 2.4 * (0.6 + 0.4 * Math.sin(t * 3 + s.ph)), 0.7 * clamp(t / 0.4) * (1 - clamp((t - 0.9) / 1.2) * 0.75) * env)
      // заграва над водою
      const lit = list.reduce((m, s) => m + clamp((t - s.at) / 0.4), 0) / 9
      const g = ctx.createLinearGradient(0, sea - H * 0.22, 0, sea)
      g.addColorStop(0, 'rgba(255,170,90,0)')
      g.addColorStop(1, `rgba(255,168,84,${(0.2 + after * 0.12) * lit * env})`)
      ctx.fillStyle = g
      ctx.fillRect(0, sea - H * 0.22, W, H * 0.22)
      const power = (s) => {
        const on = clamp((t - s.at) / 0.35)
        if (s.i === 6) return on * (1 - easeIn(dark))
        return on * (1 + after * 0.35)
      }
      for (const s of list) {
        const v = t - s.at
        // іскра летить від богів до свого місця
        if (v < 0 && v > -0.5) {
          for (let q = 0; q < 12; q++) {
            const k = clamp((v + 0.5 - q * 0.012) / 0.5)
            const e = easeOut(k)
            drawGlow(ctx, 'gold', lerp(W / 2, s.x, e) + Math.sin(e * Math.PI) * s.bend * 0.3, lerp(H * 1.05, s.y, e), u * 0.012 * (1 - q / 14), (1 - q / 12) * 0.9)
          }
          continue
        }
        const p = power(s)
        if (p <= 0.01) continue
        const flick = 1 + 0.05 * Math.sin(t * 11 + s.ph) + 0.03 * Math.sin(t * 23 + s.ph)
        const birth = Math.exp(-Math.max(0, v) * 5)
        const r = s.r * (1 + birth * 1.6) * flick
        // корона: язики полум’я
        ctx.lineCap = 'round'
        for (const f of s.tongues) {
          const a = f.a + t * 0.25
          const l = r * (1.25 + f.l * (0.45 + 0.35 * Math.sin(t * f.s + f.ph)))
          ctx.strokeStyle = `rgba(${s.c[0]},${s.c[1]},${s.c[2]},${0.4 * p * env})`
          ctx.lineWidth = r * 0.16
          ctx.beginPath()
          ctx.moveTo(s.x + Math.cos(a) * r * 0.8, s.y + Math.sin(a) * r * 0.8)
          ctx.quadraticCurveTo(s.x + Math.cos(a + 0.18) * l * 0.85, s.y + Math.sin(a + 0.18) * l * 0.85, s.x + Math.cos(a + 0.06) * l, s.y + Math.sin(a + 0.06) * l)
          ctx.stroke()
        }
        ctx.globalAlpha = Math.min(1, p) * env * 0.85
        const G = r * 4 * (0.8 + p * 0.25)
        ctx.drawImage(glows[s.i], s.x - G, s.y - G, G * 2, G * 2)
        ctx.globalAlpha = 1
        ctx.fillStyle = `rgba(255,252,236,${Math.min(1, p) * env})`
        ctx.beginPath()
        ctx.arc(s.x, s.y, r * 0.92, 0, TAU)
        ctx.fill()
      }
      // доріжки світла на воді
      for (const w of waves) {
        const s = list[w.s]
        const p = power(s) * clamp((t - s.at - 0.15) / 0.5)
        if (p <= 0.02) continue
        const y = sea + 3 + w.d * (H - sea)
        const half = s.r * (0.5 + w.d * 3.4)
        const x = s.x + w.off * half * 0.7 + Math.sin(t * w.sp + w.ph) * half * 0.25
        const a = (0.55 + 0.45 * Math.sin(t * w.sp * 1.7 + w.ph)) * p * env * (0.75 - w.d * 0.45)
        ctx.fillStyle = `rgba(${s.c[0]},${s.c[1]},${s.c[2]},${a})`
        ctx.beginPath()
        ctx.ellipse(x, y, half * w.w * 0.8, 0.8 + w.d * u * 0.0035, 0, 0, TAU)
        ctx.fill()
      }
      ctx.fillStyle = `rgba(255,214,150,${0.35 * lit * env})`
      ctx.fillRect(0, sea, W, 1.5)
      ctx.globalCompositeOperation = 'source-over'
      // сьоме: з неба ніби вирізали коло
      if (dark > 0) {
        const s = list[6]
        const r = s.r * (1.05 + 0.25 * after)
        ctx.globalAlpha = env * easeInOut(dark)
        ctx.fillStyle = '#020104'
        ctx.beginPath()
        ctx.arc(s.x, s.y, r, 0, TAU)
        ctx.fill()
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = `rgba(190,140,255,${0.35 + 0.65 * after})`
        ctx.lineWidth = r * 0.07
        ctx.stroke()
        const v = t - DARK
        if (v > 0 && v < 0.9) {
          ctx.strokeStyle = `rgba(200,160,255,${(1 - v / 0.9) * 0.8})`
          ctx.lineWidth = u * 0.006 * (1 - v / 0.9) + 0.5
          ctx.beginPath()
          ctx.arc(s.x, s.y, r + u * 0.55 * easeOut(v / 0.9), 0, TAU)
          ctx.stroke()
        }
        // блискавки по чорному краю
        for (let q = 0; q < 5; q++) {
          const a = q * 1.26 + Math.floor(t * 12) * 0.7
          ctx.strokeStyle = 'rgba(214,180,255,.8)'
          ctx.lineWidth = Math.max(0.8, r * 0.035)
          ctx.beginPath()
          for (let j = 0; j <= 5; j++) {
            const b = a + j * 0.09
            const k = r * (1.02 + (((j * 7 + q * 3 + Math.floor(t * 12)) % 5) / 5) * 0.22)
            ctx[j ? 'lineTo' : 'moveTo'](s.x + Math.cos(b) * k, s.y + Math.sin(b) * k)
          }
          ctx.stroke()
        }
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
      }
    },
  }
}

/* Система без меж: сонце збирає ману планет, стискається в точку, вибухає, і з ниток світла сплітається сфера. */
export function weave(W, H) {
  const R = rng(77)
  const u = Math.min(W, H)
  const cx = W / 2
  const cy = H * 0.48
  const COL = ['#8f7bff', '#5fc8ff', '#ffd27a', '#ff8ad0', '#7affd8']
  const planets = Array.from({ length: 46 }, () => ({ a: R() * TAU, d: u * (0.2 + R() * 0.75), s: u * (0.004 + R() ** 3 * 0.03), sp: 0.5 + R() * 0.9, c: COL[Math.floor(R() * 5)], at: R() * 0.35, sq: 0.36 + R() * 0.12 }))
  const threads = Array.from({ length: 15 }, (_, i) => ({ m: 1 + (i % 3), n: 2 + (i % 4), p: R() * TAU, q: R() * TAU, tilt: R() * TAU, c: COL[i % 5], at: 1.72 + i * 0.055 }))
  const nodes = Array.from({ length: 13 }, (_, i) => {
    const z = 1 - (2 * (i + 0.5)) / 13
    const a = i * 2.39996
    return { v: [Math.sqrt(1 - z * z) * Math.cos(a), z, Math.sqrt(1 - z * z) * Math.sin(a)], c: COL[(i * 2) % 5], s: 0.05 + R() * 0.05 }
  })
  const dust = Array.from({ length: 90 }, () => ({ a: R() * TAU, v: u * (0.2 + R() * 0.9), life: 0.5 + R() * 1.1, s: u * (0.004 + R() * 0.012) }))
  const BANG = 1.62
  const Q = u * 0.35
  const spin = (v, t) => {
    const a = t * 0.9
    const x = v[0] * Math.cos(a) + v[2] * Math.sin(a)
    const z = -v[0] * Math.sin(a) + v[2] * Math.cos(a)
    const b = 0.42
    return [x, v[1] * Math.cos(b) - z * Math.sin(b), v[1] * Math.sin(b) + z * Math.cos(b)]
  }
  return {
    dur: 4.2,
    draw(ctx, t) {
      const env = clamp(t / 0.35) * (1 - clamp((t - 3.55) / 0.6))
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'
      if (t < BANG) {
        // планети падають по спіралі, з них тягнеться мана
        const pull = easeIn(clamp((t - 0.35) / 1.1))
        const heart = u * lerp(0.05, 0.1, clamp(t / 1.1)) * (1 - easeIn(clamp((t - 1.2) / 0.4)))
        for (const p of planets) {
          const v = t - p.at
          if (v < 0) continue
          const d = p.d * (1 - pull)
          if (d < heart * 0.6) continue
          const a = p.a + t * p.sp * (0.8 + pull * 7)
          const x = cx + Math.cos(a) * d
          const y = cy + Math.sin(a) * d * p.sq
          ctx.strokeStyle = p.c
          ctx.globalAlpha = 0.5 * clamp(v / 0.4) * (0.2 + pull)
          ctx.lineWidth = Math.max(0.7, p.s * 0.45)
          ctx.beginPath()
          for (let k = 0; k <= 10; k++) {
            const b = a - k * 0.07 * (0.6 + pull * 2)
            const e = d * (1 + k * 0.012 * (1 + pull * 3))
            ctx[k ? 'lineTo' : 'moveTo'](cx + Math.cos(b) * e, cy + Math.sin(b) * e * p.sq)
          }
          ctx.stroke()
          ctx.globalAlpha = clamp(v / 0.4) * env
          drawGlow(ctx, 'white', x, y, p.s * 2.4, 0.5)
          ctx.globalCompositeOperation = 'source-over'
          const g = ctx.createRadialGradient(x - p.s * 0.35, y - p.s * 0.35, 0, x, y, p.s)
          g.addColorStop(0, '#fff')
          g.addColorStop(0.35, p.c)
          g.addColorStop(1, '#120a26')
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.arc(x, y, p.s, 0, TAU)
          ctx.fill()
          ctx.globalCompositeOperation = 'lighter'
        }
        ctx.globalAlpha = 1
        if (heart > 1) {
          drawGlow(ctx, 'gold', cx, cy, heart * 4.2, 0.9 * env)
          drawGlow(ctx, 'white', cx, cy, heart * 1.7, env)
        }
      } else {
        const v = t - BANG
        // спалах і порох
        drawGlow(ctx, 'white', cx, cy, u * 0.55 * easeOut(clamp(v / 0.25)), Math.exp(-v * 4.5))
        for (const m of dust) {
          if (v > m.life) continue
          const q = v / m.life
          const f = m.v * (1 - (1 - q) ** 2.6)
          drawGlow(ctx, m.s > u * 0.01 ? 'gold' : 'blue', cx + Math.cos(m.a) * f, cy + Math.sin(m.a) * f, m.s * (1 - q * 0.5), (1 - q) * 0.9)
        }
        // нитки сплітають сферу
        const size = Q * lerp(0.55, 1, easeOut(clamp(v / 0.9)))
        for (const th of threads) {
          const k = easeInOut(clamp((t - th.at) / 0.95))
          if (k <= 0) continue
          const N = 84
          let prev = null
          ctx.strokeStyle = th.c
          for (let i = 0; i <= N * k; i++) {
            const s = (i / N) * TAU
            const la = Math.sin(th.n * s + th.p) * 1.15
            const lo = th.m * s + th.q
            const c = Math.cos(la)
            const w = [c * Math.cos(lo), Math.sin(la), c * Math.sin(lo)]
            const y1 = w[1] * Math.cos(th.tilt) - w[2] * Math.sin(th.tilt)
            const z1 = w[1] * Math.sin(th.tilt) + w[2] * Math.cos(th.tilt)
            const p = spin([w[0], y1, z1], t)
            const now = [cx + p[0] * size, cy + p[1] * size, p[2]]
            if (prev) {
              const front = clamp(0.5 + now[2] * 0.6)
              ctx.globalAlpha = (0.1 + front * 0.75) * env
              ctx.lineWidth = u * (0.0008 + front * 0.0021)
              ctx.beginPath()
              ctx.moveTo(prev[0], prev[1])
              ctx.lineTo(now[0], now[1])
              ctx.stroke()
            }
            prev = now
          }
          if (k < 1 && prev) drawGlow(ctx, 'white', prev[0], prev[1], u * 0.02, env)
        }
        // малі сфери у вузлах
        const pop = clamp((v - 0.75) / 0.6)
        if (pop > 0)
          for (const n of nodes) {
            const p = spin(n.v, t)
            const s = Q * n.s * (0.75 + p[2] * 0.35) * easeOut(pop)
            const x = cx + p[0] * size
            const y = cy + p[1] * size
            ctx.globalAlpha = (0.35 + 0.65 * clamp(0.5 + p[2])) * env
            drawGlow(ctx, 'blue', x, y, s * 2.6, 0.6)
            ctx.globalCompositeOperation = 'source-over'
            const g = ctx.createRadialGradient(x - s * 0.35, y - s * 0.4, 0, x, y, s)
            g.addColorStop(0, '#fff')
            g.addColorStop(0.4, n.c)
            g.addColorStop(1, '#150b33')
            ctx.fillStyle = g
            ctx.beginPath()
            ctx.arc(x, y, s, 0, TAU)
            ctx.fill()
            ctx.globalCompositeOperation = 'lighter'
          }
        ctx.globalAlpha = 1
        drawGlow(ctx, 'blue', cx, cy, size * 0.9, 0.35 * env)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

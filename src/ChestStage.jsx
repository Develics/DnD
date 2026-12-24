// Скриня на сцені: справжній рендер із 12 кадрів, а світло зсередини — окремий шар, тож його фарбує рідкість знахідки.
// Файли: src/assets/loot/chest.webp (скриня) і chest-light.webp (саме світло). Фази: idle → shake → open → show → close.
import { useEffect, useRef } from 'react'
import { clamp, easeInOut, easeOut, glowSprite, lerp, reduced } from './fxKit'
import { LADDER } from './lootLogic'
import chestSrc from './assets/loot/chest.webp'
import lightSrc from './assets/loot/chest-light.webp'

const FW = 470 // розмір одного кадру в аркуші 4 × 3
const FH = 524
const LAST = 11
const COLOR = { common: [190, 196, 206], uncommon: [79, 205, 110], rare: [74, 144, 255], epic: [172, 92, 246], legendary: [255, 186, 50], mythic: [255, 88, 164] }
const IDLE = [255, 190, 90]
const BURST = { common: 18, uncommon: 30, rare: 50, epic: 80, legendary: 120, mythic: 180 }
export const shakeMs = (rarity) => 420 + LADDER.indexOf(rarity) * 150
export const OPEN_MS = 430
export const CLOSE_MS = 260

export default function ChestStage({ phase, rarity, seq }) {
  const ref = useRef(null)
  const st = useRef({ phase: 'idle', t0: 0, rarity: null, burst: 0 })

  useEffect(() => {
    const S = st.current
    // відкрили або показали нову знахідку — іскри
    if (phase === 'open' || (phase === 'show' && S.phase !== 'open' && S.phase !== 'show')) S.burst = BURST[rarity] || 0
    S.phase = phase
    S.t0 = performance.now()
    S.rarity = rarity
  }, [phase, rarity, seq])

  useEffect(() => {
    const el = ref.current
    const x = el.getContext('2d')
    const S = st.current
    const calm = reduced()
    const chest = new Image()
    const light = new Image()
    chest.src = chestSrc
    light.src = lightSrc
    const tint = document.createElement('canvas') // один кадр світла, пофарбований у колір рідкості
    tint.width = FW
    tint.height = FH
    const tx = tint.getContext('2d')
    const dots = {}
    const dot = (k) => (dots[k] ||= glowSprite([[0, 'rgba(255,255,255,1)'], [0.25, `rgba(${COLOR[k].join()},.9)`], [1, `rgba(${COLOR[k].join()},0)`]]))
    const dust = Array.from({ length: 16 }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.377) % 1, s: 1 + (i % 4) * 0.5, v: 0.006 + (i % 5) * 0.003, p: i * 1.7 }))
    let parts = []
    let lid = 0
    let sink = 0
    let glow = 0.3
    let col = IDLE
    let w = 0
    let h = 0
    let raf = 0
    let prev = performance.now()

    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - prev) / 1000)
      prev = now
      if (el.clientWidth !== w || el.clientHeight !== h) {
        w = el.clientWidth
        h = el.clientHeight
        const d = Math.min(2, window.devicePixelRatio || 1)
        el.width = Math.round(w * d)
        el.height = Math.round(h * d)
        x.setTransform(d, 0, 0, d, 0, 0)
      }
      if (!w || !h) return
      const t = (now - S.t0) / 1000
      const lv = S.rarity ? LADDER.indexOf(S.rarity) : 0
      let amp = 0
      let want = IDLE
      let power = 0.32 + 0.12 * Math.sin(now / 620)
      if (S.phase === 'shake') {
        const k = clamp((t * 1000) / shakeMs(S.rarity))
        lid = 0
        amp = calm ? 0 : 0.35 + 0.65 * k
        want = COLOR[LADDER[Math.min(lv, Math.floor(k * (lv + 1)))]]
        power = 0.5 + 0.5 * k
        sink = Math.max(0, sink - dt * 5)
      } else if (S.phase === 'open') {
        const k = clamp((t * 1000) / OPEN_MS)
        lid = LAST * easeOut(k)
        want = COLOR[S.rarity]
        power = 1
        sink = 0
      } else if (S.phase === 'show') {
        lid = LAST
        want = COLOR[S.rarity]
        power = 0.92 + 0.08 * Math.sin(now / 500)
        sink = Math.min(1, sink + dt * (calm ? 60 : 2.6))
      } else if (S.phase === 'close') {
        lid = LAST * (1 - easeInOut(clamp((t * 1000) / CLOSE_MS)))
        want = COLOR[S.rarity] || IDLE
        power = 0.6
        sink = Math.max(0, sink - dt * 5)
      } else {
        lid = 0
        sink = 0
      }
      const f = 1 - Math.exp(-dt * 14)
      col = col.map((c, i) => lerp(c, want[i], f))
      glow = lerp(glow, power, f)
      const rgb = col.map(Math.round).join()

      // тло сцени
      const g = x.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h * 0.6, Math.hypot(w, h) * 0.62)
      g.addColorStop(0, `rgb(${col.map((c, i) => Math.round(lerp([28, 16, 36][i], c, 0.1 + 0.16 * glow * (lid / LAST)))).join()})`)
      g.addColorStop(1, '#0a0610')
      x.globalCompositeOperation = 'source-over'
      x.globalAlpha = 1
      x.fillStyle = g
      x.fillRect(0, 0, w, h)

      const k0 = Math.min((w * 0.66) / FW, (h * 0.8) / FH)
      const k = k0 * (1 - 0.2 * easeInOut(sink))
      const cx = w / 2
      const base = h * (0.955 + 0.05 * easeInOut(sink))
      const mouth = base - FH * k * 0.44 // звідки йде світло

      // промені зі скрині
      const L = clamp(lid / 4) * glow
      x.globalCompositeOperation = 'lighter'
      if (L > 0.01) {
        const n = 11
        const R = Math.hypot(w, h)
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + ((i - (n - 1) / 2) / n) * 2.5 + Math.sin(now / 2600 + i * 1.9) * 0.05
          const wd = 0.035 + 0.03 * Math.sin(i * 2.3 + now / 1500)
          const rg = x.createRadialGradient(cx, mouth, 8, cx, mouth, R * 0.8)
          rg.addColorStop(0, `rgba(${rgb},${(0.13 + lv * 0.035) * L})`)
          rg.addColorStop(1, `rgba(${rgb},0)`)
          x.fillStyle = rg
          x.beginPath()
          x.moveTo(cx - 70 * k * Math.cos(a) * 0.3, mouth)
          x.lineTo(cx + Math.cos(a - wd) * R, mouth + Math.sin(a - wd) * R)
          x.lineTo(cx + Math.cos(a + wd) * R, mouth + Math.sin(a + wd) * R)
          x.fill()
        }
      }
      // ударні хвилі
      if (S.phase === 'open' || S.phase === 'show') {
        const t1 = S.phase === 'open' ? t : t + OPEN_MS / 1000
        for (let i = 0; i <= (lv >= 4 ? 2 : lv >= 2 ? 1 : 0); i++) {
          const q = clamp((t1 - 0.05 - i * 0.16) / 0.85)
          if (q <= 0 || q >= 1 || calm) continue
          x.strokeStyle = `rgba(${rgb},${(1 - q) ** 1.6 * 0.75})`
          x.lineWidth = (1 - q) * 13 + 1
          x.beginPath()
          x.ellipse(cx, mouth, 30 + (1 - (1 - q) ** 3) * w * 0.62, 20 + (1 - (1 - q) ** 3) * h * 0.5, 0, 0, 7)
          x.stroke()
        }
      }

      // тінь і скриня
      x.globalCompositeOperation = 'source-over'
      const sh = x.createRadialGradient(cx, 0, 0, cx, 0, FW * k * 0.62)
      sh.addColorStop(0, 'rgba(0,0,0,.75)')
      sh.addColorStop(1, 'rgba(0,0,0,0)')
      x.save()
      x.translate(0, base - 8 * k)
      x.scale(1, 0.16)
      x.fillStyle = sh
      x.fillRect(0, -FW * k, w, FW * k * 2)
      x.restore()
      if (chest.complete && chest.naturalWidth) {
        const fr = Math.round(lid)
        const sx = (fr % 4) * FW
        const sy = Math.floor(fr / 4) * FH
        const jump = amp * Math.abs(Math.sin(now / 74)) * 9 * k0
        x.save()
        x.translate(cx + amp * Math.sin(now / 23) * 3, base - jump)
        x.rotate(amp * Math.sin(now / 41) * 0.022)
        const dx = (-FW * k) / 2
        const dy = -FH * k
        x.drawImage(chest, sx, sy, FW, FH, dx, dy, FW * k, FH * k)
        if (light.complete && light.naturalWidth) {
          tx.globalCompositeOperation = 'copy'
          tx.drawImage(light, sx, sy, FW, FH, 0, 0, FW, FH)
          tx.globalCompositeOperation = 'multiply'
          tx.fillStyle = `rgb(${rgb})`
          tx.fillRect(0, 0, FW, FH)
          x.globalCompositeOperation = 'lighter'
          x.globalAlpha = clamp(glow)
          x.drawImage(tint, dx, dy, FW * k, FH * k)
          x.globalAlpha = clamp(glow) * 0.5
          x.drawImage(tint, dx, dy, FW * k, FH * k)
          x.globalAlpha = 1
        }
        x.restore()
      }

      // іскри
      if (S.burst && !calm) {
        for (let i = 0; i < S.burst; i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4
          const v = (90 + Math.random() * (200 + lv * 55)) * (h / 520)
          parts.push({ x: cx + (Math.random() - 0.5) * FW * k * 0.7, y: mouth, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 190, t: 0, life: 0.8 + Math.random() * 1.3, s: 2.5 + Math.random() * 7, k: S.rarity === 'mythic' && i % 3 === 0 ? 'legendary' : S.rarity })
        }
        S.burst = 0
      }
      if (!calm && S.phase === 'show' && lv >= 3 && t < 4 + lv && Math.random() < 0.18 + lv * 0.07) parts.push({ x: Math.random() * w, y: -8, vx: (Math.random() - 0.5) * 26, vy: 50 + Math.random() * 80, g: 12, t: 0, life: 4, s: 2.5 + Math.random() * 5, k: Math.random() < 0.5 && lv >= 4 ? 'legendary' : S.rarity })
      if (!calm && lid > 6 && Math.random() < 0.35) parts.push({ x: cx + (Math.random() - 0.5) * FW * k * 0.62, y: mouth, vx: (Math.random() - 0.5) * 14, vy: -30 - Math.random() * 50, g: -8, t: 0, life: 1.6 + Math.random(), s: 1.5 + Math.random() * 3, k: S.rarity || 'legendary' })
      x.globalCompositeOperation = 'lighter'
      parts = parts.filter((p) => p.t < p.life && p.y < h + 20)
      for (const p of parts) {
        p.t += dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += p.g * dt
        p.vx *= 1 - dt * 0.9
        x.globalAlpha = clamp((1 - p.t / p.life) * 1.6) * (0.75 + 0.25 * Math.sin(p.t * 20 + p.s))
        x.drawImage(dot(p.k), p.x - p.s, p.y - p.s, p.s * 2, p.s * 2)
      }
      for (const d of dust) {
        if (!calm) d.y = (d.y - d.v * dt * 4 + 1) % 1
        x.globalAlpha = 0.16 + 0.14 * Math.sin(now / 900 + d.p)
        x.drawImage(dot('legendary'), d.x * w + Math.sin(now / 2400 + d.p) * 14, d.y * h, d.s * 3, d.s * 3)
      }
      x.globalAlpha = 1
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])

  return <canvas ref={ref} className="lt-cv" aria-hidden="true" />
}

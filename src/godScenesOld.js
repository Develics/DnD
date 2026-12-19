// Вхідні сцени старих богів (canvas, ~3–4 с). Кожна: (W, H) => { dur, draw(ctx, t) }.
import { bounce, clamp, drawGlow, easeIn, easeInOut, easeOut, easeOutBack, lerp, rng, rr, spark4 } from './fxKit'

const TAU = Math.PI * 2

/* ───── Chronaar: годинник перемотує час назад ───── */
export function chronaar(W, H) {
  const cx = W / 2
  const cy = H / 2
  const r = Math.min(W, H) * 0.34
  const R = rng(5)
  const grains = Array.from({ length: 80 }, () => ({ a: R() * TAU, r0: r * (0.15 + R() * 1.0), sp: 0.5 + R() * 1.1, s: 5 + R() * 11, d: R() * 1.0 }))
  const roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
  return {
    dur: 3.7,
    draw(ctx, t) {
      const env = clamp(t / 0.5) * (1 - clamp((t - 3.0) / 0.7))
      ctx.globalCompositeOperation = 'lighter'
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.6)
      g.addColorStop(0, `rgba(255,205,110,${0.3 * env})`)
      g.addColorStop(1, 'rgba(255,170,60,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      // піщинки часу летять проти годинникової стрілки
      for (const p of grains) {
        const u = t - p.d
        if (u < 0) continue
        const a = p.a - u * p.sp * 1.4
        const rad = p.r0 * (0.75 + 0.25 * Math.sin(u * 1.3 + p.a))
        drawGlow(ctx, 'gold', cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, p.s, env * 0.85)
      }
      ctx.globalCompositeOperation = 'source-over'

      ctx.save()
      ctx.translate(cx, cy)
      const pop = lerp(0.8, 1, easeOut(clamp(t / 0.9)))
      ctx.scale(pop, pop)
      ctx.globalAlpha = env
      ctx.shadowColor = 'rgba(255,200,90,.85)'
      ctx.shadowBlur = 14
      // зубчасте колесо
      ctx.save()
      ctx.rotate(t * 0.5)
      ctx.strokeStyle = 'rgba(214,160,60,.8)'
      ctx.lineWidth = 3
      ctx.beginPath()
      const teeth = 28
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i / (teeth * 2)) * TAU
        const rad = r * (i % 2 ? 1.08 : 1.16)
        const a2 = a + TAU / (teeth * 4)
        ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad)
        ctx.lineTo(Math.cos(a2) * rad, Math.sin(a2) * rad)
      }
      ctx.closePath()
      ctx.stroke()
      ctx.restore()
      ctx.strokeStyle = '#f2c14e'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, TAU)
      ctx.stroke()
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.86, 0, TAU)
      ctx.stroke()
      // поділки
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU
        const l = i % 5 === 0 ? 0.09 : 0.04
        ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2
        ctx.beginPath()
        ctx.moveTo(Math.sin(a) * r * 0.97, -Math.cos(a) * r * 0.97)
        ctx.lineTo(Math.sin(a) * r * (0.97 - l), -Math.cos(a) * r * (0.97 - l))
        ctx.stroke()
      }
      ctx.shadowBlur = 8
      ctx.fillStyle = '#ffe9a8'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `${r * 0.1}px Forum, Georgia, serif`
      roman.forEach((n, i) => {
        const a = (i / 12) * TAU
        ctx.fillText(n, Math.sin(a) * r * 0.7, -Math.cos(a) * r * 0.7)
      })
      // стрілки: хвилинна жене назад, потім зупиняється
      const rev = 1 - easeOut(clamp((t - 0.2) / 2.0))
      const min = -rev * TAU * 5
      const hour = min / 12 + (TAU * 2) / 12
      const hand = (a, len, w) => {
        ctx.strokeStyle = '#2a1b0c'
        ctx.lineWidth = w + 3
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(-Math.sin(a) * len * 0.12, Math.cos(a) * len * 0.12)
        ctx.lineTo(Math.sin(a) * len, -Math.cos(a) * len)
        ctx.stroke()
        ctx.strokeStyle = '#ffd978'
        ctx.lineWidth = w
        ctx.stroke()
      }
      hand(hour, r * 0.5, 8)
      hand(min, r * 0.78, 5)
      ctx.fillStyle = '#ffd978'
      ctx.beginPath()
      ctx.arc(0, 0, 9, 0, TAU)
      ctx.fill()
      ctx.restore()
      // дзвін: кільце розходиться, коли стрілки зупинились
      const c = t - 2.2
      if (c > 0 && c < 1.0) {
        ctx.strokeStyle = `rgba(255,225,150,${1 - c})`
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(cx, cy, r * (1 + c * 1.4), 0, TAU)
        ctx.stroke()
      }
    },
  }
}

/* ───── Veleziva: колоски виростають із землі ───── */
export function veleziva(W, H) {
  const R = rng(9)
  const N = 36
  const stalks = Array.from({ length: N }, (_, i) => ({
    x: ((i + 0.5) / N) * W + (R() - 0.5) * (W / N) * 0.8,
    h: H * (0.28 + R() * 0.4),
    lean: (R() - 0.5) * 80,
    delay: R() * 0.9,
    ph: R() * TAU,
    tone: R(),
  }))
  const dust = Array.from({ length: 50 }, () => ({ x: R() * W, y: H * (0.3 + R() * 0.7), vy: -(10 + R() * 30), ph: R() * TAU, s: 3 + R() * 6, d: R() * 1.5 }))
  return {
    dur: 3.8,
    draw(ctx, t) {
      // сонячне проміння згори
      ctx.globalCompositeOperation = 'lighter'
      const env = clamp(t / 0.8) * (1 - clamp((t - 3.2) / 0.6))
      const g = ctx.createRadialGradient(W * 0.5, -H * 0.1, 0, W * 0.5, -H * 0.1, H * 1.1)
      g.addColorStop(0, `rgba(255,225,130,${0.3 * env})`)
      g.addColorStop(1, 'rgba(255,200,80,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      for (const d of dust) {
        const u = t - d.d
        if (u < 0) continue
        drawGlow(ctx, 'gold', d.x + Math.sin(u * 1.4 + d.ph) * 20, d.y + d.vy * u, d.s, 0.6 * env)
      }
      ctx.globalCompositeOperation = 'source-over'
      ctx.lineCap = 'round'
      for (const s of stalks) {
        const u = t - s.delay
        if (u <= 0) continue
        const grow = easeOut(clamp(u / 1.2))
        const wind = Math.sin(t * 1.7 + s.ph) * 16 + Math.sin(t * 0.9 + s.x * 0.01) * 10
        const at = (k) => {
          const f = k * grow
          return [s.x + s.lean * f * f + wind * f * f, H + 6 - s.h * f]
        }
        // стебло
        ctx.strokeStyle = s.tone > 0.5 ? '#9bb653' : '#b8a548'
        ctx.lineWidth = 3
        ctx.beginPath()
        for (let k = 0; k <= 12; k++) {
          const [x, y] = at(k / 12)
          if (k) ctx.lineTo(x, y)
          else ctx.moveTo(x, y)
        }
        ctx.stroke()
        // листки
        ctx.fillStyle = '#86a342'
        for (const [k, side] of [[0.35, 1], [0.5, -1]]) {
          const [x, y] = at(k)
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.quadraticCurveTo(x + side * 26 * grow, y - 10, x + side * 40 * grow, y + 12)
          ctx.quadraticCurveTo(x + side * 16 * grow, y + 4, x, y)
          ctx.fill()
        }
        // колос
        const [tx, ty] = at(1)
        const [px, py] = at(0.9)
        const ang = Math.atan2(tx - px, py - ty)
        ctx.save()
        ctx.translate(tx, ty)
        ctx.rotate(ang)
        ctx.fillStyle = s.tone > 0.5 ? '#f0c95a' : '#e0ad3c'
        for (let i = 0; i < 8; i++) {
          const y = -i * 12 * grow
          for (const side of [-1, 1]) {
            ctx.beginPath()
            ctx.ellipse(side * 5, y + 4, 4, 9 * grow, side * 0.45, 0, TAU)
            ctx.fill()
          }
        }
        ctx.beginPath()
        ctx.ellipse(0, -100 * grow, 4, 10 * grow, 0, 0, TAU)
        ctx.fill()
        ctx.restore()
      }
    },
  }
}

/* ───── Logrian: портал між світами, сторінки книг летять крізь нього ───── */
export function logrian(W, H) {
  const R = rng(13)
  const u = Math.min(W, H)
  const cx = W * 0.5
  const cy = H * 0.5
  const pages = Array.from({ length: 26 }, () => ({
    delay: 0.45 + R() * 1.3,
    a0: R() * TAU,
    spin: (R() < 0.5 ? -1 : 1) * (0.8 + R() * 1.3),
    speed: 0.45 + R() * 0.5,
    ph: R() * TAU,
    s: 0.8 + R() * 0.6,
    rot: R() * TAU,
  }))
  return {
    dur: 3.9,
    draw(ctx, t) {
      const open = easeOutBack(clamp(t / 0.9))
      const close = 1 - easeIn(clamp((t - 3.0) / 0.8))
      const k = Math.max(0, open) * close
      ctx.globalCompositeOperation = 'lighter'
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, u * 0.5)
      g.addColorStop(0, `rgba(120,240,220,${0.28 * k})`)
      g.addColorStop(0.5, `rgba(110,150,255,${0.12 * k})`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      // портал: обертові дуги
      ctx.save()
      ctx.translate(cx, cy)
      ctx.scale(0.62, 1)
      ctx.lineCap = 'round'
      for (let i = 0; i < 4; i++) {
        const rad = u * (0.17 + i * 0.045) * k
        ctx.strokeStyle = i % 2 ? `rgba(255,225,150,${0.75 * k})` : `rgba(130,245,225,${0.85 * k})`
        ctx.lineWidth = 3.5 - i * 0.5
        ctx.shadowColor = i % 2 ? '#ffd27a' : '#5eead4'
        ctx.shadowBlur = 16
        ctx.beginPath()
        const a0 = t * (1.2 + i * 0.5) * (i % 2 ? -1 : 1)
        ctx.arc(0, 0, rad, a0, a0 + Math.PI * (1.2 + i * 0.15))
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(0, 0, rad, a0 + Math.PI * 1.5, a0 + Math.PI * 1.9)
        ctx.stroke()
      }
      ctx.restore()
      ctx.shadowBlur = 0
      ctx.globalCompositeOperation = 'source-over'
      // сторінки спіраллю вилітають із порталу
      for (const p of pages) {
        const v = t - p.delay
        if (v < 0 || v > 2.2) continue
        const f = v / 2.2
        const rad = easeIn(f) * Math.hypot(W, H) * 0.62 * p.speed + u * 0.05
        const a = p.a0 + v * p.spin
        const x = cx + Math.cos(a) * rad
        const y = cy + Math.sin(a) * rad * 0.75
        const pw = u * 0.07 * p.s * (0.4 + f)
        const ph = pw * 1.3
        const flap = Math.max(0.25, Math.abs(Math.cos(v * 7 + p.ph)))
        ctx.save()
        ctx.globalAlpha = Math.min(clamp(v / 0.2), 1 - clamp((f - 0.8) / 0.2))
        ctx.translate(x, y)
        ctx.rotate(p.rot + v * p.spin * 1.4)
        ctx.scale(flap, 1)
        ctx.shadowColor = 'rgba(0,0,0,.5)'
        ctx.shadowBlur = 8
        rr(ctx, -pw / 2, -ph / 2, pw, ph, 3)
        ctx.fillStyle = '#f2e7c9'
        ctx.fill()
        ctx.shadowColor = 'transparent'
        ctx.strokeStyle = 'rgba(110,80,40,.55)'
        ctx.lineWidth = 1.2
        for (let i = 0; i < 5; i++) {
          const ly = -ph / 2 + ph * (0.2 + i * 0.15)
          ctx.beginPath()
          ctx.moveTo(-pw * 0.36, ly)
          ctx.lineTo(pw * (i % 2 ? 0.1 : 0.34), ly)
          ctx.stroke()
        }
        ctx.restore()
      }
    },
  }
}

/* ───── Liorella: кубики падають і підстрибують, дощ золотих монет ───── */
export function liorella(W, H) {
  const R = rng(17)
  const u = Math.min(W, H)
  const size = u * 0.1
  const dice = Array.from({ length: 10 }, (_, i) => ({
    x: W * (0.12 + (i / 9) * 0.76) + (R() - 0.5) * 40,
    y1: H * (0.3 + R() * 0.45),
    delay: R() * 0.8,
    rot0: R() * TAU,
    spin: (R() < 0.5 ? -1 : 1) * (6 + R() * 6),
    face: 1 + Math.floor(R() * 6),
    col: R() < 0.5 ? ['#f5efe0', '#1b1b2a'] : ['#8e1b2a', '#f5efe0'],
  }))
  const coins = Array.from({ length: 46 }, () => ({ x: R() * W, delay: 1.0 + R() * 1.2, v: 260 + R() * 220, ph: R() * TAU, s: 9 + R() * 10 }))
  const pips = {
    1: [[0, 0]],
    2: [[-1, -1], [1, 1]],
    3: [[-1, -1], [0, 0], [1, 1]],
    4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
    6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  }
  const DROP = 0.9
  return {
    dur: 3.7,
    draw(ctx, t) {
      for (const d of dice) {
        const v = t - d.delay
        if (v < 0) continue
        const f = clamp(v / DROP)
        const y = lerp(-size * 2, d.y1, bounce(f))
        const rolling = f < 1
        const face = rolling ? 1 + (Math.floor(v * 14) % 6) : d.face
        const rot = rolling ? d.rot0 + v * d.spin * (1 - f * 0.8) : d.rot0 + d.spin * DROP * 0.35
        ctx.save()
        ctx.translate(d.x, y)
        ctx.rotate(rot)
        ctx.shadowColor = 'rgba(0,0,0,.55)'
        ctx.shadowBlur = 14
        ctx.shadowOffsetY = 6
        rr(ctx, -size / 2, -size / 2, size, size, size * 0.16)
        ctx.fillStyle = d.col[0]
        ctx.fill()
        ctx.shadowColor = 'transparent'
        ctx.strokeStyle = 'rgba(0,0,0,.35)'
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.fillStyle = d.col[1]
        for (const [px, py] of pips[face]) {
          ctx.beginPath()
          ctx.arc(px * size * 0.26, py * size * 0.26, size * 0.075, 0, TAU)
          ctx.fill()
        }
        ctx.restore()
      }
      // монети та іскри
      for (const c of coins) {
        const v = t - c.delay
        if (v < 0) continue
        const y = -20 + v * c.v
        if (y > H + 30) continue
        const flip = Math.abs(Math.cos(v * 6 + c.ph))
        ctx.save()
        ctx.translate(c.x + Math.sin(v * 2 + c.ph) * 18, y)
        ctx.scale(Math.max(0.12, flip), 1)
        ctx.shadowColor = 'rgba(255,200,80,.9)'
        ctx.shadowBlur = 10
        ctx.fillStyle = '#f2c14e'
        ctx.beginPath()
        ctx.arc(0, 0, c.s, 0, TAU)
        ctx.fill()
        ctx.shadowBlur = 0
        ctx.strokeStyle = '#a8761b'
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.fillStyle = '#a8761b'
        ctx.font = `${c.s * 1.2}px Georgia, serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('★', 0, 1)
        ctx.restore()
      }
    },
  }
}

/* ───── Krovar: криваві удари мечем ───── */
export function krovar(W, H) {
  const R = rng(23)
  const u = Math.min(W, H)
  const at = [0.25, 0.6, 0.95, 1.35, 1.75]
  const slashes = at.map((a, i) => {
    const left = i % 2 === 0
    const y0 = H * (0.1 + R() * 0.25)
    const y1 = H * (0.7 + R() * 0.25)
    return {
      at: a,
      x0: left ? -W * 0.05 : W * 1.05,
      y0: i % 2 ? y1 : y0,
      x1: left ? W * 1.05 : -W * 0.05,
      y1: i % 2 ? y0 : y1,
      bend: (R() - 0.5) * u * 0.5,
      w: u * (0.05 + R() * 0.03),
      sparks: Array.from({ length: 22 }, () => ({ s: R(), v: 120 + R() * 520, ang: (R() - 0.5) * 2.4, life: 0.5 + R() * 0.7 })),
    }
  })
  const embers = Array.from({ length: 50 }, () => ({ x: R() * W, d: R() * 1.5, v: 60 + R() * 140, ph: R() * TAU, s: 4 + R() * 8 }))
  const pt = (s, sl) => {
    const x = lerp(sl.x0, sl.x1, s)
    const y = lerp(sl.y0, sl.y1, s)
    const nx = -(sl.y1 - sl.y0)
    const ny = sl.x1 - sl.x0
    const len = Math.hypot(nx, ny)
    const b = Math.sin(s * Math.PI) * sl.bend
    return [x + (nx / len) * b, y + (ny / len) * b, (nx / len), (ny / len)]
  }
  return {
    dur: 3.2,
    draw(ctx, t) {
      // кривава віньєтка пульсує
      const env = clamp(t / 0.3) * (1 - clamp((t - 2.5) / 0.7))
      const pulse = 0.5 + 0.5 * Math.sin(t * 9)
      const g = ctx.createRadialGradient(W / 2, H / 2, u * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6)
      g.addColorStop(0, 'rgba(120,0,0,0)')
      g.addColorStop(1, `rgba(150,0,10,${(0.28 + pulse * 0.12) * env})`)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      ctx.globalCompositeOperation = 'lighter'
      for (const e of embers) {
        const v = t - e.d
        if (v < 0) continue
        drawGlow(ctx, 'red', e.x + Math.sin(v * 2 + e.ph) * 24, H + 10 - v * e.v, e.s, 0.7 * env)
      }
      for (const sl of slashes) {
        const v = t - sl.at
        if (v < 0) continue
        const p = easeOut(clamp(v / 0.16))
        const fade = 1 - clamp((v - 0.12) / 0.6)
        if (fade <= 0) continue
        if (v < 0.1) {
          ctx.fillStyle = `rgba(255,70,50,${0.16 * (1 - v / 0.1)})`
          ctx.fillRect(0, 0, W, H)
        }
        // загострений мазок
        const N = 26
        const left = []
        const right = []
        for (let i = 0; i <= N; i++) {
          const s = (i / N) * p
          const [x, y, nx, ny] = pt(s, sl)
          const w = Math.pow(Math.sin(Math.min(1, (i / N) * 1.0) * Math.PI), 0.7) * sl.w * (0.4 + 0.6 * (1 - (i / N) * 0.5))
          left.push([x + nx * w, y + ny * w])
          right.push([x - nx * w, y - ny * w])
        }
        for (const [scale, col] of [[1.5, `rgba(220,30,30,${0.45 * fade})`], [1, `rgba(255,120,90,${0.7 * fade})`], [0.4, `rgba(255,255,255,${fade})`]]) {
          ctx.fillStyle = col
          ctx.beginPath()
          left.forEach(([x, y], i) => {
            const [rx, ry] = right[i]
            const cxm = (x + rx) / 2
            const cym = (y + ry) / 2
            const px = cxm + (x - cxm) * scale
            const py = cym + (y - cym) * scale
            if (i) ctx.lineTo(px, py)
            else ctx.moveTo(px, py)
          })
          for (let i = N; i >= 0; i--) {
            const [x, y] = left[i]
            const [rx, ry] = right[i]
            const cxm = (x + rx) / 2
            const cym = (y + ry) / 2
            ctx.lineTo(cxm + (rx - cxm) * scale, cym + (ry - cym) * scale)
          }
          ctx.closePath()
          ctx.fill()
        }
        // іскри від клинка
        for (const sp of sl.sparks) {
          const life = v - 0.02
          if (life < 0 || life > sp.life) continue
          const [bx, by, nx, ny] = pt(sp.s, sl)
          const vx = (nx * Math.cos(sp.ang) - ny * Math.sin(sp.ang)) * sp.v
          const vy = (nx * Math.sin(sp.ang) + ny * Math.cos(sp.ang)) * sp.v
          const x = bx + vx * life
          const y = by + vy * life + 600 * life * life
          drawGlow(ctx, 'orange', x, y, 8 * (1 - life / sp.life) + 2, 1 - life / sp.life)
        }
      }
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

/* ───── Jarrok: завіса театру розсувається, конфеті й серпантин ───── */
export function jarrok(W, H) {
  const R = rng(31)
  const u = Math.min(W, H)
  const confetti = Array.from({ length: 150 }, () => ({
    a: -Math.PI / 2 + (R() - 0.5) * 2.6,
    v: 300 + R() * 700,
    w: 7 + R() * 8,
    h: 4 + R() * 6,
    spin: (R() - 0.5) * 16,
    ph: R() * TAU,
    col: ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#c77dff', '#ffffff'][Math.floor(R() * 6)],
  }))
  const streamers = Array.from({ length: 12 }, () => ({ a: -Math.PI / 2 + (R() - 0.5) * 2.2, v: 500 + R() * 500, col: ['#ef476f', '#ffd166', '#06d6a0', '#c77dff'][Math.floor(R() * 4)], ph: R() * TAU }))
  const OPEN = 0.3
  const open = (t) => easeInOut(clamp((t - OPEN) / 1.0))
  function curtain(ctx, side, t) {
    const o = open(t)
    const w = W / 2 + 40
    const x = side < 0 ? -o * (w + 20) : W / 2 - 40 + o * (w + 20)
    ctx.save()
    ctx.beginPath()
    ctx.rect(x, 0, w, H)
    ctx.clip()
    const folds = 14
    for (let i = 0; i < folds; i++) {
      const fx = x + (i / folds) * w
      const g = ctx.createLinearGradient(fx, 0, fx + w / folds, 0)
      g.addColorStop(0, '#4a0a14')
      g.addColorStop(0.5, `rgb(${150 + (i % 2) * 25},${14},${34})`)
      g.addColorStop(1, '#3c0710')
      ctx.fillStyle = g
      ctx.fillRect(fx, 0, w / folds + 1, H)
    }
    ctx.restore()
    // золотий кант унизу
    ctx.fillStyle = '#d9a441'
    ctx.fillRect(x, H - 14, w, 14)
  }
  return {
    dur: 3.7,
    draw(ctx, t) {
      // прожектори
      const env = clamp((t - 0.5) / 0.4) * (1 - clamp((t - 2.9) / 0.7))
      ctx.globalCompositeOperation = 'lighter'
      for (const s of [-1, 1]) {
        const sx = W / 2 + s * W * 0.42
        const tx = W / 2 + Math.sin(t * 1.4 + s) * W * 0.15
        const g = ctx.createLinearGradient(sx, 0, tx, H)
        g.addColorStop(0, `rgba(255,240,200,${0.22 * env})`)
        g.addColorStop(1, 'rgba(255,240,200,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.moveTo(sx - 20, 0)
        ctx.lineTo(sx + 20, 0)
        ctx.lineTo(tx + u * 0.35, H)
        ctx.lineTo(tx - u * 0.35, H)
        ctx.closePath()
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'
      // завіса: проявляється миттєво й розсувається
      ctx.globalAlpha = clamp(t / 0.12)
      curtain(ctx, -1, t)
      curtain(ctx, 1, t)
      ctx.globalAlpha = 1
      // конфеті
      const BURST = 0.75
      for (const c of confetti) {
        const v = t - BURST
        if (v < 0) continue
        const drag = 1 - Math.exp(-v * 2.4)
        const x = W / 2 + Math.cos(c.a) * c.v * 0.55 * drag + Math.sin(v * 3 + c.ph) * 14
        const y = H * 0.72 + Math.sin(c.a) * c.v * 0.55 * drag + 380 * v * v * 0.5 - 240 * (1 - Math.exp(-v * 2))
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(v * c.spin)
        ctx.scale(1, Math.max(0.15, Math.abs(Math.cos(v * 6 + c.ph))))
        ctx.fillStyle = c.col
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h)
        ctx.restore()
      }
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      for (const s of streamers) {
        const v = t - BURST
        if (v < 0) continue
        const L = clamp(v / 0.5)
        ctx.strokeStyle = s.col
        ctx.beginPath()
        for (let i = 0; i <= 20; i++) {
          const f = (i / 20) * L
          const x = W / 2 + Math.cos(s.a) * s.v * 0.7 * f + Math.sin(f * 14 + s.ph) * 18 * f
          const y = H * 0.72 + Math.sin(s.a) * s.v * 0.7 * f + 260 * f * f * (v + 0.4)
          if (i) ctx.lineTo(x, y)
          else ctx.moveTo(x, y)
        }
        ctx.stroke()
      }
    },
  }
}

/* ───── Grondar: молот б’є по ковадлу, сипляться іскри ───── */
export function grondar(W, H) {
  const R = rng(41)
  const u = Math.min(W, H)
  const ax = W / 2
  const ay = H * 0.66
  const L = u * 0.4
  const strikes = [0.65, 1.3, 1.95]
  const FI = 0.5 // кут удару
  const target = [ax - u * 0.02, ay - u * 0.045]
  const pivot = [target[0] + L * Math.cos(FI), target[1] - L * Math.sin(FI)]
  const sparks = strikes.map(() =>
    Array.from({ length: 60 }, () => ({ ang: -Math.PI / 2 + (R() - 0.5) * 2.6, v: 180 + R() * 620, life: 0.5 + R() * 0.9, s: 3 + R() * 6 }))
  )
  const embers = Array.from({ length: 40 }, () => ({ x: R() * W, d: R() * 1.6, v: 50 + R() * 120, ph: R() * TAU, s: 4 + R() * 7 }))
  const hammerAngle = (t) => {
    // цикл: підняти (0.4), удар (0.12), відскок (0.1)
    let phase = -0.95
    for (const s of strikes) {
      const v = t - (s - 0.55)
      if (v < 0) break
      if (v < 0.4) phase = lerp(-0.95, -1.2, easeOut(v / 0.4)) // замах
      else if (v < 0.55) phase = lerp(-1.2, FI, easeIn((v - 0.4) / 0.15))
      else if (v < 0.7) phase = lerp(FI, -0.35, easeOut((v - 0.55) / 0.15))
      else phase = -0.35
    }
    return phase
  }
  return {
    dur: 3.7,
    draw(ctx, t) {
      const env = clamp(t / 0.4) * (1 - clamp((t - 3.0) / 0.7))
      // жар
      ctx.globalCompositeOperation = 'lighter'
      const heat = strikes.reduce((m, s) => Math.max(m, Math.exp(-Math.max(0, t - s) * 4) * (t >= s ? 1 : 0)), 0)
      const g = ctx.createRadialGradient(target[0], target[1], 0, target[0], target[1], u * 0.7)
      g.addColorStop(0, `rgba(255,150,50,${(0.18 + heat * 0.4) * env})`)
      g.addColorStop(1, 'rgba(255,90,20,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      for (const e of embers) {
        const v = t - e.d
        if (v < 0) continue
        drawGlow(ctx, 'orange', e.x + Math.sin(v * 2 + e.ph) * 20, H + 10 - v * e.v, e.s, 0.6 * env)
      }
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = env
      // ковадло
      ctx.fillStyle = '#14171d'
      ctx.strokeStyle = '#7c8aa0'
      ctx.lineWidth = 2
      ctx.shadowColor = 'rgba(255,140,50,.5)'
      ctx.shadowBlur = 18
      ctx.beginPath()
      const aw = u * 0.34
      ctx.moveTo(ax - aw * 0.5, ay)
      ctx.lineTo(ax - aw * 0.95, ay - u * 0.005)
      ctx.lineTo(ax - aw * 0.5, ay - u * 0.045)
      ctx.lineTo(ax + aw * 0.55, ay - u * 0.045)
      ctx.lineTo(ax + aw * 0.55, ay)
      ctx.lineTo(ax + aw * 0.3, ay + u * 0.05)
      ctx.lineTo(ax + aw * 0.4, ay + u * 0.14)
      ctx.lineTo(ax - aw * 0.4, ay + u * 0.14)
      ctx.lineTo(ax - aw * 0.3, ay + u * 0.05)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.shadowBlur = 0
      // розжарена болванка
      const hot = 0.55 + 0.45 * heat + 0.1 * Math.sin(t * 8)
      const bg = ctx.createLinearGradient(ax - u * 0.1, 0, ax + u * 0.1, 0)
      bg.addColorStop(0, `rgba(255,${120 + 100 * hot},40,1)`)
      bg.addColorStop(1, `rgba(255,${200 + 40 * hot},120,1)`)
      ctx.fillStyle = bg
      ctx.shadowColor = '#ff8a2a'
      ctx.shadowBlur = 22 * hot
      rr(ctx, ax - u * 0.11, ay - u * 0.075, u * 0.2, u * 0.032, 6)
      ctx.fill()
      ctx.shadowBlur = 0
      // молот
      const a = hammerAngle(t)
      const head = [pivot[0] - L * Math.cos(a), pivot[1] + L * Math.sin(a)]
      ctx.lineCap = 'round'
      ctx.strokeStyle = '#2a1b0c'
      ctx.lineWidth = u * 0.026
      ctx.beginPath()
      ctx.moveTo(pivot[0], pivot[1])
      ctx.lineTo(head[0], head[1])
      ctx.stroke()
      ctx.strokeStyle = '#8a5a2b'
      ctx.lineWidth = u * 0.018
      ctx.stroke()
      ctx.save()
      ctx.translate(head[0], head[1])
      ctx.rotate(Math.atan2(head[1] - pivot[1], head[0] - pivot[0]) + Math.PI / 2)
      ctx.fillStyle = '#2b313c'
      ctx.strokeStyle = '#9aa7ba'
      ctx.lineWidth = 2
      rr(ctx, -u * 0.075, -u * 0.04, u * 0.15, u * 0.075, 6)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
      ctx.globalAlpha = 1
      // іскри й хвиля від ударів
      ctx.globalCompositeOperation = 'lighter'
      strikes.forEach((s, si) => {
        const v = t - s
        if (v < 0) return
        for (const sp of sparks[si]) {
          if (v > sp.life) continue
          const x = target[0] + Math.cos(sp.ang) * sp.v * v
          const y = target[1] + Math.sin(sp.ang) * sp.v * v + 900 * v * v * 0.5
          drawGlow(ctx, 'orange', x, y, sp.s * (1 - v / sp.life) + 1.5, 1 - v / sp.life)
        }
        if (v < 0.5) {
          ctx.strokeStyle = `rgba(255,190,110,${1 - v / 0.5})`
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.ellipse(target[0], target[1], u * 0.5 * (v / 0.5), u * 0.12 * (v / 0.5), 0, 0, TAU)
          ctx.stroke()
          drawGlow(ctx, 'orange', target[0], target[1], u * 0.25 * (1 - v / 0.5), 0.9 * (1 - v / 0.5))
        }
      })
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

/* ───── Elisara: квітка розкривається, пелюстки кружляють ───── */
function petal(ctx, s) {
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(s * 0.9, -s * 0.2, s * 0.8, -s * 1.0, 0, -s * 1.25)
  ctx.bezierCurveTo(-s * 0.8, -s * 1.0, -s * 0.9, -s * 0.2, 0, 0)
  ctx.fill()
}
export function elisara(W, H) {
  const R = rng(51)
  const u = Math.min(W, H)
  const cx = W / 2
  const cy = H * 0.5
  const petals = Array.from({ length: 80 }, () => ({
    x0: R() * W * 1.2 - W * 0.1,
    y0: -30 - R() * H * 0.5,
    vy: 90 + R() * 150,
    vx: 40 + R() * 90,
    amp: 20 + R() * 50,
    ph: R() * TAU,
    rot: R() * TAU,
    spin: (R() - 0.5) * 4,
    s: 10 + R() * 12,
    delay: R() * 1.8,
    tone: R(),
  }))
  const sparks = Array.from({ length: 36 }, () => ({ x: R() * W, y: R() * H, ph: R() * TAU, s: 4 + R() * 8 }))
  return {
    dur: 4.0,
    draw(ctx, t) {
      const env = clamp(t / 0.6) * (1 - clamp((t - 3.3) / 0.7))
      ctx.globalCompositeOperation = 'lighter'
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, u * 0.7)
      g.addColorStop(0, `rgba(255,170,205,${0.3 * env})`)
      g.addColorStop(1, 'rgba(255,150,200,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = 'rgba(255,240,250,.9)'
      for (const s of sparks) {
        const a = 0.5 + 0.5 * Math.sin(t * 4 + s.ph)
        ctx.globalAlpha = a * env
        spark4(ctx, s.x, s.y, s.s * (0.5 + a * 0.6))
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      // квітка: шари пелюсток розкриваються й обертаються
      const bloom = easeOut(clamp((t - 0.1) / 1.2))
      const fade = 1 - clamp((t - 1.9) / 0.9)
      if (fade > 0) {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.globalAlpha = fade
        ctx.shadowColor = 'rgba(255,150,200,.8)'
        ctx.shadowBlur = 22
        for (let layer = 3; layer >= 0; layer--) {
          const n = 8
          const size = u * (0.1 + layer * 0.045) * bloom
          ctx.fillStyle = ['#ffe3ee', '#ffc4d9', '#ff9ebf', '#f27aa6'][layer]
          for (let i = 0; i < n; i++) {
            ctx.save()
            ctx.rotate((i / n) * TAU + layer * 0.4 + t * (0.25 - layer * 0.05))
            ctx.scale(1, 0.55 + 0.45 * bloom)
            petal(ctx, size)
            ctx.restore()
          }
        }
        ctx.fillStyle = '#ffe08a'
        ctx.beginPath()
        ctx.arc(0, 0, u * 0.03 * bloom, 0, TAU)
        ctx.fill()
        ctx.restore()
      }
      // пелюстки злітають і падають
      for (const p of petals) {
        const v = t - p.delay
        if (v < 0) continue
        const x = p.x0 + p.vx * v + Math.sin(v * 1.6 + p.ph) * p.amp
        const y = p.y0 + p.vy * v
        const flip = Math.max(0.3, Math.abs(Math.sin(v * 2.6 + p.ph)))
        ctx.save()
        ctx.globalAlpha = 0.95 * Math.min(1, v / 0.4) * (y > H ? 0 : 1)
        ctx.translate(x, y)
        ctx.rotate(p.rot + v * p.spin)
        ctx.scale(1, flip)
        ctx.fillStyle = p.tone < 0.4 ? '#ffd9e6' : p.tone < 0.8 ? '#ffb3cf' : '#ff93b8'
        ctx.shadowColor = 'rgba(255,140,190,.5)'
        ctx.shadowBlur = 8
        petal(ctx, p.s)
        ctx.restore()
      }
    },
  }
}

/* ───── Demonic: вир хаосу з глітчем ───── */
export function demonic(W, H) {
  const R = rng(61)
  const u = Math.min(W, H)
  const cx = W / 2
  const cy = H / 2
  const ARMS = 5
  const PER = 46
  const shards = Array.from({ length: 26 }, () => ({ a: R() * TAU, v: 200 + R() * 600, s: 8 + R() * 22, rot: R() * TAU, d: 1.0 + R() * 1.0 }))
  const names = ['violet', 'pink', 'blue']
  return {
    dur: 3.7,
    draw(ctx, t) {
      const grow = easeOut(clamp(t / 1.5))
      const collapse = easeIn(clamp((t - 2.15) / 0.55))
      const env = 1 - clamp((t - 3.1) / 0.6)
      const scale = grow * (1 - collapse)
      ctx.globalCompositeOperation = 'lighter'
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, u * 0.7)
      g.addColorStop(0, `rgba(140,40,220,${0.32 * env * Math.max(scale, 0.2)})`)
      g.addColorStop(1, 'rgba(90,20,160,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      // спіральні рукави
      for (let a = 0; a < ARMS; a++) {
        const base = (a / ARMS) * TAU
        for (let k = 0; k < PER; k++) {
          const f = k / PER
          const ang = base + f * 5.2 - t * (3.4 - f * 1.5)
          const rad = f * u * 0.52 * scale
          const x = cx + Math.cos(ang) * rad
          const y = cy + Math.sin(ang) * rad * 0.88
          const sz = (4 + f * 20) * (0.6 + 0.4 * Math.sin(t * 6 + k))
          drawGlow(ctx, names[(a + k) % 3 === 0 ? 1 : a % 3 === 0 ? 2 : 0], x, y, sz, env * (0.35 + f * 0.6))
        }
      }
      // чорне ядро
      ctx.globalCompositeOperation = 'source-over'
      const core = u * 0.09 * scale * (1 + 0.1 * Math.sin(t * 12))
      ctx.fillStyle = 'rgba(8,0,18,.9)'
      ctx.shadowColor = '#c026d3'
      ctx.shadowBlur = 30
      ctx.beginPath()
      ctx.arc(cx, cy, core, 0, TAU)
      ctx.fill()
      ctx.shadowBlur = 0
      // глітч: кольорові смуги, що стрибають
      const gt = Math.floor(t * 14)
      const r2 = rng(gt * 7 + 3)
      ctx.globalCompositeOperation = 'lighter'
      if (t > 0.3 && t < 3.3 && r2() < 0.8) {
        const n = 3 + Math.floor(r2() * 4)
        for (let i = 0; i < n; i++) {
          const y = r2() * H
          const h = 4 + r2() * 26
          const x = r2() * W * 0.7
          const w = W * (0.15 + r2() * 0.5)
          ctx.fillStyle = r2() < 0.5 ? `rgba(255,40,200,${0.1 * env})` : `rgba(60,220,255,${0.09 * env})`
          ctx.fillRect(x, y, w, h)
        }
      }
      // розлами: гострі лінії, що вилітають із центру
      ctx.lineWidth = 2
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + gt * 0.05
        const len = u * (0.3 + r2() * 0.4) * grow
        ctx.strokeStyle = `rgba(220,90,255,${0.35 * env * (1 - collapse)})`
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(a) * core, cy + Math.sin(a) * core)
        let x = cx
        let y = cy
        for (let s = 1; s <= 5; s++) {
          x = cx + Math.cos(a + (r2() - 0.5) * 0.4) * (len * s) / 5
          y = cy + Math.sin(a + (r2() - 0.5) * 0.4) * (len * s) / 5
          ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      // уламки реальності після колапсу
      for (const s of shards) {
        const v = t - 2.7 - s.d * 0.1
        if (v < 0 || v > 1.0) continue
        ctx.save()
        ctx.translate(cx + Math.cos(s.a) * s.v * v, cy + Math.sin(s.a) * s.v * v)
        ctx.rotate(s.rot + v * 5)
        ctx.fillStyle = `rgba(210,110,255,${1 - v})`
        ctx.beginPath()
        ctx.moveTo(0, -s.s)
        ctx.lineTo(s.s * 0.5, s.s * 0.6)
        ctx.lineTo(-s.s * 0.6, s.s * 0.4)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      // спалах у момент колапсу
      const f = t - 2.7
      if (f > 0 && f < 0.3) {
        ctx.fillStyle = `rgba(240,200,255,${0.25 * (1 - f / 0.3)})`
        ctx.fillRect(0, 0, W, H)
      }
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

/* ───── Asterod: зорі складаються в сузір’я, планети на орбітах ───── */
export function asterod(W, H) {
  const R = rng(71)
  const u = Math.min(W, H)
  const cx = W / 2
  const cy = H / 2
  const stars = Array.from({ length: 110 }, () => ({ x: R() * W, y: R() * H, s: 1 + R() * 2.6, ph: R() * TAU, d: R() * 0.9 }))
  const mk = (x0, y0, n, spread) => Array.from({ length: n }, (_, i) => [x0 + i * spread * (0.7 + R() * 0.5), y0 + (R() - 0.5) * spread * 1.4])
  const consts = [mk(W * 0.06, H * 0.3, 6, W * 0.07), mk(W * 0.62, H * 0.12, 6, W * 0.06), mk(W * 0.3, H * 0.78, 6, W * 0.08)]
  const orbits = [
    { rx: u * 0.2, ry: u * 0.07, tilt: -0.4, sp: 1.6, s: 7, col: 'gold' },
    { rx: u * 0.32, ry: u * 0.11, tilt: -0.4, sp: 1.0, s: 10, col: 'blue' },
    { rx: u * 0.45, ry: u * 0.16, tilt: -0.4, sp: 0.6, s: 8, col: 'pink' },
  ]
  return {
    dur: 3.9,
    draw(ctx, t) {
      const env = clamp(t / 0.5) * (1 - clamp((t - 3.2) / 0.7))
      ctx.globalCompositeOperation = 'lighter'
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, u * 0.6)
      g.addColorStop(0, `rgba(120,150,255,${0.2 * env})`)
      g.addColorStop(1, 'rgba(60,70,160,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      for (const s of stars) {
        const v = t - s.d
        if (v < 0) continue
        const tw = 0.55 + 0.45 * Math.sin(t * 3 + s.ph)
        drawGlow(ctx, 'white', s.x, s.y, s.s * 3.2 * tw, env * Math.min(1, v * 2))
      }
      // сузір’я
      ctx.lineWidth = 1.6
      consts.forEach((pts, ci) => {
        const p = clamp((t - 0.5 - ci * 0.45) / 1.4)
        const segs = pts.length - 1
        ctx.strokeStyle = `rgba(190,215,255,${0.75 * env})`
        ctx.beginPath()
        for (let i = 0; i < pts.length; i++) {
          const f = clamp(p * segs - (i - 1))
          if (i === 0) ctx.moveTo(pts[0][0], pts[0][1])
          else if (f > 0) {
            const [ax, ay] = pts[i - 1]
            const [bx, by] = pts[i]
            ctx.lineTo(lerp(ax, bx, f), lerp(ay, by, f))
          }
        }
        ctx.stroke()
        pts.forEach(([x, y], i) => {
          if (p * segs >= i - 0.1) drawGlow(ctx, 'gold', x, y, 14 + 3 * Math.sin(t * 5 + i), env)
        })
      })
      // орбіти планет
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(orbits[0].tilt)
      const oe = clamp((t - 0.4) / 0.8) * env
      for (const o of orbits) {
        ctx.strokeStyle = `rgba(160,190,255,${0.4 * oe})`
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.ellipse(0, 0, o.rx, o.ry, 0, 0, TAU)
        ctx.stroke()
        const a = t * o.sp + o.rx
        drawGlow(ctx, o.col, Math.cos(a) * o.rx, Math.sin(a) * o.ry, o.s * 2.6, oe)
      }
      drawGlow(ctx, 'gold', 0, 0, u * 0.06 * (1 + 0.08 * Math.sin(t * 4)), oe)
      ctx.restore()
      // падаюча зірка
      const v = t - 2.3
      if (v > 0 && v < 0.9) {
        const f = v / 0.9
        const x = lerp(W * 0.9, W * 0.15, f)
        const y = lerp(H * 0.08, H * 0.6, f)
        for (let i = 0; i < 22; i++) {
          drawGlow(ctx, 'white', x + i * 12, y - i * 7, 14 * (1 - i / 22) + 2, (1 - i / 22) * (1 - f))
        }
      }
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

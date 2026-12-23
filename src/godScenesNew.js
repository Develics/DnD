// Вхідні сцени нових богів (canvas, ~3–4 с). Кожна: (W, H) => { dur, draw(ctx, t) }.
import { has, put } from './sceneArt'
import { bounce, clamp, drawGlow, easeInOut, easeOut, easeOutBack, lerp, rng, rr, spark4 } from './fxKit'

const TAU = Math.PI * 2

/* ───── Ogreh: розбите дзеркало, тріщини й уламки, що падають ───── */
export function ogreh(W, H) {
  const R = rng(81)
  const u = Math.min(W, H)
  const ix = W * 0.5 + (R() - 0.5) * W * 0.1
  const iy = H * 0.42
  const RAYS = 16
  const maxR = Math.hypot(W, H) * 0.6
  // промені тріщин
  const rays = Array.from({ length: RAYS }, (_, i) => {
    const a = (i / RAYS) * TAU + (R() - 0.5) * 0.3
    const len = maxR * (0.45 + R() * 0.55)
    const pts = [[ix, iy]]
    let x = ix
    let y = iy
    const steps = 14
    for (let s = 1; s <= steps; s++) {
      const aa = a + (R() - 0.5) * 0.35
      x += (Math.cos(aa) * len) / steps
      y += (Math.sin(aa) * len) / steps
      pts.push([x, y])
    }
    return pts
  })
  // кільцеві тріщини між променями
  const rings = [0.1, 0.2, 0.34, 0.5].map((f) =>
    rays.map((p) => {
      const i = Math.max(1, Math.floor(f * 14 + R() * 1.5))
      return p[Math.min(i, p.length - 1)]
    })
  )
  const shards = Array.from({ length: 46 }, () => {
    const a = R() * TAU
    const d = u * (0.05 + R() * 0.55)
    return {
      x: ix + Math.cos(a) * d,
      y: iy + Math.sin(a) * d * 0.85,
      s: 20 + R() * 55,
      rot: R() * TAU,
      spin: (R() - 0.5) * 5,
      vy: 0,
      delay: 1.35 + R() * 0.6,
      shape: [R(), R(), R()],
    }
  })
  const dist = (x, y) => Math.hypot(x - ix, y - iy)
  return {
    dur: 3.6,
    draw(ctx, t) {
      const flash = t > 0.35 && t < 0.6 ? 1 - (t - 0.35) / 0.25 : 0
      if (flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${0.08 * flash})`
        ctx.fillRect(0, 0, W, H)
      }
      // тьмяна пітьма «лиха» після удару
      const dark = clamp((t - 0.35) / 0.5) * (1 - clamp((t - 2.9) / 0.6))
      const g = ctx.createRadialGradient(ix, iy, 0, ix, iy, maxR)
      g.addColorStop(0, 'rgba(0,0,0,0)')
      g.addColorStop(1, `rgba(40,10,60,${0.35 * dark})`)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      const reach = easeOut(clamp((t - 0.35) / 0.55)) * maxR
      // осколки-скло: легкі дзеркальні плями, що потім падають
      for (const s of shards) {
        if (t < 0.9) continue
        const v = t - s.delay
        const born = clamp((t - 0.9) / 0.4)
        let x = s.x
        let y = s.y
        let rot = s.rot
        if (v > 0) {
          y += 700 * v * v * 0.5 + 40 * v
          rot += s.spin * v
        }
        if (dist(s.x, s.y) > reach) continue
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(rot)
        ctx.globalAlpha = born * (v > 0 ? 1 - clamp(v / 1.4) : 1)
        ctx.beginPath()
        ctx.moveTo(-s.s * (0.4 + s.shape[0] * 0.6), -s.s * 0.2)
        ctx.lineTo(s.s * (0.2 + s.shape[1] * 0.6), -s.s * (0.4 + s.shape[2] * 0.4))
        ctx.lineTo(s.s * 0.3, s.s * 0.6)
        ctx.closePath()
        const gg = ctx.createLinearGradient(-s.s, -s.s, s.s, s.s)
        gg.addColorStop(0, 'rgba(210,225,255,.28)')
        gg.addColorStop(0.5, 'rgba(130,150,200,.12)')
        gg.addColorStop(1, 'rgba(230,240,255,.32)')
        ctx.fillStyle = gg
        ctx.fill()
        ctx.strokeStyle = 'rgba(255,255,255,.7)'
        ctx.lineWidth = 1.2
        ctx.stroke()
        ctx.restore()
      }
      // тріщини: промені й кільця, видимі до відстані reach
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      const crack = (pts, w, col) => {
        ctx.strokeStyle = col
        ctx.lineWidth = w
        ctx.beginPath()
        let started = false
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, ay] = pts[i]
          const [bx, by] = pts[i + 1]
          const da = dist(ax, ay)
          if (da > reach) break
          const db = dist(bx, by)
          const f = db > reach ? (reach - da) / (db - da) : 1
          if (!started) {
            ctx.moveTo(ax, ay)
            started = true
          }
          ctx.lineTo(lerp(ax, bx, f), lerp(ay, by, f))
        }
        ctx.stroke()
      }
      const fadeOut = 1 - clamp((t - 2.8) / 0.7)
      ctx.globalAlpha = fadeOut
      ctx.shadowColor = 'rgba(190,210,255,.8)'
      ctx.shadowBlur = 8
      for (const p of rays) {
        crack(p, 3, 'rgba(10,10,25,.6)')
        crack(p, 1.5, 'rgba(255,255,255,.9)')
      }
      for (const ring of rings) {
        const closed = [...ring, ring[0]]
        // у кільці з’єднуємо сусідні точки прямими
        crack(closed, 1.2, 'rgba(235,240,255,.7)')
      }
      ctx.shadowBlur = 0
      ctx.globalAlpha = 1
      // точка удару
      if (t > 0.35) drawGlow(ctx, 'white', ix, iy, u * 0.05 * (1 + 0.15 * Math.sin(t * 20)), 0.8 * fadeOut)
    },
  }
}

/* ───── Grikk: корони сиплються згори, одна головна лягає криво ───── */
function crown(ctx, s, gem) {
  ctx.beginPath()
  ctx.moveTo(-s, s * 0.45)
  ctx.lineTo(-s, -s * 0.2)
  ctx.lineTo(-s * 0.55, s * 0.1)
  ctx.lineTo(-s * 0.28, -s * 0.5)
  ctx.lineTo(0, s * 0.05)
  ctx.lineTo(s * 0.28, -s * 0.5)
  ctx.lineTo(s * 0.55, s * 0.1)
  ctx.lineTo(s, -s * 0.2)
  ctx.lineTo(s, s * 0.45)
  ctx.closePath()
  const g = ctx.createLinearGradient(0, -s * 0.5, 0, s * 0.45)
  g.addColorStop(0, '#ffe38a')
  g.addColorStop(0.6, '#e2a92f')
  g.addColorStop(1, '#a8761b')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#5b3d0c'
  ctx.lineWidth = Math.max(1.5, s * 0.04)
  ctx.stroke()
  ctx.fillStyle = gem
  for (const [gx, gy] of [[0, 0.2], [-0.55, 0.28], [0.55, 0.28]]) {
    ctx.beginPath()
    ctx.arc(gx * s, gy * s, s * 0.11, 0, TAU)
    ctx.fill()
  }
}
export function grikk(W, H) {
  const R = rng(91)
  const u = Math.min(W, H)
  const gems = ['#d6264e', '#2f7fe8', '#27c486']
  const crowns = Array.from({ length: 22 }, () => ({
    x: R() * W,
    delay: 0.2 + R() * 1.7,
    v: 260 + R() * 260,
    s: u * (0.03 + R() * R() * 0.07),
    rot: (R() - 0.5) * 1.5,
    spin: (R() - 0.5) * 5,
    ph: R() * TAU,
    gem: gems[Math.floor(R() * 3)],
  }))
  const coins = Array.from({ length: 34 }, () => ({ x: R() * W, delay: 1.3 + R() * 1.2, v: 220 + R() * 240, ph: R() * TAU, s: 8 + R() * 9 }))
  const sparkles = Array.from({ length: 24 }, () => ({ a: R() * TAU, d: u * (0.06 + R() * 0.2), ph: R() * TAU, s: 5 + R() * 9 }))
  const bx = W / 2
  const by = H * 0.52
  const bs = u * 0.17
  return {
    dur: 3.8,
    draw(ctx, t) {
      // прожектори на «короля»
      const env = clamp((t - 0.2) / 0.5) * (1 - clamp((t - 3.1) / 0.7))
      ctx.globalCompositeOperation = 'lighter'
      for (const s of [-1, 1]) {
        const sx = bx + s * W * 0.38
        const g = ctx.createLinearGradient(sx, 0, bx, by)
        g.addColorStop(0, `rgba(255,230,160,${0.28 * env})`)
        g.addColorStop(1, 'rgba(255,230,160,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.moveTo(sx - 16, 0)
        ctx.lineTo(sx + 16, 0)
        ctx.lineTo(bx + u * 0.22, by + u * 0.25)
        ctx.lineTo(bx - u * 0.22, by + u * 0.25)
        ctx.closePath()
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'
      // дрібні корони падають
      for (const c of crowns) {
        const v = t - c.delay
        if (v < 0) continue
        const y = -c.s * 2 + v * c.v + 280 * v * v * 0.5
        if (y > H + c.s * 2) continue
        ctx.save()
        ctx.translate(c.x + Math.sin(v * 2 + c.ph) * 24, y)
        ctx.rotate(c.rot + v * c.spin)
        ctx.shadowColor = 'rgba(0,0,0,.5)'
        ctx.shadowBlur = 8
        if (has()) put(ctx, 'crown', 0, 0, c.s * 1.25)
        else crown(ctx, c.s, c.gem)
        ctx.restore()
      }
      // головна корона: падає, відскакує й сідає криво
      const v = t - 0.5
      if (v > 0) {
        const f = clamp(v / 0.9)
        const y = lerp(-bs * 2, by, bounce(f))
        const rot = f < 1 ? lerp(-1.4, 0.22, easeOut(f)) : 0.22 + Math.sin((v - 0.9) * 9) * 0.05 * Math.exp(-(v - 0.9) * 3)
        const sc = 1 + (f >= 1 ? 0.06 * Math.exp(-(v - 0.9) * 4) * Math.sin((v - 0.9) * 14) : 0)
        ctx.save()
        ctx.translate(bx, y)
        ctx.rotate(rot)
        ctx.scale(sc, sc)
        ctx.shadowColor = 'rgba(255,200,70,.9)'
        ctx.shadowBlur = 32
        if (has()) put(ctx, 'crown', 0, 0, bs * 1.35)
        else crown(ctx, bs, '#d6264e')
        ctx.restore()
        // блиск
        ctx.globalCompositeOperation = 'lighter'
        if (v > 0.9) {
          ctx.fillStyle = 'rgba(255,245,200,.95)'
          for (const s of sparkles) {
            const a = 0.5 + 0.5 * Math.sin(t * 6 + s.ph)
            ctx.globalAlpha = a * env
            spark4(ctx, bx + Math.cos(s.a + t * 0.5) * (bs + s.d), by + Math.sin(s.a + t * 0.5) * (bs * 0.6 + s.d * 0.5), s.s * (0.5 + a))
          }
          ctx.globalAlpha = 1
          if (v < 1.2) drawGlow(ctx, 'gold', bx, by, bs * 3 * (1 - (v - 0.9) / 0.3), 0.9)
        }
        ctx.globalCompositeOperation = 'source-over'
      }
      // монети-обман: на лицьовій стороні знак питання
      for (const c of coins) {
        const w = t - c.delay
        if (w < 0) continue
        const y = -20 + w * c.v + 200 * w * w * 0.5
        if (y > H + 30) continue
        const flip = Math.cos(w * 6 + c.ph)
        ctx.save()
        ctx.translate(c.x + Math.sin(w * 2 + c.ph) * 18, y)
        if (has()) put(ctx, flip > 0 ? 'coin' : 'fake', 0, 0, c.s * 2.6, c.ph * 0.2, Math.max(0.1, Math.abs(flip)))
        ctx.restore()
      }
    },
  }
}

/* ───── Velma: свічки й душі, що підіймаються ───── */
function flame(ctx, x, y, h, flick) {
  const w = h * 0.34
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(flick * 0.12)
  const g = ctx.createRadialGradient(0, -h * 0.25, 0, 0, -h * 0.25, h * 0.75)
  g.addColorStop(0, 'rgba(255,255,235,1)')
  g.addColorStop(0.35, 'rgba(255,215,110,.95)')
  g.addColorStop(0.75, 'rgba(255,130,30,.55)')
  g.addColorStop(1, 'rgba(255,90,0,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(w, -h * 0.15, w * 0.7, -h * 0.65, flick * w * 0.3, -h)
  ctx.bezierCurveTo(-w * 0.7, -h * 0.65, -w, -h * 0.15, 0, 0)
  ctx.fill()
  ctx.restore()
}
export function velma(W, H) {
  const R = rng(101)
  const u = Math.min(W, H)
  const candles = Array.from({ length: 15 }, (_, i) => ({
    x: W * (0.05 + (i / 14) * 0.9) + (R() - 0.5) * 30,
    base: H * (0.78 + R() * 0.16),
    h: u * (0.07 + R() * 0.11),
    delay: R() * 1.1,
    ph: R() * TAU,
  }))
  const souls = Array.from({ length: 14 }, () => ({
    x: R() * W,
    y0: H * (0.55 + R() * 0.4),
    v: 90 + R() * 130,
    amp: 30 + R() * 60,
    ph: R() * TAU,
    s: 10 + R() * 12,
    delay: 0.6 + R() * 1.5,
  }))
  return {
    dur: 4.0,
    draw(ctx, t) {
      const env = 1 - clamp((t - 3.4) / 0.6)
      // холодний туман
      const g = ctx.createLinearGradient(0, H * 0.5, 0, H)
      g.addColorStop(0, 'rgba(40,70,90,0)')
      g.addColorStop(1, `rgba(60,100,120,${0.3 * clamp(t / 0.8) * env})`)
      ctx.fillStyle = g
      ctx.fillRect(0, H * 0.5, W, H * 0.5)
      // свічки
      for (const c of candles) {
        const v = t - c.delay
        if (v < 0) continue
        const k = easeOut(clamp(v / 0.5))
        const top = c.base - c.h * k
        ctx.fillStyle = '#e9dfc7'
        rr(ctx, c.x - 7, top, 14, c.h * k + 40, 3)
        ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,.35)'
        ctx.fillRect(c.x - 4, top, 3, c.h * k + 40)
        ctx.globalCompositeOperation = 'lighter'
        const flick = Math.sin(t * 9 + c.ph) * 0.6 + Math.sin(t * 15 + c.ph * 2) * 0.4
        drawGlow(ctx, 'orange', c.x, top - 14, u * 0.07 * k, 0.4 + 0.1 * flick)
        flame(ctx, c.x, top, u * 0.05 * k + 6, flick)
        ctx.globalCompositeOperation = 'source-over'
      }
      // душі підіймаються
      ctx.globalCompositeOperation = 'lighter'
      for (const s of souls) {
        const v = t - s.delay
        if (v < 0) continue
        const a = Math.min(1, v / 0.6) * (1 - clamp((v - 1.9) / 0.9))
        if (a <= 0) continue
        const trail = 26
        for (let i = trail; i >= 0; i--) {
          const f = i / trail
          const vv = v - f * 0.5
          const x = s.x + Math.sin(vv * 1.6 + s.ph) * s.amp
          const y = s.y0 - vv * s.v
          drawGlow(ctx, 'teal', x, y, s.s * (1 - f * 0.7), a * (1 - f) * 0.7)
        }
        const hx = s.x + Math.sin(v * 1.6 + s.ph) * s.amp
        const hy = s.y0 - v * s.v
        drawGlow(ctx, 'white', hx, hy, s.s * 1.2, a * 0.9)
        ctx.fillStyle = `rgba(30,60,60,${a * 0.8})`
        ctx.globalCompositeOperation = 'source-over'
        ctx.beginPath()
        ctx.arc(hx - s.s * 0.25, hy - s.s * 0.1, s.s * 0.13, 0, TAU)
        ctx.arc(hx + s.s * 0.25, hy - s.s * 0.1, s.s * 0.13, 0, TAU)
        ctx.fill()
        ctx.globalCompositeOperation = 'lighter'
      }
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

/* ───── Vehta: компас знаходить північ, дорога лягає крізь простір ───── */
export function vehta(W, H) {
  const R = rng(111)
  const u = Math.min(W, H)
  const cx = W / 2
  const cy = H * 0.46
  const r = u * 0.22
  const road = [
    [-W * 0.05, H * 0.95],
    [W * 0.28, H * 0.55],
    [W * 0.18, H * 0.25],
    [W * 0.5, H * 0.12],
    [W * 0.8, H * 0.3],
    [W * 0.7, H * 0.65],
    [W * 1.05, H * 0.8],
  ]
  // Catmull-Rom → точки шляху
  const pathPts = []
  for (let i = 0; i < road.length - 1; i++) {
    const p0 = road[Math.max(0, i - 1)]
    const p1 = road[i]
    const p2 = road[i + 1]
    const p3 = road[Math.min(road.length - 1, i + 2)]
    for (let k = 0; k < 24; k++) {
      const s = k / 24
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * s + (2 * a - 5 * b + 4 * c - d) * s * s + (-a + 3 * b - 3 * c + d) * s * s * s)
      pathPts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  const flies = Array.from({ length: 34 }, () => ({ x: R() * W, y: R() * H, ph: R() * TAU, s: 4 + R() * 6, sp: 0.5 + R() }))
  return {
    dur: 3.9,
    draw(ctx, t) {
      const env = clamp(t / 0.5) * (1 - clamp((t - 3.2) / 0.7))
      // дорога лягає
      const prog = easeInOut(clamp((t - 0.2) / 2.2))
      const n = Math.floor(pathPts.length * prog)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      if (n > 1) {
        for (const [w, col] of [[22, `rgba(90,70,40,${0.5 * env})`], [14, `rgba(160,130,80,${0.65 * env})`]]) {
          ctx.strokeStyle = col
          ctx.lineWidth = w
          ctx.beginPath()
          for (let i = 0; i < n; i++) {
            if (i) ctx.lineTo(pathPts[i][0], pathPts[i][1])
            else ctx.moveTo(pathPts[i][0], pathPts[i][1])
          }
          ctx.stroke()
        }
        ctx.setLineDash([16, 18])
        ctx.lineDashOffset = -t * 30
        ctx.strokeStyle = `rgba(255,236,170,${0.9 * env})`
        ctx.lineWidth = 3
        ctx.beginPath()
        for (let i = 0; i < n; i++) {
          if (i) ctx.lineTo(pathPts[i][0], pathPts[i][1])
          else ctx.moveTo(pathPts[i][0], pathPts[i][1])
        }
        ctx.stroke()
        ctx.setLineDash([])
        // ліхтарі вздовж дороги
        ctx.globalCompositeOperation = 'lighter'
        for (let i = 6; i < n; i += 22) {
          const [x, y] = pathPts[i]
          drawGlow(ctx, 'gold', x + 18, y - 14, 22 + 4 * Math.sin(t * 6 + i), env * 0.8)
        }
        // мандрівник-вогник на чолі
        const [hx, hy] = pathPts[n - 1]
        drawGlow(ctx, 'white', hx, hy, 26, env)
        ctx.globalCompositeOperation = 'source-over'
      }
      // світлячки
      ctx.globalCompositeOperation = 'lighter'
      for (const f of flies) drawGlow(ctx, 'gold', f.x + Math.sin(t * f.sp + f.ph) * 30, f.y + Math.cos(t * f.sp * 0.8 + f.ph) * 22, f.s * 2.2, env * (0.4 + 0.4 * Math.sin(t * 3 + f.ph)))
      ctx.globalCompositeOperation = 'source-over'
      // компас
      const pop = easeOutBack(clamp((t - 0.1) / 0.7))
      ctx.save()
      ctx.translate(cx, cy)
      ctx.scale(Math.max(0, pop), Math.max(0, pop))
      ctx.globalAlpha = env
      ctx.shadowColor = 'rgba(255,215,120,.8)'
      ctx.shadowBlur = 22
      ctx.fillStyle = 'rgba(14,12,24,.85)'
      ctx.beginPath()
      ctx.arc(0, 0, r * 1.08, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = '#f2c14e'
      ctx.lineWidth = 4
      ctx.stroke()
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.92, 0, TAU)
      ctx.stroke()
      ctx.shadowBlur = 0
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * TAU
        const l = i % 9 === 0 ? 0.14 : i % 3 === 0 ? 0.08 : 0.04
        ctx.strokeStyle = i % 9 === 0 ? '#ffe9a8' : 'rgba(242,193,78,.7)'
        ctx.lineWidth = i % 9 === 0 ? 2.5 : 1.2
        ctx.beginPath()
        ctx.moveTo(Math.sin(a) * r * 0.92, -Math.cos(a) * r * 0.92)
        ctx.lineTo(Math.sin(a) * r * (0.92 - l), -Math.cos(a) * r * (0.92 - l))
        ctx.stroke()
      }
      // роза вітрів
      ctx.fillStyle = 'rgba(242,193,78,.35)'
      for (let i = 0; i < 4; i++) {
        ctx.save()
        ctx.rotate((i * Math.PI) / 2)
        ctx.beginPath()
        ctx.moveTo(0, -r * 0.7)
        ctx.lineTo(r * 0.08, -r * 0.08)
        ctx.lineTo(-r * 0.08, -r * 0.08)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      ctx.fillStyle = '#ffe9a8'
      ctx.font = `${r * 0.2}px Forum, Georgia, serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ;[['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([c, d]) => {
        const a = (d * Math.PI) / 180
        ctx.fillText(c, Math.sin(a) * r * 0.62, -Math.cos(a) * r * 0.62)
      })
      // стрілка: крутиться, гойдається й знаходить північ
      const settle = clamp((t - 0.2) / 2.0)
      const ang = (1 - easeOut(settle)) * TAU * 3.5 + Math.sin(t * 13) * 0.3 * Math.exp(-Math.max(0, t - 1.4) * 2.8) * (settle > 0.3 ? 1 : 0)
      ctx.save()
      ctx.rotate(ang)
      ctx.fillStyle = '#d6264e'
      ctx.beginPath()
      ctx.moveTo(0, -r * 0.78)
      ctx.lineTo(r * 0.1, 0)
      ctx.lineTo(-r * 0.1, 0)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#e9e4d6'
      ctx.beginPath()
      ctx.moveTo(0, r * 0.78)
      ctx.lineTo(r * 0.1, 0)
      ctx.lineTo(-r * 0.1, 0)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      ctx.fillStyle = '#f2c14e'
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.07, 0, TAU)
      ctx.fill()
      ctx.restore()
    },
  }
}

/* ───── Tarven: стіна щитів виростає з-під землі, дзвінкі удари ───── */
export function tarven(W, H) {
  const R = rng(121)
  const u = Math.min(W, H)
  const N = W < H ? 5 : 7
  const S = Math.min(u * 0.19, (W * 0.94) / (N * 1.36 + 0.3))
  const gap = S * 1.36
  const y1 = H * 0.6
  const items = Array.from({ length: N }, (_, i) => {
    const k = i - (N - 1) / 2
    return { x: W / 2 + k * gap, k, y: y1 + Math.abs(k) * S * 0.05, s: S * (1.06 - Math.abs(k) * 0.022), delay: 0.15 + Math.abs(k) * 0.16 + R() * 0.04 }
  })
  // крайні щити позаду, середній — попереду
  const order = [...items].sort((a, b) => Math.abs(b.k) - Math.abs(a.k))
  const dust = items.flatMap((it) => Array.from({ length: 14 }, () => ({ x: it.x + (R() - 0.5) * S, d: it.delay + 0.4, a: -Math.PI + R() * Math.PI, v: S * (0.5 + R() * 2), s: S * (0.06 + R() * 0.16) })))
  const top = Math.max(...items.map((i) => i.delay))
  const flag = (ctx, x, y, w, h, t, ph) => {
    // вимпел полощеться на вітрі
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let i = 0; i <= 10; i++) ctx.lineTo(x + (w * i) / 10, y + Math.sin(t * 7 + ph - i * 0.7) * h * 0.16 * (i / 10) + (h * 0.5 * i) / 10)
    for (let i = 10; i >= 0; i--) ctx.lineTo(x + (w * i) / 10, y + h + Math.sin(t * 7 + ph - i * 0.7) * h * 0.16 * (i / 10) - (h * 0.5 * i) / 10)
    ctx.closePath()
    const g = ctx.createLinearGradient(x, 0, x + w, 0)
    g.addColorStop(0, '#c23a4c')
    g.addColorStop(0.5, '#7a1326')
    g.addColorStop(1, '#d05060')
    ctx.fillStyle = g
    ctx.fill()
  }
  return {
    dur: 3.8,
    draw(ctx, t) {
      const env = 1 - clamp((t - 3.2) / 0.6)
      ctx.globalAlpha = env
      // списи виростають над стіною
      items.forEach((it, i) => {
        const up = easeOutBack(clamp((t - 1.35 - i * 0.05) / 0.5))
        if (up <= 0.02) return
        const len = S * 2.7 * up
        ctx.save()
        ctx.translate(it.x + S * 0.5, it.y - S * 0.6)
        ctx.rotate(it.k * 0.045 + Math.sin(t * 1.7 + i) * 0.006)
        const w = S * 0.05
        const wd = ctx.createLinearGradient(-w, 0, w, 0)
        wd.addColorStop(0, '#2e1c0d')
        wd.addColorStop(0.4, '#a8773f')
        wd.addColorStop(1, '#3a2411')
        ctx.fillStyle = wd
        ctx.fillRect(-w / 2, -len, w, len)
        if (i % 2 === 1) flag(ctx, w / 2, -len + S * 0.1, S * 0.62, S * 0.3, t, i)
        const tip = ctx.createLinearGradient(-S * 0.09, 0, S * 0.09, 0)
        tip.addColorStop(0, '#5d6776')
        tip.addColorStop(0.48, '#f4f8ff')
        tip.addColorStop(0.52, '#8b96a8')
        tip.addColorStop(1, '#3a4250')
        ctx.fillStyle = tip
        ctx.beginPath()
        ctx.moveTo(0, -len - S * 0.42)
        ctx.quadraticCurveTo(S * 0.13, -len - S * 0.1, S * 0.035, -len + S * 0.05)
        ctx.lineTo(-S * 0.035, -len + S * 0.05)
        ctx.quadraticCurveTo(-S * 0.13, -len - S * 0.1, 0, -len - S * 0.42)
        ctx.fill()
        ctx.restore()
      })
      // щити виринають і б’ють об землю
      const sweep = (t - top - 0.75) / 0.75
      const sx = lerp(-W * 0.1, W * 1.1, sweep)
      for (const it of order) {
        const v = t - it.delay
        if (v < 0) continue
        const f = clamp(v / 0.45)
        const y = lerp(H + S * 2, it.y, easeOutBack(f)) + (v > 0.45 ? Math.sin((v - 0.45) * 40) * Math.exp(-(v - 0.45) * 12) * S * 0.05 : 0)
        const rot = (1 - f) * it.k * 0.12
        ctx.shadowColor = 'rgba(0,0,0,.75)'
        ctx.shadowBlur = S * 0.22
        if (has()) put(ctx, 'shield', it.x, y, it.s, rot)
        ctx.shadowBlur = 0
        // блиск біжить стіною
        const near = sweep > 0 && sweep < 1 ? Math.max(0, 1 - Math.abs(sx - it.x) / (S * 1.3)) : 0
        if (near > 0 && has()) {
          ctx.globalCompositeOperation = 'lighter'
          ctx.globalAlpha = near * 0.75 * env
          put(ctx, 'shield', it.x, y, it.s, rot)
          drawGlow(ctx, 'white', it.x, y - S * 0.28, S * 0.5 * near, 0.8 * near)
          ctx.globalCompositeOperation = 'source-over'
          ctx.globalAlpha = env
        }
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'lighter'
      for (const d of dust) {
        const v = t - d.d
        if (v < 0 || v > 0.9) continue
        drawGlow(ctx, 'gold', d.x + Math.cos(d.a) * d.v * v, y1 + S * 1.02 + Math.sin(d.a) * d.v * v * 0.35, d.s * (0.6 + v), (1 - v / 0.9) * 0.4 * env)
      }
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

/* ───── Azhepshnik: маестро простору, диригентська паличка, сітка гнеться, мотузки плетуть вузол ───── */
export function azhepshnik(W, H) {
  const u = Math.min(W, H)
  const cx = W / 2
  const cy = H / 2
  const beats = [0.55, 1.15, 1.75, 2.35].map((at, i) => ({ at, x: cx + [-0.16, -0.3, 0.3, 0.14][i] * u * 1.4, y: cy + [0.2, -0.05, -0.05, 0.22][i] * u }))
  const STEP = 26
  const batonAt = (t) => {
    // паличка малює «вісімку» диригента
    const a = t * 2.6
    return [cx + Math.sin(a) * u * 0.3, cy + Math.sin(a * 2) * u * 0.18]
  }
  const ropeCols = [['#7c3aed', '#d8b4fe'], ['#06b6d4', '#a5f3fc'], ['#f59e0b', '#fde68a']]
  const ropeAt = (i, s, t) => {
    const k = i + 1
    const conv = easeInOut(clamp((t - 2.3) / 0.8)) // наприкінці всі зводяться у вузол
    const x = cx + Math.sin(s * (2.2 + k * 0.6) + k * 1.3 + t * 0.6) * u * 0.45 * (1 - conv * 0.88)
    const y = cy + Math.sin(s * (1.6 + k * 0.4) + k * 2.1 - t * 0.5) * u * 0.28 * (1 - conv * 0.88)
    return [x, y]
  }
  const warp = (x, y, t) => {
    let dx = 0
    let dy = 0
    for (const b of beats) {
      const v = t - b.at
      if (v < 0 || v > 1.3) continue
      const front = v * u * 0.9
      const d = Math.hypot(x - b.x, y - b.y) + 0.001
      const amp = Math.exp(-(((d - front) / (u * 0.11)) ** 2)) * 26 * (1 - v / 1.3)
      dx += ((x - b.x) / d) * amp
      dy += ((y - b.y) / d) * amp
    }
    return [x + dx, y + dy]
  }
  return {
    dur: 3.9,
    draw(ctx, t) {
      const env = clamp(t / 0.4) * (1 - clamp((t - 3.2) / 0.7))
      ctx.globalCompositeOperation = 'lighter'
      // викривлена сітка простору
      const gs = u * 0.075
      ctx.lineWidth = 1.2
      ctx.strokeStyle = `rgba(150,130,255,${0.35 * env})`
      for (let gx = 0; gx <= W + gs; gx += gs) {
        ctx.beginPath()
        for (let y = 0; y <= H + STEP; y += STEP) {
          const [px, py] = warp(gx, y, t)
          if (y) ctx.lineTo(px, py)
          else ctx.moveTo(px, py)
        }
        ctx.stroke()
      }
      ctx.strokeStyle = `rgba(90,210,235,${0.3 * env})`
      for (let gy = 0; gy <= H + gs; gy += gs) {
        ctx.beginPath()
        for (let x = 0; x <= W + STEP; x += STEP) {
          const [px, py] = warp(x, gy, t)
          if (x) ctx.lineTo(px, py)
          else ctx.moveTo(px, py)
        }
        ctx.stroke()
      }
      // удари палички: кола розходяться
      for (const b of beats) {
        const v = t - b.at
        if (v < 0 || v > 1.1) continue
        ctx.strokeStyle = `rgba(230,210,255,${(1 - v / 1.1) * 0.9 * env})`
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.arc(b.x, b.y, v * u * 0.9, 0, TAU)
        ctx.stroke()
        if (v < 0.2) drawGlow(ctx, 'violet', b.x, b.y, u * 0.12 * (1 - v / 0.2), 1)
      }
      // мотузки: плетуться хвилями й зав’язуються у вузол
      ropeCols.forEach(([c1, c2], i) => {
        const head = clamp((t - 0.3 - i * 0.2) / 1.6)
        const tail = 1.4
        const pts = []
        for (let k = 0; k <= 70; k++) {
          const s = (k / 70) * tail * 3 + 0
          pts.push(s)
        }
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        for (const [w, col, dash] of [[9, c1, null], [3.2, c2, [4, 9]]]) {
          ctx.strokeStyle = col
          ctx.globalAlpha = 0.85 * env
          ctx.lineWidth = w
          ctx.shadowColor = c1
          ctx.shadowBlur = 14
          if (dash) {
            ctx.setLineDash(dash)
            ctx.lineDashOffset = -t * 40
          }
          ctx.beginPath()
          let first = true
          pts.forEach((s, k) => {
            const along = (k / 70) * head
            const [x, y] = ropeAt(i, along * 5 + (t - 0.3) * 0.9, t)
            const vis = clamp((head - k / 70) * 4)
            if (vis <= 0) return
            if (first) {
              ctx.moveTo(x, y)
              first = false
            } else ctx.lineTo(x, y)
          })
          ctx.stroke()
          ctx.setLineDash([])
          ctx.shadowBlur = 0
          ctx.globalAlpha = 1
        }
      })
      // кінець палички + її слід
      const [bx, by] = batonAt(t)
      for (let i = 14; i >= 0; i--) {
        const [tx, ty] = batonAt(t - i * 0.025)
        drawGlow(ctx, 'white', tx, ty, 16 * (1 - i / 15) + 3, env * (1 - i / 15))
      }
      drawGlow(ctx, 'violet', bx, by, 34, env)
      // вузол: спалах і кільце на завершення
      const kv = t - 2.9
      if (kv > 0 && kv < 0.6) {
        ctx.strokeStyle = `rgba(255,255,255,${1 - kv / 0.6})`
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.arc(cx, cy, u * 0.14 + kv * u * 0.5, 0, TAU)
        ctx.stroke()
        drawGlow(ctx, 'white', cx, cy, u * 0.2 * (1 - kv / 0.6), 0.9)
      }
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}


/* ───── Vesperea: два келихи сходяться в тості, вино злітає стрічкою, сиплються іскри свята ───── */
export function vesperea(W, H) {
  const R = rng(173)
  const u = Math.min(W, H)
  const cx = W * 0.5
  const cy = H * 0.52
  const HIT = 0.95
  const drops = Array.from({ length: 46 }, () => ({ a: -Math.PI / 2 + (R() - 0.5) * 2.5, v: u * (0.45 + R() * 0.95), s: u * (0.004 + R() * 0.011), d: R() * 0.12 }))
  const sparks = Array.from({ length: 70 }, () => ({ x: cx + (R() - 0.5) * W * 0.9, y: -20 - R() * H * 0.35, v: u * (0.22 + R() * 0.3), s: 5 + R() * 11, ph: R() * TAU, d: HIT + 0.1 + R() * 0.9, gold: R() < 0.7 }))
  const G = u * 0.17

  // келих: центр чаші в (0, 0), нахил задає полотно
  function goblet(ctx, side) {
    const g = ctx.createLinearGradient(-G * 0.6, 0, G * 0.6, 0)
    ;[[0, '#4d4a55'], [0.22, '#e9e4da'], [0.42, '#8d8a93'], [0.7, '#d8d2c6'], [1, '#3b3843']].forEach(([o, c]) => g.addColorStop(o, c))
    ctx.fillStyle = '#5a0d26'
    ctx.beginPath()
    ctx.ellipse(0, -G * 0.5, G * 0.5, G * 0.13, 0, 0, TAU)
    ctx.fill()
    ctx.fillStyle = g
    ctx.strokeStyle = '#17131c'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-G * 0.54, -G * 0.52)
    ctx.bezierCurveTo(-G * 0.56, G * 0.1, -G * 0.3, G * 0.34, -G * 0.08, G * 0.42)
    ctx.lineTo(-G * 0.05, G * 0.86)
    ctx.quadraticCurveTo(-G * 0.1, G * 0.98, -G * 0.38, G * 1.04)
    ctx.quadraticCurveTo(0, G * 1.16, G * 0.38, G * 1.04)
    ctx.quadraticCurveTo(G * 0.1, G * 0.98, G * 0.05, G * 0.86)
    ctx.lineTo(G * 0.08, G * 0.42)
    ctx.bezierCurveTo(G * 0.3, G * 0.34, G * 0.56, G * 0.1, G * 0.54, -G * 0.52)
    ctx.ellipse(0, -G * 0.52, G * 0.54, G * 0.14, 0, 0, Math.PI)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#c9a24d'
    ctx.lineWidth = G * 0.035
    ctx.beginPath()
    ctx.ellipse(0, -G * 0.1, G * 0.47, G * 0.12, 0, 0.1, Math.PI - 0.1)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, G * 0.62, G * 0.09, 0, TAU)
    ctx.fillStyle = side > 0 ? '#a11d3f' : '#c9a24d'
    ctx.fill()
  }
  // стрічка вина: спіраль, що розкручується з точки удару
  const ribbon = (k, s, t) => {
    const a = k * Math.PI + s * 4.6 + t * 0.7
    const r = u * (0.06 + s * 0.4) * (0.5 + 0.5 * easeOut(clamp(t / 1.2)))
    return [cx + Math.cos(a) * r * 1.35, cy - u * 0.16 + Math.sin(a) * r * 0.62 - s * u * 0.12 + Math.sin(t * 3 + s * 9) * u * 0.012]
  }
  return {
    dur: 3.7,
    draw(ctx, t) {
      const b = t - HIT
      const env = 1 - clamp((t - 2.9) / 0.7)
      // тепле світло застілля
      ctx.globalCompositeOperation = 'lighter'
      drawGlow(ctx, 'orange', cx, cy + u * 0.1, u * (0.55 + 0.04 * Math.sin(t * 9)), 0.34 * clamp(t / 0.5) * env)
      ctx.globalCompositeOperation = 'source-over'

      // вино
      if (b > 0) {
        const head = easeOut(clamp(b / 1.1))
        const tail = clamp((b - 1.35) / 0.9)
        // суцільна стрічка змінної товщини: темний край, тіло, відблиск
        for (let k = 0; k < 2; k++) {
          const N = 90
          const line = []
          for (let i = 0; i <= N; i++) {
            const s = lerp(tail, head, i / N)
            const [x, y] = ribbon(k, s, b)
            const [x2, y2] = ribbon(k, s + 0.01, b)
            const len = Math.hypot(x2 - x, y2 - y) || 1
            const w = u * 0.021 * Math.sin(Math.PI * (i / N)) ** 0.7 * (0.72 + 0.28 * Math.sin(s * 23 - b * 6 + k * 2)) + 0.6
            line.push([x, y, -(y2 - y) / len, (x2 - x) / len, w])
          }
          const shape = (grow, shift = 0) => {
            ctx.beginPath()
            line.forEach(([x, y, nx, ny, w], i) => ctx[i ? 'lineTo' : 'moveTo'](x + nx * (w * grow + shift * w), y + ny * (w * grow + shift * w)))
            for (let i = N; i >= 0; i--) {
              const [x, y, nx, ny, w] = line[i]
              ctx.lineTo(x - nx * (w * grow - shift * w), y - ny * (w * grow - shift * w))
            }
            ctx.closePath()
          }
          ctx.globalAlpha = env * 0.92
          ctx.shadowColor = 'rgba(160,20,60,.8)'
          ctx.shadowBlur = 18
          shape(1.12)
          ctx.fillStyle = '#3a0718'
          ctx.fill()
          ctx.shadowBlur = 0
          const g = ctx.createLinearGradient(cx - u * 0.5, cy - u * 0.5, cx + u * 0.5, cy)
          ;[[0, '#7d1233'], [0.35, '#b3264d'], [0.55, '#6b0e2b'], [0.8, '#c2365d'], [1, '#7d1233']].forEach(([o, c]) => g.addColorStop(o, c))
          shape(0.92)
          ctx.fillStyle = g
          ctx.fill()
          shape(0.13, -0.42)
          ctx.fillStyle = 'rgba(255,205,205,.55)'
          ctx.fill()
        }
        for (const d of drops) {
          const q = b - d.d
          if (q < 0) continue
          ctx.globalAlpha = env * (1 - clamp((q - 0.7) / 0.6))
          // крапля витягнута вздовж польоту
          const vx = Math.cos(d.a) * d.v
          const vy = Math.sin(d.a) * d.v + u * 2.2 * q
          ctx.save()
          ctx.translate(cx + vx * q, cy - G * 0.4 + Math.sin(d.a) * d.v * q + u * 1.1 * q * q)
          ctx.rotate(Math.atan2(vy, vx))
          ctx.fillStyle = '#8c1738'
          ctx.beginPath()
          ctx.ellipse(0, 0, d.s * (1 + Math.hypot(vx, vy) / u * 0.5), d.s * 0.75, 0, 0, TAU)
          ctx.fill()
          ctx.fillStyle = 'rgba(255,200,205,.7)'
          ctx.beginPath()
          ctx.ellipse(d.s * 0.2, -d.s * 0.25, d.s * 0.35, d.s * 0.16, 0, 0, TAU)
          ctx.fill()
          ctx.restore()
        }
        ctx.globalAlpha = 1
      }

      // келихи сходяться, відскакують і зависають
      const inn = easeInOut(clamp(t / HIT))
      const back = b > 0 ? Math.sin(clamp(b / 0.5) * Math.PI) * u * 0.05 : 0
      const drop = easeInOut(clamp((t - 2.7) / 0.9)) * H * 0.7
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.globalAlpha = clamp(t / 0.25)
        ctx.translate(cx + side * (lerp(W * 0.5 + G, G * 0.5, inn) + back), cy + Math.sin(inn * Math.PI) * u * 0.08 + drop)
        ctx.rotate(side * (lerp(0.1, -0.3, inn) + (b > 0 ? back / u * 3 : 0)))
        ctx.shadowColor = 'rgba(0,0,0,.6)'
        ctx.shadowBlur = 18
        goblet(ctx, side)
        ctx.restore()
      }

      // дзвін і золоті іскри
      ctx.globalCompositeOperation = 'lighter'
      if (b > 0 && b < 0.5) {
        drawGlow(ctx, 'white', cx, cy - G * 0.5, u * (0.1 + b * 0.7), 1 - b / 0.5)
        ctx.strokeStyle = `rgba(255,220,150,${0.8 * (1 - b / 0.5)})`
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(cx, cy - G * 0.5, u * (0.06 + b * 0.75), 0, TAU)
        ctx.stroke()
      }
      ctx.fillStyle = '#ffe7b0'
      for (const s of sparks) {
        const q = t - s.d
        if (q < 0) continue
        const x = s.x + Math.sin(q * 2.4 + s.ph) * 26
        const y = s.y + s.v * q + u * 0.1 * q * q
        const a = env * (0.45 + 0.55 * Math.abs(Math.sin(q * 5 + s.ph)))
        drawGlow(ctx, s.gold ? 'gold' : 'pink', x, y, s.s, a * 0.8)
        ctx.globalAlpha = a
        spark4(ctx, x, y, s.s * 0.6)
        ctx.globalAlpha = 1
      }
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

// Сцена вилуплення: яйце здригається, вкривається тріщинами, з них б’є світло, шкаралупа розлітається.
// Грає на весь екран через SceneCanvas (дим, сяйво, проміння), коли кубик обрав істоту.
import { clamp, drawGlow, easeOut, easeOutBack, lerp, rng } from './fxKit'

const TAU = Math.PI * 2
// де на картинці саме яйце: центр і півосі (частки картинки)
const SHAPE = {
  azure: [0.5, 0.42, 0.27, 0.38],
  cosmic: [0.5, 0.47, 0.28, 0.37],
  crystal: [0.51, 0.46, 0.3, 0.42],
  demonic: [0.5, 0.49, 0.27, 0.35],
  divine: [0.49, 0.46, 0.21, 0.29],
  frozen: [0.49, 0.51, 0.27, 0.37],
  runic: [0.5, 0.42, 0.27, 0.38],
  scaly: [0.49, 0.48, 0.35, 0.46],
  water: [0.49, 0.46, 0.23, 0.32],
  white: [0.5, 0.49, 0.26, 0.33],
}
const KNOCK = [0.3, 0.68, 1.02] // удари зсередини
const BURST = 1.38
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

export const hatchLook = (color) => {
  const c = rgb(color).map((x) => x / 255)
  return { tint: c.map((x) => 0.05 + x * 0.3), warm: c.map((x) => 0.45 + x * 0.55), light: [0.5, 0.47], hits: [[KNOCK[0], 0.15], [KNOCK[1], 0.28], [KNOCK[2], 0.42], [BURST, 1.1]], rays: 1.15 }
}

export const hatch = (img, id, color, name) => (W, H) => {
  const R = rng(name.length * 977 + id.length * 31)
  const u = Math.min(W, H)
  const D = Math.min(u * 0.98, 900)
  const [ex, ey, rx, ry] = SHAPE[id] || [0.5, 0.47, 0.27, 0.37]
  const cx = W / 2
  const cy = H * 0.47
  const x0 = cx - ex * D
  const y0 = cy - ey * D
  const A = rx * D
  const B = ry * D
  const [r, g, b] = rgb(color)
  const col = (a) => `rgba(${r},${g},${b},${a})`

  // картинка, що розчиняється в диму по краях, і саме яйце з м’яким краєм
  const cut = (paint) => {
    const c = document.createElement('canvas')
    c.width = c.height = Math.round(D)
    const x = c.getContext('2d')
    x.drawImage(img, 0, 0, D, D)
    x.globalCompositeOperation = 'destination-in'
    x.translate(ex * D, ey * D)
    paint(x)
    return c
  }
  const pic = cut((x) => {
    const gr = x.createRadialGradient(0, 0, 0, 0, 0, D * 0.56)
    gr.addColorStop(0.5, '#000')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = gr
    x.fillRect(-D, -D, D * 2, D * 2)
  })
  const egg = cut((x) => {
    x.scale(A, B)
    const gr = x.createRadialGradient(0, 0, 0, 0, 0, 1.05)
    gr.addColorStop(0.93, '#000')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = gr
    x.fillRect(-2, -2, 4, 4)
  })

  // шкаралупа: кільця й сектори з нерівними краями; тріщини йдуть якраз по цих краях
  const RING = [0, 0.36, 0.7, 1.04]
  const N = 9
  const P = RING.map((q, i) => Array.from({ length: N }, (_, j) => {
    if (!i) return [0, 0]
    const a = ((j + (i % 2) * 0.5 + (R() - 0.5) * 0.55) / N) * TAU
    const k = i === 3 ? 1.04 : q + (R() - 0.5) * 0.2
    return [Math.cos(a) * k * A, Math.sin(a) * k * B]
  }))
  const shards = []
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < N; j++) {
      const n = (j + 1) % N
      const pts = i ? [P[i][j], P[i + 1][j], P[i + 1][n], P[i][n]] : [P[0][0], P[1][j], P[1][n]]
      const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0])
      const a = Math.atan2(c[1], c[0]) + (R() - 0.5) * 0.5
      const v = u * (0.35 + R() * 0.75)
      shards.push({ pts, c, vx: Math.cos(a) * v, vy: Math.sin(a) * v - u * 0.22, spin: (R() - 0.5) * 9, z: 0.7 + R() * 1.1, flip: 3 + R() * 6 })
    }
  // відрізки тріщин у порядку від маківки
  const start = [A * 0.12, -B * 0.62]
  const jitter = (p, q) => {
    const m = [(p[0] + q[0]) / 2 + (R() - 0.5) * A * 0.1, (p[1] + q[1]) / 2 + (R() - 0.5) * B * 0.1]
    return [p, [(p[0] + m[0]) / 2 + (R() - 0.5) * A * 0.06, (p[1] + m[1]) / 2 + (R() - 0.5) * B * 0.05], m, q]
  }
  const cracks = []
  for (let i = 1; i <= 2; i++)
    for (let j = 0; j < N; j++) {
      cracks.push(jitter(P[i][j], P[i][(j + 1) % N]))
      cracks.push(jitter(P[i - 1][j], P[i][j]))
      if (i === 2) cracks.push(jitter(P[2][j], [P[3][j][0] * 0.95, P[3][j][1] * 0.95]))
    }
  const near = (c) => Math.hypot(c[0][0] - start[0], c[0][1] - start[1]) + Math.hypot(c[3][0] - start[0], c[3][1] - start[1])
  cracks.sort((p, q) => near(p) - near(q))
  const motes = Array.from({ length: 70 }, () => ({ a: R() * TAU, v: u * (0.15 + R() * 0.85), life: 0.6 + R() * 1.1, s: u * (0.006 + R() * 0.02) }))

  return {
    dur: 3.8,
    draw(ctx, t) {
      const shown = clamp(t / 0.35)
      const v = t - BURST
      const gone = v > 0 ? 1 - clamp(v / 0.5) : 1
      // здригання від ударів зсередини
      const rock = KNOCK.reduce((s, k, i) => s + (t > k ? Math.sin((t - k) * 34) * Math.exp(-(t - k) * 6.5) * (0.028 + i * 0.022) : 0), 0) + (t > 1.15 && v < 0 ? Math.sin(t * 90) * 0.012 : 0)
      const grow = 1 + 0.05 * easeOut(clamp(t / BURST))
      ctx.save()
      ctx.translate(cx, cy)
      ctx.scale(grow, grow)
      if (gone > 0) {
        ctx.globalAlpha = shown * gone
        ctx.drawImage(pic, x0 - cx, y0 - cy, D, D)
        ctx.globalAlpha = 1
      }
      if (v < 0) {
        ctx.translate(0, B * 0.92)
        ctx.rotate(rock)
        ctx.translate(0, -B * 0.92)
        if (Math.abs(rock) > 0.0015) {
          ctx.globalAlpha = shown
          ctx.drawImage(egg, x0 - cx, y0 - cy, D, D)
          ctx.globalAlpha = 1
        }
        // тріщини: з кожним ударом далі, світло всередині дедалі яскравіше
        const parts = [0.26, 0.6, 1]
        const open = KNOCK.reduce((s, k, i) => (t > k ? lerp(i ? parts[i - 1] : 0, parts[i], easeOut(clamp((t - k) / 0.22))) : s), 0)
        const heat = clamp((t - 0.4) / (BURST - 0.4)) ** 1.5
        ctx.lineJoin = ctx.lineCap = 'round'
        const n = open * cracks.length
        for (const [w, c, mode] of [[u * 0.0055, 'rgba(8,4,12,.85)', 'source-over'], [u * (0.004 + heat * 0.01), col(0.25 + heat * 0.35), 'lighter'], [u * (0.0012 + heat * 0.0032), `rgba(255,250,232,${0.35 + heat * 0.65})`, 'lighter']]) {
          ctx.globalCompositeOperation = mode
          ctx.strokeStyle = c
          ctx.lineWidth = w
          ctx.beginPath()
          for (let i = 0; i < n; i++) {
            const k = Math.min(1, n - i)
            const c4 = cracks[i]
            ctx.moveTo(c4[0][0], c4[0][1])
            for (let q = 1; q <= 3; q++) if (k > (q - 1) / 3) ctx.lineTo(c4[q][0], c4[q][1])
          }
          ctx.stroke()
        }
        drawGlow(ctx, 'white', 0, 0, A * 1.5 * heat, heat * 0.4)
        ctx.globalCompositeOperation = 'source-over'
      } else {
        // світло, що було всередині
        ctx.globalCompositeOperation = 'lighter'
        const k = Math.exp(-v * 2.6)
        const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, B * (1.1 + v * 1.2))
        gr.addColorStop(0, `rgba(255,252,240,${0.95 * k})`)
        gr.addColorStop(0.35, col(0.6 * k))
        gr.addColorStop(1, col(0))
        ctx.fillStyle = gr
        ctx.fillRect(-W, -H, W * 2, H * 2)
        ctx.globalCompositeOperation = 'source-over'
        // шкаралупа летить
        const fade = 1 - clamp((v - 0.55) / 0.75)
        if (fade > 0)
          for (const s of shards) {
            const e = v * (1 - v * 0.18)
            ctx.save()
            ctx.globalAlpha = fade
            ctx.translate(s.c[0] + s.vx * e, s.c[1] + s.vy * e + u * 0.75 * v * v)
            ctx.rotate(s.spin * v)
            const size = 1 + (s.z - 0.8) * v
            ctx.scale(size * (0.25 + 0.75 * Math.abs(Math.cos(v * s.flip))), size)
            ctx.beginPath()
            s.pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0] - s.c[0], p[1] - s.c[1]))
            ctx.closePath()
            ctx.save()
            ctx.clip()
            ctx.drawImage(egg, x0 - cx - s.c[0], y0 - cy - s.c[1], D, D)
            ctx.restore()
            ctx.strokeStyle = `rgba(255,248,225,${0.75 * fade})`
            ctx.lineWidth = u * 0.0028
            ctx.stroke()
            ctx.restore()
          }
        ctx.globalCompositeOperation = 'lighter'
        motes.forEach((m, i) => {
          if (v > m.life) return
          const q = v / m.life
          const far = m.v * (1 - (1 - q) ** 2.4)
          drawGlow(ctx, i % 3 ? 'gold' : 'white', Math.cos(m.a) * far, Math.sin(m.a) * far + u * 0.1 * v * v, m.s * (1 - q * 0.6), 1 - q)
        })
        ctx.globalCompositeOperation = 'source-over'
      }
      ctx.restore()
      // ім’я того, хто вилупився
      if (v > 0.32) {
        const e = clamp((v - 0.32) / 0.5)
        const k = easeOutBack(e)
        const fs = Math.min(u * 0.13, (W * 0.86) / Math.max(5, name.length) / 0.52)
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k)
        ctx.globalAlpha = e
        ctx.font = `400 ${fs}px Forum, Georgia, serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.shadowColor = 'rgba(0,0,0,.85)'
        ctx.shadowBlur = fs * 0.35
        ctx.fillStyle = '#1a0f22'
        ctx.fillText(name, 0, 0)
        ctx.shadowColor = col(1)
        ctx.shadowBlur = fs * 0.4
        const tg = ctx.createLinearGradient(0, -fs * 0.5, 0, fs * 0.45)
        tg.addColorStop(0, '#fffdf2')
        tg.addColorStop(1, '#f4cf7c')
        ctx.fillStyle = tg
        ctx.fillText(name, 0, 0)
        ctx.shadowBlur = 0
        ctx.fillText(name, 0, 0)
        ctx.restore()
      }
    },
  }
}

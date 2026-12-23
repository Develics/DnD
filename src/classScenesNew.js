// Інтро-сцени нових класів і раси (canvas, ~4 с): soul — печать рветься; beast — танець чотирьох духів; blood — кров і кажани.
import { clamp, drawGlow, easeIn, easeInOut, easeOut, lerp, rng } from './fxKit'

const TAU = Math.PI * 2

/* ───────────── Запечатана Душа ───────────── */
export function soulScene(W, H) {
  const R = rng(41)
  const cx = W / 2
  const cy = H / 2
  const S = Math.min(W, H)
  const BREAK = 1.75
  const step = clamp(S * 0.034, 20, 32)
  const ends = [[-40, H * 0.12], [W + 40, H * 0.2], [-40, H * 0.86], [W + 40, H * 0.8]]
  const links = ends.flatMap(([x0, y0], k) => {
    const n = Math.ceil(Math.hypot(cx - x0, cy - y0) / step)
    return Array.from({ length: n }, (_, i) => {
      const p = i / n
      const a = Math.atan2(cy - y0, cx - x0)
      const out = R() * TAU
      const v = 180 + R() * 520
      return { x: lerp(x0, cx, p), y: lerp(y0, cy, p), a, p, k, flat: i % 2, vx: Math.cos(out) * v, vy: Math.sin(out) * v - 160, spin: (R() - 0.5) * 14 }
    })
  })
  const motes = Array.from({ length: 70 }, () => ({ x: cx + (R() - 0.5) * S * 0.7, y: cy + S * (0.1 + R() * 0.4), v: 90 + R() * 230, s: 5 + R() * 16, d: BREAK + R() * 0.7, ph: R() * TAU }))
  const shards = Array.from({ length: 26 }, () => ({ a: R() * TAU, v: 160 + R() * 460, s: 6 + R() * 16, r: R() * TAU, w: (R() - 0.5) * 12 }))
  const tw = S * 0.13
  const th = S * 0.33

  function link(ctx, l, x, y, a) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a)
    const rx = step * 0.72
    const ry = l.flat ? step * 0.14 : step * 0.4
    ctx.lineWidth = step * 0.3
    ctx.strokeStyle = '#04060f'
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU)
    ctx.stroke()
    ctx.lineWidth = step * 0.17
    ctx.strokeStyle = '#a9bcd6'
    ctx.stroke()
    ctx.restore()
  }

  return {
    dur: 4,
    draw(ctx, t) {
      const b = t - BREAK
      const shake = b < 0 ? clamp((t - 0.9) / 0.85) * 5 : 0
      ctx.translate(Math.sin(t * 71) * shake, Math.cos(t * 83) * shake)
      ctx.globalCompositeOperation = 'lighter'
      drawGlow(ctx, 'blue', cx, cy, S * (0.35 + 0.1 * Math.sin(t * 5)), clamp(t / 1.2) * 0.5 * (b > 0 ? 1 - clamp(b / 1.8) : 1))
      ctx.globalCompositeOperation = 'source-over'

      // ланцюги натягуються до центру, потім розлітаються
      for (const l of links) {
        const born = l.p * 0.75
        if (t < born) continue
        if (b < 0) link(ctx, l, l.x, l.y + Math.sin(t * 9 + l.p * 12) * 3, l.a)
        else {
          ctx.globalAlpha = 1 - clamp((b - 0.35) / 0.8)
          if (ctx.globalAlpha > 0) link(ctx, l, l.x + l.vx * b, l.y + l.vy * b + 420 * b * b, l.a + l.spin * b)
          ctx.globalAlpha = 1
        }
      }

      // талісман із печаттю
      const inA = easeOut(clamp((t - 0.45) / 0.5))
      if (b < 0 && inA > 0) {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(-0.05)
        ctx.scale(lerp(1.7, 1, inA), lerp(1.7, 1, inA))
        ctx.globalAlpha = inA
        ctx.shadowColor = 'rgba(120,210,255,.9)'
        ctx.shadowBlur = 14 + clamp((t - 0.9) / 0.85) * 50
        ctx.fillStyle = '#eed9a4'
        ctx.fillRect(-tw / 2, -th / 2, tw, th)
        ctx.shadowBlur = 0
        ctx.strokeStyle = '#a81d18'
        ctx.lineWidth = 2.5
        ctx.strokeRect(-tw / 2 + 7, -th / 2 + 7, tw - 14, th - 14)
        ctx.fillStyle = '#a81d18'
        ctx.font = `900 ${tw * 0.68}px "Noto Serif CJK JP", "Yu Mincho", "SimSun", serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('封', 0, -th * 0.2)
        ctx.fillText('魂', 0, th * 0.16)
        // тріщини світла
        const cr = clamp((t - 1.05) / 0.65)
        if (cr > 0) {
          ctx.strokeStyle = `rgba(190,240,255,${cr})`
          ctx.lineWidth = 1 + cr * 3
          ctx.shadowColor = '#9fe4ff'
          ctx.shadowBlur = 16
          ctx.beginPath()
          ctx.moveTo(-tw * 0.1, -th * 0.5)
          ctx.lineTo(tw * 0.16, -th * 0.5 + th * 0.3 * cr)
          ctx.lineTo(-tw * 0.14, -th * 0.5 + th * 0.62 * cr)
          ctx.lineTo(tw * 0.1, -th * 0.5 + th * cr)
          ctx.stroke()
        }
        ctx.restore()
      }

      if (b >= 0) {
        // спалах, хвиля, уламки паперу, душа
        ctx.globalCompositeOperation = 'lighter'
        drawGlow(ctx, 'white', cx, cy, S * (0.3 + b * 1.6), (1 - clamp(b / 0.5)) * 0.95)
        ctx.strokeStyle = `rgba(150,225,255,${0.8 * (1 - clamp(b / 1.1))})`
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.arc(cx, cy, easeOut(clamp(b / 1.1)) * S * 0.62, 0, TAU)
        ctx.stroke()
        const live = clamp(b / 0.4) * (1 - clamp((b - 1.5) / 0.7))
        for (let k = 0; k < 9; k++) {
          const q = k / 8
          const x = cx + Math.sin(t * 4 + q * 5) * S * 0.035 * q
          const y = cy + S * 0.12 - q * S * 0.42 * clamp(b / 0.6)
          drawGlow(ctx, 'blue', x, y, S * (0.17 - q * 0.13), live * 0.75)
        }
        for (const s of [-1, 1]) drawGlow(ctx, 'white', cx + s * S * 0.035, cy + S * 0.05, S * 0.018, live)
        for (const m of motes) {
          const u = t - m.d
          if (u < 0) continue
          drawGlow(ctx, 'blue', m.x + Math.sin(u * 2 + m.ph) * 24, m.y - m.v * u, m.s, 0.9 * (1 - clamp(u / 1.7)))
        }
        ctx.globalCompositeOperation = 'source-over'
        for (const s of shards) {
          ctx.save()
          ctx.globalAlpha = 1 - clamp((b - 0.4) / 0.9)
          ctx.translate(cx + Math.cos(s.a) * s.v * b, cy + Math.sin(s.a) * s.v * b * 0.8 + 260 * b * b)
          ctx.rotate(s.r + s.w * b)
          ctx.scale(1, Math.cos(b * 7 + s.r))
          ctx.fillStyle = '#eed9a4'
          ctx.fillRect(-s.s / 2, -s.s / 2, s.s, s.s * 0.8)
          ctx.restore()
        }
      }
    },
  }
}

/* ───────────── Первісний Звір ───────────── */
export function beastScene(W, H) {
  const R = rng(63)
  const cx = W / 2
  const cy = H / 2
  const S = Math.min(W, H)
  const spirits = [
    { glow: 'teal', color: '#7fe3ff', ch: '龍' },
    { glow: 'orange', color: '#ffb35c', ch: '鳳' },
    { glow: 'violet', color: '#e0b0ff', ch: '狐' },
    { glow: 'green', color: '#b4f08a', ch: '蛇' },
  ].map((s, k) => ({ ...s, a0: -Math.PI * 0.75 + (k * Math.PI) / 2 }))
  const MEET = 2.35
  const sparks = Array.from({ length: 60 }, () => ({ a: R() * TAU, v: 120 + R() * 520, s: 4 + R() * 12, k: Math.floor(R() * 4) }))
  // положення духа в момент t: здаля по спіралі до центру
  const at = (s, t) => {
    const p = clamp(t / MEET)
    const r = lerp(Math.hypot(W, H) * 0.62, S * 0.03, easeInOut(p))
    const a = s.a0 + p * p * 7.4
    const wob = Math.sin(t * 8 + s.a0 * 3) * S * 0.028 * (1 - p)
    return [cx + Math.cos(a) * (r + wob), cy + Math.sin(a) * (r + wob) * 0.82]
  }
  return {
    dur: 4,
    draw(ctx, t) {
      ctx.globalCompositeOperation = 'lighter'
      const b = t - MEET
      for (const s of spirits) {
        const n = 46
        const fade = 1 - clamp(b / 0.25)
        if (fade > 0) {
          for (let i = n; i >= 0; i--) {
            const u = t - i * 0.017
            if (u < 0) continue
            const [x, y] = at(s, u)
            const q = 1 - i / n
            drawGlow(ctx, s.glow, x, y, S * (0.012 + q * 0.05), q * 0.55 * fade)
          }
          const [hx, hy] = at(s, t)
          drawGlow(ctx, 'white', hx, hy, S * 0.028, fade)
          ctx.globalAlpha = fade * clamp(t / 0.4)
          ctx.fillStyle = s.color
          ctx.font = `700 ${S * 0.07}px "Noto Serif CJK JP", "Yu Mincho", "SimSun", serif`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(s.ch, hx, hy - S * 0.075)
          ctx.globalAlpha = 1
        }
      }
      if (b > 0) {
        drawGlow(ctx, 'gold', cx, cy, S * (0.25 + b * 1.1), (1 - clamp(b / 0.9)) * 0.95)
        for (let k = 0; k < 4; k++) {
          const p = easeOut(clamp((b - k * 0.09) / 1.1))
          if (p <= 0 || p >= 1) continue
          ctx.globalAlpha = 1 - p
          ctx.strokeStyle = spirits[k].color
          ctx.lineWidth = 4
          ctx.beginPath()
          ctx.arc(cx, cy, p * S * (0.36 + k * 0.08), 0, TAU)
          ctx.stroke()
        }
        ctx.globalAlpha = 1
        for (const p of sparks) {
          const d = p.v * easeOut(clamp(b / 1.4))
          drawGlow(ctx, spirits[p.k].glow, cx + Math.cos(p.a) * d, cy + Math.sin(p.a) * d, p.s, 1 - clamp(b / 1.4))
        }
        const g = clamp(b / 0.25) * (1 - clamp((b - 0.95) / 0.6))
        const sc = lerp(1.6, 1, easeOut(clamp(b / 0.35)))
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(sc, sc)
        ctx.globalAlpha = g
        ctx.fillStyle = '#ffe9b0'
        ctx.shadowColor = '#ffb84a'
        ctx.shadowBlur = 40
        ctx.font = `900 ${S * 0.3}px "Noto Serif CJK JP", "Yu Mincho", "SimSun", serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('獸', 0, 0)
        ctx.restore()
      }
    },
  }
}

/* ───────────── Древній Вампір ───────────── */
function bat(ctx, x, y, s, flap, rot) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(s, s)
  const f = flap * 34
  ctx.beginPath()
  ctx.moveTo(0, -10)
  ctx.lineTo(4, -20)
  ctx.lineTo(7, -10)
  ctx.quadraticCurveTo(34, -f, 70, -f * 0.9)
  ctx.quadraticCurveTo(92, -f * 0.6, 112, -2)
  ctx.quadraticCurveTo(92, -6, 80, 8)
  ctx.quadraticCurveTo(66, -4, 52, 12)
  ctx.quadraticCurveTo(36, 2, 20, 18)
  ctx.quadraticCurveTo(8, 16, 0, 28)
  ctx.quadraticCurveTo(-8, 16, -20, 18)
  ctx.quadraticCurveTo(-36, 2, -52, 12)
  ctx.quadraticCurveTo(-66, -4, -80, 8)
  ctx.quadraticCurveTo(-92, -6, -112, -2)
  ctx.quadraticCurveTo(-92, -f * 0.6, -70, -f * 0.9)
  ctx.quadraticCurveTo(-34, -f, -7, -10)
  ctx.lineTo(-4, -20)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

export function bloodScene(W, H) {
  const R = rng(97)
  const cx = W / 2
  const cy = H * 0.46
  const S = Math.min(W, H)
  const BURST = 2.05
  const ribbons = Array.from({ length: 7 }, (_, k) => ({ x0: W * (0.04 + (k / 6) * 0.92), turn: (k % 2 ? 1 : -1) * (1.6 + R() * 1.4), d: R() * 0.35, w: 5 + R() * 9, ph: R() * TAU }))
  const bats = Array.from({ length: 34 }, () => {
    const a = R() * TAU
    return { a, v: S * (0.55 + R() * 0.9), s: S * (0.0004 + R() * 0.0011), ph: R() * TAU, f: 13 + R() * 9, d: R() * 0.3, bend: (R() - 0.5) * 1.4 }
  })
  const drops = Array.from({ length: 50 }, () => ({ a: R() * TAU, v: 100 + R() * 420, s: 2 + R() * 6 }))
  const orb = S * 0.15
  const point = (r, p) => {
    const e = easeInOut(p)
    const ang = r.ph + p * TAU * r.turn * 0.5
    const swirl = Math.sin(p * Math.PI) * S * 0.2
    return [lerp(r.x0, cx, e) + Math.cos(ang) * swirl, lerp(H + 30, cy, e) + Math.sin(ang) * swirl * 0.4]
  }
  return {
    dur: 4,
    draw(ctx, t) {
      const b = t - BURST
      // стрічки крові підіймаються й сплітаються в кулю
      if (b < 0.2) {
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        for (const r of ribbons) {
          const head = clamp((t - r.d) / 1.35)
          const tail = clamp((t - r.d - 0.75) / 1.1)
          if (head <= tail) continue
          for (const [w, c] of [[1, '#4a0410'], [0.62, '#b5101f'], [0.2, '#ff7a68']]) {
            ctx.strokeStyle = c
            ctx.lineWidth = r.w * w
            ctx.beginPath()
            for (let i = 0; i <= 36; i++) {
              const [x, y] = point(r, lerp(tail, head, i / 36))
              ctx[i ? 'lineTo' : 'moveTo'](x, y)
            }
            ctx.stroke()
          }
        }
      }
      const grow = easeOut(clamp((t - 0.85) / 1.1))
      if (grow > 0 && b < 0) {
        const pulse = 1 + 0.07 * Math.sin(t * 15) * clamp((t - 1.4) / 0.5)
        const r = orb * grow * pulse
        drawGlow(ctx, 'red', cx, cy, r * 3, 0.6)
        const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, 0, cx, cy, r)
        g.addColorStop(0, '#ff9d8a')
        g.addColorStop(0.35, '#d41626')
        g.addColorStop(1, '#3a020b')
        ctx.fillStyle = g
        ctx.beginPath()
        for (let i = 0; i <= 60; i++) {
          const a = (i / 60) * TAU
          const q = r * (1 + 0.035 * Math.sin(a * 5 + t * 7) + 0.025 * Math.sin(a * 3 - t * 5))
          ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q)
        }
        ctx.fill()
      }
      if (b >= 0) {
        drawGlow(ctx, 'red', cx, cy, S * (0.4 + b * 1.2), (1 - clamp(b / 0.8)) * 0.9)
        for (const d of drops) {
          const u = clamp(b / 1.2)
          ctx.globalAlpha = 1 - u
          ctx.fillStyle = '#c21424'
          ctx.beginPath()
          ctx.arc(cx + Math.cos(d.a) * d.v * easeOut(u), cy + Math.sin(d.a) * d.v * easeOut(u) + 260 * u * u, d.s, 0, TAU)
          ctx.fill()
        }
        // кажани розлітаються з кулі
        for (const k of bats) {
          const u = b - k.d * 0.6
          if (u < 0) continue
          const p = clamp(u / 1.8)
          const dist = k.v * (0.25 * easeOut(p) + 0.9 * easeIn(p) + 0.45 * p)
          const a = k.a + k.bend * p
          ctx.globalAlpha = clamp(u / 0.12) * (1 - clamp((p - 0.75) / 0.25))
          ctx.fillStyle = p < 0.12 ? '#8c0f1c' : '#12030a'
          ctx.shadowColor = 'rgba(255,60,50,.75)'
          ctx.shadowBlur = 9
          bat(ctx, cx + Math.cos(a) * dist, cy + Math.sin(a) * dist * 0.8 - 90 * p, k.s * (0.7 + p * 0.7), 0.35 + 0.95 * Math.sin(t * k.f + k.ph), Math.cos(a) * 0.35)
        }
        ctx.shadowBlur = 0
        ctx.globalAlpha = 1
      }
    },
  }
}

/* ───────────── Демон ───────────── */
export function demonScene(W, H) {
  const R = rng(131)
  const cx = W / 2
  const cy = H * 0.52
  const S = Math.min(W, H)
  const OPEN = 1.35
  const floor = Array.from({ length: 90 }, () => ({ x: R() * W, v: H * (0.25 + R() * 0.55), s: S * (0.02 + R() * 0.05), d: R() * 2.2, ph: R() * TAU, l: 0.7 + R() * 0.8 }))
  const orb = Array.from({ length: 60 }, () => ({ a: R() * TAU, r: R(), w: 2 + R() * 4, s: S * (0.02 + R() * 0.045) }))
  const burst = Array.from({ length: 80 }, () => ({ a: R() * TAU, v: S * (0.35 + R() * 1.1), s: S * (0.008 + R() * 0.02) }))
  // одне перетинчасте крило: k = 0 складене … 1 розгорнуте
  function wing(ctx, side, k) {
    const L = S * 0.62
    const tip = (i) => {
      const a = lerp(-1.45, [-1.02, -0.52, -0.08, 0.34][i], k)
      return [side * Math.cos(a) * L * [1.06, 1.12, 0.96, 0.72][i] * lerp(0.35, 1, k), Math.sin(a) * L * [1, 1.02, 0.9, 0.7][i]]
    }
    const el = [side * S * 0.16 * lerp(0.4, 1, k), -S * 0.3 * lerp(1.1, 1, k)]
    ctx.beginPath()
    ctx.moveTo(side * S * 0.02, 0)
    ctx.quadraticCurveTo(side * S * 0.05, -S * 0.2, ...el)
    const t0 = tip(0)
    ctx.quadraticCurveTo((el[0] + t0[0]) / 2, (el[1] + t0[1]) / 2 - S * 0.07, ...t0)
    for (let i = 0; i < 3; i++) {
      const a = tip(i)
      const b = tip(i + 1)
      ctx.quadraticCurveTo((a[0] + b[0]) / 2 * 0.74 + el[0] * 0.2, (a[1] + b[1]) / 2 * 0.74 + el[1] * 0.2, ...b)
    }
    ctx.quadraticCurveTo(side * S * 0.16, S * 0.1, side * S * 0.02, S * 0.1)
    ctx.closePath()
    ctx.fillStyle = 'rgba(12,4,8,.92)'
    ctx.shadowColor = '#ff5a1a'
    ctx.shadowBlur = 34
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = 'rgba(255,120,50,.85)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,90,40,.4)'
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      ctx.moveTo(...el)
      ctx.lineTo(...tip(i))
      ctx.stroke()
    }
  }
  return {
    dur: 3.9,
    draw(ctx, t) {
      const env = clamp(t / 0.3) * (1 - clamp((t - 3.1) / 0.8))
      const b = t - OPEN
      // темний силует крил
      const k = easeOut(clamp(b / 0.75))
      if (b > -0.25) {
        const flap = Math.sin(clamp((b - 0.8) / 2) * TAU * 1.5) * 0.09
        ctx.save()
        ctx.globalAlpha = env * clamp((b + 0.25) / 0.3)
        ctx.translate(cx, cy + S * 0.05 - k * S * 0.03)
        wing(ctx, -1, clamp(k + flap))
        wing(ctx, 1, clamp(k + flap))
        ctx.restore()
      }
      ctx.globalCompositeOperation = 'lighter'
      // полум’я знизу
      for (const f of floor) {
        const u = (t - f.d * 0.35 + 9) % f.l
        const p = u / f.l
        const x = f.x + Math.sin(u * 7 + f.ph) * 14 * p
        drawGlow(ctx, p < 0.35 ? 'orange' : 'red', x, H + 10 - f.v * p * 0.8, f.s * (1.7 - p), env * (1 - p) * 0.75)
      }
      // вогняна куля збирається в центрі
      const grow = easeInOut(clamp(t / OPEN))
      const hide = 1 - clamp(b / 0.3)
      if (hide > 0) {
        const r = S * 0.13 * grow
        drawGlow(ctx, 'orange', cx, cy, r * 2.4, 0.9 * hide)
        for (const o of orb) {
          const a = o.a + t * o.w
          const rr2 = r * (0.3 + o.r * 0.85)
          drawGlow(ctx, o.r > 0.5 ? 'red' : 'orange', cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2 * 0.9, o.s * grow, 0.55 * hide)
        }
        drawGlow(ctx, 'white', cx, cy, r * 0.8, 0.8 * hide)
      }
      if (b > 0) {
        drawGlow(ctx, 'orange', cx, cy, S * (0.25 + b * 1.5), (1 - clamp(b / 0.7)) * 0.95)
        ctx.strokeStyle = `rgba(255,150,60,${0.9 * (1 - clamp(b / 0.9))})`
        ctx.lineWidth = 6
        ctx.beginPath()
        ctx.arc(cx, cy, easeOut(clamp(b / 0.9)) * S * 0.7, 0, TAU)
        ctx.stroke()
        for (const p of burst) {
          const d = p.v * easeOut(clamp(b / 1.5))
          drawGlow(ctx, 'orange', cx + Math.cos(p.a) * d, cy + Math.sin(p.a) * d + 90 * b * b, p.s, 1 - clamp(b / 1.5))
        }
        // очі в темряві
        const eye = clamp((b - 0.35) / 0.3) * env
        for (const s of [-1, 1]) {
          drawGlow(ctx, 'red', cx + s * S * 0.035, cy - S * 0.09, S * 0.035, eye)
          drawGlow(ctx, 'white', cx + s * S * 0.035, cy - S * 0.09, S * 0.01, eye)
        }
      }
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

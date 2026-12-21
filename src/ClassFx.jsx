import SceneCanvas from './SceneCanvas'
import { clamp, easeIn, easeOut, glowSprite, jag, lerp, rng, rr } from './fxKit'
import { beastScene, bloodScene, soulScene } from './classScenesNew'
import './classfx.css'

/* Ефекти класів.
   ClassIntro: коротка сцена на весь екран, що грає один раз при відкритті класу (canvas, ~4 с):
     cards   — Майстер ігор: карти падають, лягають і здуваються геть;
     qi      — Культиватор: формація з тригамами, потік Ци й небесні блискавки;
     strings — Лялькар: нитки спускаються, на контролері танцює маріонетка й підіймається вгору;
     soul, beast, blood — Запечатана Душа, Первісний Звір, Древній Вампір (classScenesNew.js).
   Ambient: дрібні CSS-частинки поверх картинки (на картці та в портреті). */

/* ───────────── Карти ───────────── */
function cardsScene(W, H) {
  const R = rng(7)
  const cw = clamp(W * 0.058, 46, 88)
  const ch = cw * 1.4
  const suits = ['♠', '♥', '♦', '♣']
  const ranks = ['A', 'K', 'Q', 'J', '10', '9', '7']
  const cards = Array.from({ length: 30 }, () => {
    const x1 = lerp(W * 0.1, W * 0.9, R())
    const r1 = (R() - 0.5) * 1.3
    return {
      suit: suits[Math.floor(R() * 4)],
      rank: ranks[Math.floor(R() * ranks.length)],
      back: R() < 0.28,
      x0: x1 + (R() - 0.5) * W * 0.3,
      y0: -ch * (1 + R() * 3),
      x1,
      y1: lerp(H * 0.14, H * 0.86, R()),
      r0: (R() - 0.5) * 3,
      r1,
      spin: 2 + Math.floor(R() * 3),
      delay: R() * 0.9,
      ph: R() * 6.28,
      x2: W + cw * 2 + R() * W * 0.25,
      y2: lerp(-H * 0.3, H * 0.5, R()),
      r2: r1 + 3 + R() * 4,
    }
  })
  const FALL = 0.85
  const HOLD = 0.75
  const OUT = 1.05

  function face(ctx, c, front) {
    if (front) {
      rr(ctx, -cw / 2, -ch / 2, cw, ch, cw * 0.1)
      ctx.fillStyle = '#f6efd9'
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.lineWidth = 1.5
      ctx.strokeStyle = '#b8903a'
      ctx.stroke()
      const red = c.suit === '♥' || c.suit === '♦'
      ctx.fillStyle = red ? '#b3261e' : '#1b1b2a'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `${cw * 0.62}px Georgia, serif`
      ctx.fillText(c.suit, 0, cw * 0.04)
      ctx.font = `bold ${cw * 0.27}px Georgia, serif`
      for (const s of [1, -1]) {
        ctx.save()
        ctx.scale(s, s)
        ctx.fillText(c.rank, -cw * 0.31, -ch / 2 + cw * 0.26)
        ctx.font = `${cw * 0.22}px Georgia, serif`
        ctx.fillText(c.suit, -cw * 0.31, -ch / 2 + cw * 0.5)
        ctx.restore()
        ctx.font = `bold ${cw * 0.27}px Georgia, serif`
      }
    } else {
      rr(ctx, -cw / 2, -ch / 2, cw, ch, cw * 0.1)
      ctx.fillStyle = '#17205a'
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.lineWidth = 1.5
      ctx.strokeStyle = '#f0e6c8'
      ctx.stroke()
      ctx.save()
      rr(ctx, -cw / 2 + cw * 0.09, -ch / 2 + cw * 0.09, cw * 0.82, ch - cw * 0.18, cw * 0.06)
      ctx.clip()
      ctx.strokeStyle = 'rgba(217,164,65,.7)'
      ctx.lineWidth = 1
      const step = cw * 0.2
      for (let k = -ch; k < ch + cw; k += step) {
        ctx.beginPath()
        ctx.moveTo(-cw, k - cw)
        ctx.lineTo(cw, k + cw)
        ctx.moveTo(-cw, k + cw)
        ctx.lineTo(cw, k - cw)
        ctx.stroke()
      }
      ctx.restore()
    }
  }

  return {
    dur: 0.9 + FALL + HOLD + OUT + 0.05,
    draw(ctx, t) {
      for (const c of cards) {
        const u = t - c.delay
        if (u < 0) continue
        let x, y, rot, flip, alpha
        if (u < FALL) {
          const p = u / FALL
          x = lerp(c.x0, c.x1, easeOut(p)) + Math.sin(u * 9 + c.ph) * 14 * (1 - p)
          y = lerp(c.y0, c.y1, p * p)
          rot = lerp(c.r0, c.r1, p) + Math.sin(u * 8 + c.ph) * 0.25 * (1 - p)
          flip = c.spin * Math.PI * (1 - p)
          alpha = clamp(u / 0.12)
        } else if (u < FALL + HOLD) {
          const h = (u - FALL) / HOLD
          const b = clamp(h / 0.4)
          x = c.x1
          y = c.y1 - Math.sin(b * Math.PI) * 22 * (1 - b)
          rot = c.r1
          flip = 0
          alpha = 1
        } else {
          const p = clamp((u - FALL - HOLD) / OUT)
          const e = easeIn(p)
          x = lerp(c.x1, c.x2, e)
          y = lerp(c.y1, c.y2, e) + Math.sin(p * 9 + c.ph) * 30 * p
          rot = lerp(c.r1, c.r2, e)
          flip = Math.sin(p * 12 + c.ph) * 0.9
          alpha = 1 - clamp((p - 0.6) / 0.4)
        }
        const a = flip + (c.back ? Math.PI : 0)
        ctx.save()
        ctx.globalAlpha = alpha
        ctx.translate(x, y)
        ctx.rotate(rot)
        ctx.scale(Math.max(0.05, Math.abs(Math.cos(a))), 1)
        ctx.shadowColor = 'rgba(0,0,0,.6)'
        ctx.shadowBlur = 14
        ctx.shadowOffsetY = 6
        face(ctx, c, Math.cos(a) > 0)
        ctx.restore()
      }
    },
  }
}

/* ───────────── Ци ───────────── */
function qiScene(W, H) {
  const R = rng(21)
  const cx = W / 2
  const cy = H / 2
  const ring = Math.min(W, H) * 0.36
  const blue = glowSprite([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(190,225,255,.8)'], [0.6, 'rgba(120,170,255,.25)'], [1, 'rgba(120,170,255,0)']])
  const gold = glowSprite([[0, 'rgba(255,250,225,1)'], [0.25, 'rgba(255,215,120,.85)'], [0.6, 'rgba(230,160,50,.25)'], [1, 'rgba(230,160,50,0)']])
  const motes = Array.from({ length: 80 }, () => ({
    x0: R() * W,
    y0: H * (0.75 + R() * 0.4),
    vy: -(60 + R() * 150),
    amp: 10 + R() * 40,
    ph: R() * 6.28,
    size: 7 + R() * 22,
    gold: R() < 0.45,
    delay: R() * 1.3,
    life: 2.4 + R() * 1.3,
  }))
  const trigrams = ['☰', '☱', '☲', '☳', '☴', '☵', '☶', '☷']
  const strikes = [1.35, 1.95, 2.5].map((at) => {
    const ex = cx + (R() - 0.5) * ring * 0.5
    const ey = cy - ring * 0.1 + R() * ring * 0.2
    const sx = ex + (R() - 0.5) * ring * 0.9
    const main = jag(R, sx, -10, ex, ey, ring * 0.55, 6)
    const branches = [0, 1].map(() => {
      const i = 6 + Math.floor(R() * (main.length - 12))
      const [bx, by] = main[i]
      return jag(R, bx, by, bx + (R() - 0.5) * ring * 0.9, by + ring * (0.25 + R() * 0.3), ring * 0.25, 4)
    })
    return { at, ex, ey, main, branches }
  })
  const BOLT = 0.3

  function path(ctx, pts) {
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  }

  return {
    dur: 3.9,
    draw(ctx, t) {
      ctx.globalCompositeOperation = 'lighter'
      // м’яке сяйво за формацією
      const glow = clamp(t / 0.6) * (1 - clamp((t - 3) / 0.8))
      const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, ring * 1.5)
      gr.addColorStop(0, `rgba(170,205,255,${0.26 * glow})`)
      gr.addColorStop(0.5, `rgba(240,190,90,${0.1 * glow})`)
      gr.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = gr
      ctx.fillRect(0, 0, W, H)

      // Ци: світні вогники піднімаються
      for (const m of motes) {
        const u = t - m.delay
        if (u < 0 || u > m.life) continue
        const p = u / m.life
        const x = m.x0 + Math.sin(u * 1.6 + m.ph) * m.amp
        const y = m.y0 + m.vy * u
        const a = Math.sin(p * Math.PI) * 0.9
        ctx.globalAlpha = a
        const s = m.size * (0.6 + 0.6 * Math.sin(p * Math.PI))
        ctx.drawImage(m.gold ? gold : blue, x - s, y - s, s * 2, s * 2)
      }
      ctx.globalAlpha = 1

      // формація
      const fin = easeOut(clamp((t - 0.1) / 0.9))
      const fout = 1 - clamp((t - 2.9) / 0.9)
      const falpha = fin * fout
      if (falpha > 0.01) {
        const sc = lerp(0.75, 1, easeOut(clamp(t / 1.2))) * lerp(1, 1.18, 1 - fout)
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(sc, sc)
        ctx.globalAlpha = falpha
        ctx.shadowColor = 'rgba(255,200,90,.9)'
        ctx.shadowBlur = 16
        ctx.lineWidth = 2.4
        ctx.strokeStyle = '#f6cf6a'
        ctx.beginPath()
        ctx.arc(0, 0, ring, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fin)
        ctx.stroke()
        ctx.lineWidth = 1.4
        ctx.strokeStyle = '#a9d6ff'
        ctx.beginPath()
        ctx.arc(0, 0, ring * 0.84, -Math.PI / 2, -Math.PI / 2 - Math.PI * 2 * fin, true)
        ctx.stroke()
        // зірка: два квадрати
        ctx.save()
        ctx.rotate(-t * 0.35)
        ctx.strokeStyle = '#f6cf6a'
        ctx.lineWidth = 1.6
        const sr = ring * 0.62
        for (const o of [0, Math.PI / 4]) {
          ctx.beginPath()
          for (let k = 0; k <= 4; k++) {
            const ang = o + (k * Math.PI) / 2
            ctx[k ? 'lineTo' : 'moveTo'](Math.cos(ang) * sr, Math.sin(ang) * sr)
          }
          ctx.stroke()
        }
        ctx.restore()
        // тригами по колу
        ctx.shadowBlur = 10
        ctx.fillStyle = '#ffe9a8'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = `${ring * 0.17}px "Segoe UI Symbol", "DejaVu Sans", serif`
        const gAlpha = clamp((t - 0.6) / 0.6)
        ctx.globalAlpha = falpha * gAlpha
        trigrams.forEach((g, i) => {
          const ang = t * 0.4 + (i * Math.PI) / 4
          ctx.save()
          ctx.translate(Math.cos(ang) * ring * 0.92, Math.sin(ang) * ring * 0.92)
          ctx.rotate(ang + Math.PI / 2)
          ctx.fillText(g, 0, 0)
          ctx.restore()
        })
        // центральний ієрогліф
        ctx.globalAlpha = falpha * clamp((t - 0.9) / 0.6)
        ctx.shadowBlur = 28
        ctx.fillStyle = '#fff3c9'
        ctx.font = `${ring * 0.5}px "Forum", "Noto Serif CJK SC", "Microsoft YaHei", serif`
        ctx.fillText('道', 0, ring * 0.03)
        ctx.restore()
      }

      // небесні блискавки
      for (const s of strikes) {
        const u = t - s.at
        if (u < 0 || u > BOLT) continue
        const k = 1 - u / BOLT
        const flick = Math.sin(u * 70) > -0.35 ? 1 : 0.45
        ctx.fillStyle = `rgba(200,225,255,${0.12 * k})`
        ctx.fillRect(0, 0, W, H)
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        for (const [lw, col] of [[11, `rgba(110,170,255,${0.22 * k * flick})`], [4.5, `rgba(180,215,255,${0.6 * k * flick})`], [1.6, `rgba(255,255,255,${k * flick})`]]) {
          ctx.strokeStyle = col
          ctx.lineWidth = lw
          path(ctx, s.main)
          ctx.stroke()
          ctx.lineWidth = lw * 0.55
          for (const b of s.branches) {
            path(ctx, b)
            ctx.stroke()
          }
        }
        // удар
        const rp = u / BOLT
        ctx.strokeStyle = `rgba(190,220,255,${0.7 * k})`
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(s.ex, s.ey, ring * 0.45 * rp, ring * 0.14 * rp, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

/* ───────────── Маріонетка ───────────── */
function stringsScene(W, H) {
  const R = rng(33)
  const sc = clamp(H / 760, 0.75, 1.25)
  const threads = Array.from({ length: 16 }, () => ({
    x: R() * W,
    len: H * (0.3 + R() * 0.65),
    delay: R() * 0.7,
    ph: R() * 6.28,
    amp: 4 + R() * 12,
    bead: R() < 0.6,
  }))

  const P = (x, y) => [x, y]
  function limb(ctx, pts, w) {
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#2a1b0c'
    ctx.lineWidth = w + 3
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.stroke()
    ctx.strokeStyle = '#a07a45'
    ctx.lineWidth = w
    ctx.stroke()
  }
  function joint(ctx, [x, y], r) {
    ctx.fillStyle = '#e3b85a'
    ctx.strokeStyle = '#2a1b0c'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  return {
    dur: 4.4,
    draw(ctx, t) {
      // довгі нитки згори
      ctx.lineWidth = 1
      for (const th of threads) {
        const u = t - th.delay
        if (u < 0) continue
        const grow = easeOut(clamp(u / 0.7))
        const retract = easeIn(clamp((t - 3.2 - th.delay * 0.3) / 0.9))
        const len = th.len * grow * (1 - retract)
        if (len < 2) continue
        const xe = th.x + Math.sin(t * 1.6 + th.ph) * th.amp * grow
        ctx.strokeStyle = 'rgba(235,225,200,.4)'
        ctx.beginPath()
        ctx.moveTo(th.x, 0)
        ctx.quadraticCurveTo(th.x + (xe - th.x) * 0.2, len * 0.5, xe, len)
        ctx.stroke()
        if (th.bead) {
          ctx.fillStyle = '#e3b85a'
          ctx.beginPath()
          ctx.arc(xe, len, 3, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // контролер + маріонетка
      const down = easeOut(clamp(t / 0.9))
      const up = easeIn(clamp((t - 3.2) / 1.0))
      const baseY = lerp(-420 * sc, H * 0.06, down) - up * (H + 600)
      const cx = W / 2 + Math.sin(t * 0.9) * W * 0.03
      const alive = easeOut(clamp((t - 0.6) / 0.7)) // спершу висить мляво, потім оживає
      const tilt = Math.sin(t * 2.2) * 0.12 * alive
      const cs = Math.cos(tilt)
      const sn = Math.sin(tilt)
      const ctrl = (x, y) => [cx + (x * cs - y * sn) * sc, baseY + (x * sn + y * cs) * sc]

      const w = t * 4
      const lean = Math.sin(t * 2.2 + 0.5) * 0.12 * alive
      const hop = -Math.abs(Math.sin(w * 0.5)) * 14 * sc * alive
      const hip = P(cx + Math.sin(t * 1.1) * 30 * sc * alive, baseY + 290 * sc + hop)
      const neck = P(hip[0] + Math.sin(lean) * 70 * sc, hip[1] - Math.cos(lean) * 70 * sc)
      const head = P(neck[0] + Math.sin(lean) * 26 * sc, neck[1] - Math.cos(lean) * 26 * sc)
      const hr = 20 * sc
      const arm = (side) => {
        const sh = P(neck[0] + side * 19 * sc, neck[1] + 4 * sc)
        const a = side * (0.35 + 0.9 * Math.sin(w + (side > 0 ? 2.2 : 0)) * alive)
        const b = a + side * 0.5 * Math.sin(w + 1) * alive
        const el = P(sh[0] + Math.sin(a) * 46 * sc, sh[1] + Math.cos(a) * 46 * sc)
        const hd = P(el[0] + Math.sin(b) * 44 * sc, el[1] + Math.cos(b) * 44 * sc)
        return [sh, el, hd]
      }
      const leg = (side) => {
        const hp = P(hip[0] + side * 12 * sc, hip[1])
        const a = 0.35 * Math.sin(w + (side > 0 ? Math.PI : 0) + 0.3) * alive
        const b = a + 0.25 * Math.max(0, Math.sin(w + (side > 0 ? Math.PI : 0) - 0.6)) * alive
        const kn = P(hp[0] + Math.sin(a) * 52 * sc, hp[1] + Math.cos(a) * 52 * sc)
        const ft = P(kn[0] + Math.sin(b) * 52 * sc, kn[1] + Math.cos(b) * 52 * sc)
        return [hp, kn, ft]
      }
      const aL = arm(-1)
      const aR = arm(1)
      const lL = leg(-1)
      const lR = leg(1)

      // нитки до контролера
      ctx.strokeStyle = 'rgba(240,230,205,.8)'
      ctx.lineWidth = 1.2
      ctx.shadowColor = 'rgba(255,235,180,.7)'
      ctx.shadowBlur = 5
      const tie = (from, to) => {
        ctx.beginPath()
        ctx.moveTo(from[0], from[1])
        ctx.lineTo(to[0], to[1])
        ctx.stroke()
      }
      const headTop = P(head[0] - Math.sin(lean) * hr * 0.9, head[1] - Math.cos(lean) * hr * 0.9)
      tie(ctrl(-14, 0), headTop)
      tie(ctrl(14, 0), headTop)
      tie(ctrl(-56, 0), aL[2])
      tie(ctrl(56, 0), aR[2])
      tie(ctrl(-32, 18), lL[1])
      tie(ctrl(32, 18), lR[1])
      ctx.shadowBlur = 0

      // мотузка вгору й контролер
      const top = ctrl(0, 0)
      ctx.strokeStyle = 'rgba(200,185,150,.85)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(top[0], top[1])
      ctx.lineTo(top[0], -10)
      ctx.stroke()
      for (const [a, b, wd] of [[-60, 60, 7], [-36, 36, 6]]) {
        const y = wd === 7 ? 0 : 18
        const p1 = ctrl(a, y)
        const p2 = ctrl(b, y)
        ctx.lineCap = 'round'
        ctx.strokeStyle = '#2a1b0c'
        ctx.lineWidth = wd * sc + 3
        ctx.beginPath()
        ctx.moveTo(p1[0], p1[1])
        ctx.lineTo(p2[0], p2[1])
        ctx.stroke()
        ctx.strokeStyle = '#b98a4a'
        ctx.lineWidth = wd * sc
        ctx.stroke()
      }
      const a1 = ctrl(0, 0)
      const a2 = ctrl(0, 18)
      limb(ctx, [a1, a2], 4 * sc)

      // тіло
      ctx.shadowColor = 'rgba(0,0,0,.5)'
      ctx.shadowBlur = 10
      limb(ctx, lL, 9 * sc)
      limb(ctx, lR, 9 * sc)
      limb(ctx, aL, 8 * sc)
      limb(ctx, aR, 8 * sc)
      ctx.shadowBlur = 0
      ctx.lineCap = 'round'
      ctx.strokeStyle = '#2a1b0c'
      ctx.lineWidth = 27 * sc
      ctx.beginPath()
      ctx.moveTo(hip[0], hip[1])
      ctx.lineTo(neck[0], neck[1])
      ctx.stroke()
      ctx.strokeStyle = '#7a1f33'
      ctx.lineWidth = 23 * sc
      ctx.stroke()
      ctx.strokeStyle = '#e3b85a'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(hip[0], hip[1])
      ctx.lineTo(neck[0], neck[1])
      ctx.stroke()
      for (const j of [aL[1], aR[1], lL[1], lR[1], aL[2], aR[2], lL[2], lR[2]]) joint(ctx, j, 4.5 * sc)

      // голова
      ctx.save()
      ctx.translate(head[0], head[1])
      ctx.rotate(lean)
      ctx.fillStyle = '#efe3cc'
      ctx.strokeStyle = '#2a1b0c'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(0, 0, hr, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#1b1b2a'
      ctx.beginPath()
      ctx.arc(-hr * 0.35, -hr * 0.1, hr * 0.1, 0, Math.PI * 2)
      ctx.arc(hr * 0.35, -hr * 0.1, hr * 0.1, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(200,60,60,.45)'
      ctx.beginPath()
      ctx.arc(-hr * 0.55, hr * 0.25, hr * 0.14, 0, Math.PI * 2)
      ctx.arc(hr * 0.55, hr * 0.25, hr * 0.14, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#2a1b0c'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.arc(0, hr * 0.15, hr * 0.38, 0.2, Math.PI - 0.2)
      ctx.stroke()
      // капелюх
      ctx.fillStyle = '#1b1b2a'
      ctx.strokeStyle = '#e3b85a'
      ctx.lineWidth = 1.5
      ctx.fillRect(-hr * 0.8, -hr * 1.0, hr * 1.6, hr * 0.28)
      ctx.strokeRect(-hr * 0.8, -hr * 1.0, hr * 1.6, hr * 0.28)
      ctx.fillRect(-hr * 0.5, -hr * 1.75, hr, hr * 0.8)
      ctx.strokeRect(-hr * 0.5, -hr * 1.75, hr, hr * 0.8)
      ctx.restore()
    },
  }
}

const SCENES = { cards: cardsScene, qi: qiScene, strings: stringsScene, soul: soulScene, beast: beastScene, blood: bloodScene }

export function ClassIntro({ kind }) {
  return <SceneCanvas make={SCENES[kind]} />
}

/* Дрібні частинки поверх картинки (CSS) */
const AMB = { qi: 10, cards: 5, strings: 7, soul: 9, beast: 10, blood: 9 }
export function Ambient({ kind }) {
  const n = AMB[kind] || 0
  const R = rng(kind.length * 97 + n)
  return (
    <span className={`cl-amb cl-amb-${kind}`} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i
          key={i}
          style={{
            '--x': `${Math.round(6 + R() * 88)}%`,
            '--d': `${(-R() * 8).toFixed(2)}s`,
            '--t': `${(4.5 + R() * 5).toFixed(2)}s`,
            '--s': `${Math.round(6 + R() * 14)}px`,
            '--dx': `${Math.round((R() - 0.5) * 60)}px`,
            '--h': `${Math.round(38 + R() * 48)}%`,
            '--r': `${Math.round((R() - 0.5) * 50)}deg`,
          }}
        />
      ))}
    </span>
  )
}

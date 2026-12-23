import SceneCanvas from './SceneCanvas'
import { clamp, easeIn, easeInOut, easeOut, glowSprite, jag, lerp, rng, rr } from './fxKit'
import { has, put } from './sceneArt'
import { LOOK } from './sceneLook'
import { beastScene, bloodScene, demonScene, soulScene } from './classScenesNew'
import './classfx.css'

/* Ефекти класів.
   ClassIntro: коротка сцена на весь екран, що грає один раз при відкритті класу (canvas, ~4 с):
     cards   — Майстер ігор: карти падають, лягають і здуваються геть;
     qi      — Культиватор: формація з тригамами, потік Ци й небесні блискавки;
     strings — Лялькар: нитки спускаються, на контролері танцює маріонетка й підіймається вгору;
     soul, beast, blood, fire — Запечатана Душа, Первісний Звір, Древній Вампір, Демон (classScenesNew.js).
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
      gr.addColorStop(0, `rgba(120,170,255,${0.1 * glow})`)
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
        ctx.font = `${ring * 0.56}px "Forum", "Noto Serif CJK SC", "Microsoft YaHei", serif`
        ctx.fillText('道', 0, ring * 0.03)
        ctx.restore()
      }

      // небесні блискавки
      for (const s of strikes) {
        const u = t - s.at
        if (u < 0 || u > BOLT) continue
        const k = 1 - u / BOLT
        const flick = Math.sin(u * 70) > -0.35 ? 1 : 0.45
        ctx.fillStyle = `rgba(200,225,255,${0.035 * k})`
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
  const q = Math.min(H * 0.098, W * 0.15) // одиниця моделі ляльки в пікселях
  const threads = Array.from({ length: 22 }, () => ({ x: R() * W, len: H * (0.25 + R() * 0.7), delay: R() * 0.7, ph: R() * 6.28, amp: 4 + R() * 14, bead: R() < 0.7, near: R() }))
  const chips = Array.from({ length: 26 }, () => ({ x: W / 2 + (R() - 0.5) * q * 6, d: 0.9 + R() * 2, v: H * (0.05 + R() * 0.12), ph: R() * 6.28, s: q * (0.03 + R() * 0.05) }))
  // точка на кістці довжиною len під кутом a: 0 — висить униз, + праворуч
  const go = (p, a, len) => [p[0] + Math.sin(a) * len, p[1] + Math.cos(a) * len]
  const beat = (t, ph = 0) => Math.sin(t * 5.6 + ph)

  return {
    dur: 4.6,
    draw(ctx, t) {
      // довгі нитки згори
      for (const th of threads) {
        const v = t - th.delay
        if (v < 0) continue
        const grow = easeOut(clamp(v / 0.7))
        const retract = easeIn(clamp((t - 3.4 - th.delay * 0.3) / 0.9))
        const len = th.len * grow * (1 - retract)
        if (len < 2) continue
        const xe = th.x + Math.sin(t * 1.6 + th.ph) * th.amp * grow
        ctx.lineWidth = 0.7 + th.near * 1.1
        ctx.strokeStyle = `rgba(240,228,200,${0.2 + th.near * 0.35})`
        ctx.beginPath()
        ctx.moveTo(th.x, 0)
        ctx.quadraticCurveTo(th.x + (xe - th.x) * 0.2, len * 0.5, xe, len)
        ctx.stroke()
        if (th.bead) {
          ctx.fillStyle = '#f0c766'
          ctx.beginPath()
          ctx.arc(xe, len, 2 + th.near * 2.5, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      if (!has()) return

      const down = easeOut(clamp(t / 0.95))
      const up = easeIn(clamp((t - 3.55) / 0.95))
      const alive = easeInOut(clamp((t - 0.95) / 0.45)) * (1 - clamp((t - 3.35) / 0.25))
      // щойно лялька повисла, вона гойдається, як мертвий вантаж
      const limp = Math.sin((t - 0.55) * 7) * Math.exp(-Math.max(0, t - 0.55) * 1.9) * 0.3 * (1 - alive * 0.6)
      const cx = W / 2 + Math.sin(t * 1.2) * W * 0.018 * alive
      const cy = lerp(-H * 0.95, H * 0.115, down) - up * H * 1.35
      const tilt = beat(t, 0.4) * 0.17 * alive
      const ctrl = (x, y) => [cx + (x * Math.cos(tilt) - y * Math.sin(tilt)) * q, cy + (x * Math.sin(tilt) + y * Math.cos(tilt)) * q]

      const kick = Math.max(0, beat(t)) * alive
      const kick2 = Math.max(0, -beat(t)) * alive
      const hop = Math.abs(beat(t, 0.6)) * q * 0.2 * alive
      const lean = limp * 0.4 + beat(t, 0.9) * 0.12 * alive
      const neck = [cx + limp * q * 0.7 + beat(t, 0.5) * q * 0.16 * alive, cy + q * 2.95 - hop]
      // точка тулуба в екранних координатах (тулуб нахилений навколо шиї)
      const body = (x, y) => [neck[0] + (x * Math.cos(lean) - y * Math.sin(lean)) * q, neck[1] + (x * Math.sin(lean) + y * Math.cos(lean)) * q]
      const limb = (side) => {
        const sh = body(side * 0.4, 0.13)
        const raise = side > 0 ? kick : kick2
        const a = side * (0.16 + 0.35 * alive + 1.55 * raise) + limp * 0.8
        const b = a + side * (0.1 + (0.95 + 0.5 * beat(t * 2, side)) * alive * (0.35 + raise * 0.75)) + limp * 0.5
        const el = go(sh, a, 1.05 * q)
        const hd = go(el, b, 1.12 * q)
        const hp = body(side * 0.2, 1.36)
        const k = side > 0 ? kick2 : kick
        const c = side * (0.05 + 0.14 * alive + 0.72 * k) + limp * 0.7
        const d = c - side * (0.95 * k) + limp * 0.6
        const kn = go(hp, c, 1.05 * q)
        return { sh, a, b, el, hd, hp, c, d, kn }
      }
      const L = limb(-1)
      const Rr = limb(1)
      const nod = lean * 0.4 + beat(t, 1.6) * 0.14 * alive + limp * 0.7
      const crown = [neck[0] + Math.sin(nod) * q * 1.05, neck[1] - Math.cos(nod) * q * 1.05]

      // нитки
      ctx.shadowColor = 'rgba(255,236,190,.9)'
      ctx.shadowBlur = 6
      ctx.strokeStyle = 'rgba(255,246,222,.85)'
      ctx.lineWidth = Math.max(1, q * 0.014)
      const tie = (a, b, slack = 0) => {
        ctx.beginPath()
        ctx.moveTo(a[0], a[1])
        ctx.quadraticCurveTo((a[0] + b[0]) / 2 + slack, (a[1] + b[1]) / 2 + Math.abs(slack), b[0], b[1])
        ctx.stroke()
      }
      const top = ctrl(0, -0.2)
      tie([top[0], -20], top)
      tie(ctrl(-0.6, 0.45), L.kn, q * 0.25 * kick2)
      tie(ctrl(0.6, 0.45), Rr.kn, -q * 0.25 * kick)
      ctx.shadowBlur = 0

      // тіло: ноги, тулуб, голова, руки
      ctx.shadowColor = 'rgba(0,0,0,.6)'
      ctx.shadowBlur = q * 0.12
      for (const [l, s] of [[L, -1], [Rr, 1]]) {
        put(ctx, 'shin', l.kn[0], l.kn[1], q, -l.d, s)
        put(ctx, 'leg', l.hp[0], l.hp[1], q, -l.c, s)
      }
      put(ctx, 'body', neck[0], neck[1], q, lean)
      put(ctx, 'head', neck[0], neck[1] + q * 0.04, q, nod)
      for (const [l, s] of [[L, -1], [Rr, 1]]) {
        put(ctx, 'fore', l.el[0], l.el[1], q, -l.b, -s)
        put(ctx, 'arm', l.sh[0], l.sh[1], q, -l.a, s)
      }
      ctx.shadowColor = 'rgba(255,236,190,.9)'
      ctx.shadowBlur = 6
      tie(ctrl(-0.28, 0.12), crown)
      tie(ctrl(0.28, 0.12), crown)
      tie(ctrl(-1.06, 0.12), L.hd, -q * 0.3 * kick2)
      tie(ctrl(1.06, 0.12), Rr.hd, q * 0.3 * kick)
      ctx.shadowBlur = q * 0.15
      ctx.shadowColor = 'rgba(0,0,0,.6)'
      put(ctx, 'cross', cx, cy, q, tilt)
      ctx.shadowBlur = 0

      // золота стружка сиплеться в танці
      ctx.globalCompositeOperation = 'lighter'
      for (const c of chips) {
        const v = t - c.d
        if (v < 0 || v > 1.5) continue
        ctx.globalAlpha = Math.sin((v / 1.5) * Math.PI) * 0.9
        ctx.fillStyle = '#ffd98a'
        ctx.save()
        ctx.translate(c.x + Math.sin(v * 3 + c.ph) * q * 0.3, H * 0.42 + v * c.v * 2.4)
        ctx.rotate(v * 4 + c.ph)
        ctx.fillRect(-c.s, -c.s * 0.3, c.s * 2, c.s * 0.6)
        ctx.restore()
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

export const SCENES = { cards: cardsScene, qi: qiScene, strings: stringsScene, soul: soulScene, beast: beastScene, blood: bloodScene, fire: demonScene }

export function ClassIntro({ kind }) {
  return <SceneCanvas make={SCENES[kind]} look={LOOK[kind]} />
}

/* Дрібні частинки поверх картинки (CSS) */
const AMB = { qi: 10, cards: 5, strings: 7, soul: 9, beast: 10, blood: 9, fire: 14 }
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

// Справжні об’ємні кубики D&D на звичайному canvas: геометрія, світло на гранях, числа на своїх місцях і кидок.
// Без WebGL і бібліотек. Використовують головний екран, лоток кубиків, боги й казино.
import { rng, clamp, lerp } from './fxKit'

/* ---------- маленька математика: вектори й кватерніони ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => {
  const n = Math.hypot(...a) || 1
  return [a[0] / n, a[1] / n, a[2] / n]
}
export const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]
export const qAxis = (ax, ang) => {
  const u = unit(ax)
  const s = Math.sin(ang / 2)
  return [u[0] * s, u[1] * s, u[2] * s, Math.cos(ang / 2)]
}
const qRot = (q, v) => {
  const t = cross(q, v).map((x) => x * 2)
  const c = cross(q, t)
  return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]]
}
// обертання, що ставить базис (x, y, z) грані в екранний базис
const qBasis = (x, y, z) => {
  const m = [x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2]]
  const tr = m[0] + m[4] + m[8]
  let q
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2
    q = [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]
  } else if (m[0] > m[4] && m[0] > m[8]) {
    const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2
    q = [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]
  } else if (m[4] > m[8]) {
    const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2
    q = [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]
  } else {
    const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2
    q = [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s]
  }
  return q
}

/* ---------- геометрія ---------- */
const PHI = (1 + Math.sqrt(5)) / 2
const signs = (n) => Array.from({ length: 2 ** n }, (_, i) => Array.from({ length: n }, (_, k) => (i >> k) & 1 ? 1 : -1))
const VERTS = {
  4: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]],
  6: signs(3),
  8: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
  10: [...Array.from({ length: 10 }, (_, k) => [Math.cos((k * Math.PI) / 5), Math.sin((k * Math.PI) / 5), (k % 2 ? -1 : 1) * 0.1056 * 1.12]), [0, 0, 1.12], [0, 0, -1.12]],
  12: [...signs(3), ...signs(2).flatMap(([a, b]) => [[0, a / PHI, b * PHI], [a / PHI, b * PHI, 0], [a * PHI, 0, b / PHI]])],
  20: signs(2).flatMap(([a, b]) => [[0, a, b * PHI], [a, b * PHI, 0], [a * PHI, 0, b]]),
}
const FONT = { 4: 0.56, 6: 0.92, 8: 0.64, 10: 0.5, 12: 0.56, 20: 0.42 }

const cache = {}
export function solid(sides) {
  if (cache[sides]) return cache[sides]
  const raw = VERTS[sides]
  const R = Math.max(...raw.map((v) => Math.hypot(...v)))
  const V = raw.map((v) => v.map((x) => x / R))
  const faces = []
  const seen = new Set()
  for (let i = 0; i < V.length; i++)
    for (let j = i + 1; j < V.length; j++)
      for (let k = j + 1; k < V.length; k++) {
        let n = cross(sub(V[j], V[i]), sub(V[k], V[i]))
        if (Math.hypot(...n) < 1e-6) continue
        n = unit(n)
        let d = dot(n, V[i])
        if (d < 0) {
          n = n.map((x) => -x)
          d = -d
        }
        if (V.some((v) => dot(n, v) > d + 1e-4)) continue
        const on = V.map((v, x) => x).filter((x) => Math.abs(dot(n, V[x]) - d) < 1e-3)
        const key = on.join()
        if (seen.has(key)) continue
        seen.add(key)
        const c = on.reduce((a, x) => a.map((y, m) => y + V[x][m] / on.length), [0, 0, 0])
        const ref = unit(sub(V[on[0]], c))
        const side = cross(n, ref)
        const ring = on.sort((a, b) => {
          const A = sub(V[a], c)
          const B = sub(V[b], c)
          return Math.atan2(dot(A, side), dot(A, ref)) - Math.atan2(dot(B, side), dot(B, ref))
        })
        faces.push({ ring, n, c })
      }
  // протилежні грані в сумі дають sides + 1 (у d4 протилежних немає)
  const num = Array(faces.length).fill(0)
  const R0 = rng(sides * 7 + 3)
  const order = faces.map((_, i) => i).sort((a, b) => faces[b].n[2] - faces[a].n[2] || faces[a].n[0] - faces[b].n[0])
  let lo = 1
  for (const i of order) {
    if (num[i]) continue
    const opp = faces.findIndex((f, k) => k !== i && dot(f.n, faces[i].n) < -0.999)
    const flip = R0() > 0.5
    if (opp >= 0) {
      num[i] = flip ? lo : sides + 1 - lo
      num[opp] = sides + 1 - num[i]
      lo++
    } else num[i] = lo++
  }
  faces.forEach((f, i) => {
    f.num = num[i]
    // «верх» числа: до вершини (трикутники, п’ятикутник) або до ребра (квадрат); у d10 — до гострого кінця
    let top = V[f.ring[0]]
    if (sides === 10) top = V[f.ring.find((x) => x >= 10)]
    if (sides === 6) top = V[f.ring[0]].map((x, m) => (x + V[f.ring[1]][m]) / 2)
    f.up = unit(sub(top, f.c))
    f.right = cross(f.up, f.n)
    if (sides === 10) f.t = f.c.map((x, m) => lerp(x, V[f.ring.find((y) => y >= 10)][m], -0.12))
  })
  cache[sides] = { V, faces, sides }
  return cache[sides]
}

// Орієнтація, за якої грань із числом n дивиться на глядача (з легким нахилом, щоб було видно об’єм)
export function restOf(sides, n, tilt = [-0.24, 0.2]) {
  const f = solid(sides).faces.find((x) => x.num === n) || solid(sides).faces[0]
  // екран: x праворуч, y вниз, z до глядача
  const q = qBasis(f.right.map((x) => -x), f.up.map((x) => -x), f.n)
  const T = qMul(qAxis([1, 0, 0], tilt[0]), qAxis([0, 1, 0], tilt[1]))
  return qMul(T, q)
}

const TONES = {
  base: { lo: [20, 10, 38], hi: [118, 74, 184], edge: '#e2b04a', txt: '#ffe3a0', glow: '#d9a441' },
  crit: { lo: [70, 42, 8], hi: [255, 206, 96], edge: '#fff0b8', txt: '#fffbe6', glow: '#ffd45a' },
  fail: { lo: [30, 6, 12], hi: [150, 40, 52], edge: '#ff8a7a', txt: '#ffc9bd', glow: '#ff4a3a' },
  bone: { lo: [138, 120, 98], hi: [255, 250, 238], edge: '#fffaf0', txt: '#1d1626', glow: 'transparent' },
  ruby: { lo: [88, 6, 18], hi: [236, 48, 68], edge: '#ff9d8c', txt: '#fff3e0', glow: 'transparent' },
  ice: { lo: [8, 26, 48], hi: [110, 190, 235], edge: '#c8efff', txt: '#f2fbff', glow: '#6ad0ff' },
}
const LIGHT = unit([-0.46, -0.6, 0.86])
const HALF = unit([LIGHT[0], LIGHT[1], LIGHT[2] + 1])
// крапки на гранях гральної кістки
const PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]]
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

// Намалювати кубик: q — орієнтація, (cx, cy) — центр, r — радіус у пікселях; mix 0..1 — перехід до кольору tone.
// pips — крапки замість чисел (d6), label — свій напис на грані, plain — без тіні під числом (дрібні кубики)
export function drawDie(ctx, sides, q, cx, cy, r, { tone = 'base', mix = 1, dim = 1, pips = false, label = null, plain = false } = {}) {
  const S = solid(sides)
  const A = TONES.base
  const B = TONES[tone] || A
  const lo = mix3(A.lo, B.lo, mix)
  const hi = mix3(A.hi, B.hi, mix)
  const P = S.V.map((v) => qRot(q, v))
  const persp = (p) => {
    const k = 3.6 / (3.6 - p[2])
    return [cx + p[0] * r * k, cy + p[1] * r * k]
  }
  const pts = P.map(persp)
  const path = (f, inset = 0) => {
    const c = persp(qRot(q, f.c))
    ctx.beginPath()
    f.ring.forEach((i, k) => {
      const x = lerp(pts[i][0], c[0], inset)
      const y = lerp(pts[i][1], c[1], inset)
      if (k) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    ctx.closePath()
  }
  ctx.save()
  ctx.globalAlpha *= dim
  ctx.lineJoin = 'round'
  const back = []
  const front = []
  for (const f of S.faces) {
    const n = qRot(q, f.n)
    const c = qRot(q, f.c)
    // видно, якщо нормаль дивиться на камеру (з урахуванням перспективи)
    const vis = dot(n, unit([-c[0], -c[1], 3.6 - c[2]]))
    ;(vis > 0 ? front : back).push([f, n, c])
  }
  // задні грані ледь просвічують: кристал
  for (const [f] of back) {
    path(f)
    ctx.fillStyle = css(lo, 0.96)
    ctx.fill()
  }
  for (const [f, n, c] of front.sort((a, b) => a[2][2] - b[2][2])) {
    const diff = clamp(dot(n, LIGHT))
    const spec = clamp(dot(n, HALF)) ** 26
    const m = persp(c)
    const g = ctx.createLinearGradient(m[0] - r * 0.5, m[1] - r * 0.6, m[0] + r * 0.45, m[1] + r * 0.55)
    g.addColorStop(0, css(mix3(lo, hi, clamp(0.16 + diff * 0.95 + spec * 0.4))))
    g.addColorStop(0.55, css(mix3(lo, hi, clamp(0.05 + diff * 0.62))))
    g.addColorStop(1, css(mix3(lo, hi, clamp(diff * 0.3))))
    path(f)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = B.edge
    ctx.globalAlpha = dim * 0.95
    ctx.lineWidth = Math.max(1, r * 0.022)
    ctx.stroke()
    ctx.globalAlpha = dim * (0.1 + diff * 0.16)
    path(f, 0.1)
    ctx.lineWidth = Math.max(0.6, r * 0.01)
    ctx.stroke()
    if (spec > 0.02) {
      ctx.globalAlpha = dim * spec * 0.55
      ctx.fillStyle = '#fff'
      path(f, 0.03)
      ctx.fill()
    }
    // число лежить на грані: його осі — осі грані, спроєктовані на екран
    const facing = clamp((n[2] - 0.22) / 0.5)
    if (facing > 0) {
      const t = f.t ? qRot(q, f.t) : c
      const o = persp(t)
      const ux = qRot(q, f.right)
      const uy = qRot(q, f.up)
      const k = 3.6 / (3.6 - t[2])
      ctx.save()
      ctx.transform(-ux[0] * k, -ux[1] * k, -uy[0] * k, -uy[1] * k, o[0], o[1])
      ctx.globalAlpha = dim * facing
      if (pips) {
        ctx.fillStyle = B.txt
        for (const [px, py] of PIPS[f.num]) {
          ctx.beginPath()
          ctx.arc(px * r * 0.29, py * r * 0.29, r * 0.1, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
        continue
      }
      const cap = label ? label(f.num) : String(f.num)
      const fs = r * FONT[sides] * (sides >= 10 && cap.length > 1 ? 0.86 : 1)
      ctx.font = `400 ${fs}px Forum, Georgia, serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      ctx.fillStyle = B.txt
      ctx.shadowColor = B.glow
      ctx.shadowBlur = plain ? 0 : r * 0.12
      ctx.fillText(cap, 0, fs * 0.35)
      if (sides > 8 && (cap === '6' || cap === '9')) {
        ctx.shadowBlur = 0
        ctx.fillRect(-fs * 0.2, fs * 0.45, fs * 0.4, fs * 0.05)
      }
      ctx.restore()
    }
  }
  ctx.restore()
}

/* ---------- кидок ---------- */
const easeOutQ = (t) => 1 - (1 - t) ** 4
// Рух кидка: t 0..1 → орієнтація, висота над столом (0 — лежить), зсув і стиск при ударі
export function tumble(sides, n, seed, t) {
  const R = rng(seed)
  const ax = unit([R() - 0.5, R() - 0.5, (R() - 0.5) * 0.7])
  const ax2 = unit([R() - 0.5, R() - 0.5, R() - 0.5])
  const turns = 3.2 + R() * 1.6
  const dir = R() > 0.5 ? 1 : -1
  const e = easeOutQ(clamp(t))
  const q = qMul(qAxis(ax, (1 - e) * turns * Math.PI * 2 * dir), qMul(qAxis(ax2, (1 - e) * turns * Math.PI * 0.9), restOf(sides, n)))
  // три підскоки, кожен нижчий
  let h = 0
  let hit = 0
  const hops = [[-0.2, 0.34, 1], [0.34, 0.62, 0.42], [0.62, 0.8, 0.14], [0.8, 0.9, 0.04]]
  for (const [a, b, k] of hops) {
    if (t >= a && t < b) {
      const u = (t - a) / (b - a)
      h = 4 * u * (1 - u) * k
    }
    if (b < 1) hit = Math.max(hit, clamp(1 - Math.abs(t - b) / 0.035) * k)
  }
  return { q, h, dx: (1 - e) * (R() - 0.5) * 2.4, hit }
}
// d100 — два d10: десятки й одиниці
export const tens = (n) => (n === 10 ? '00' : `${n}0`)
export const ones = (n) => (n === 10 ? '0' : String(n))
export const split100 = (v) => [Math.floor((v % 100) / 10) || 10, v % 10 || 10]
// моменти ударів об стіл (для звуку й іскор)
export const HOPS = [0.34, 0.62, 0.8]

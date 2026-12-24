// Аніме-перо: усе, чим намальовані істоти з яєць (контур тушшю, двотонові тіні, очі, крила, полум’я, кристали).
// Істота — це функція, яка отримує перо і малює себе у квадраті від −500 до 500 (земля на y = 400).
// Точки фігур пишуться рядком 'x,y x,y! x,y' (знак оклику = гострий кут), між ними перо проводить плавну криву.
import { clamp, lerp, rng } from '../fxKit'

export const TAU = Math.PI * 2
const { sin, cos, atan2, hypot, min, max, PI, abs, floor } = Math
const BIG = 3000

/* ---------- колір ---------- */
const hex = (c) => {
  if (c.length === 4) c = `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`
  return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
}
const out = (r, g, b) => `#${[r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('')}`
const memo = new Map()
const once = (key, make) => {
  let v = memo.get(key)
  if (v === undefined) memo.set(key, (v = make()))
  return v
}
export const mix = (a, b, t) => once(`${a}${b}${t}`, () => {
  const A = hex(a)
  const B = hex(b)
  return out(...A.map((v, i) => lerp(v, B[i], t)))
})
export const alpha = (c, a) => once(`${c}|${a.toFixed(2)}`, () => `rgba(${hex(c).join()},${a.toFixed(2)})`)
// фарба: основа, тінь (темніша й холодніша), світло (тепліше), лінія
const paint = (m) => {
  if (Array.isArray(m)) return { b: m[0], s: m[1] || mix(m[0], '#2a1550', 0.36), h: m[2] || mix(m[0], '#fffbe6', 0.5), l: m[3] || mix(m[0], '#150a20', 0.84) }
  return once(`p${m}`, () => ({ b: m, s: mix(m, '#2a1550', 0.36), h: mix(m, '#fffbe6', 0.5), l: mix(m, '#150a20', 0.84) }))
}
export const dark = (c, t = 0.34) => mix(c, '#1c0f38', t)
export const pale = (c, t = 0.4) => mix(c, '#fffdf0', t)

/* ---------- фігури ---------- */
const parse = (s) => once(`s${s}`, () => {
  const x = []
  const y = []
  const c = []
  for (const w of s.trim().split(/\s+/)) {
    const sharp = w.endsWith('!')
    const [a, b] = (sharp ? w.slice(0, -1) : w).split(',')
    x.push(+a)
    y.push(+b)
    c.push(sharp)
  }
  return { x, y, c }
})
const list = (a) => ({ x: a.map((p) => p[0]), y: a.map((p) => p[1]), c: a.map((p) => !!p[2]) })
const geo = (s) => (typeof s === 'string' ? parse(s) : s.x ? s : list(s))
const many = (s) => (typeof s === 'string' || s.x || typeof s[0]?.[0] === 'number' ? [s] : s).map(geo)

// напрям кривої в точці i
const tan = (g, i, closed, side) => {
  const n = g.x.length
  const a = closed ? (i + n - 1) % n : max(0, i - 1)
  const b = closed ? (i + 1) % n : min(n - 1, i + 1)
  let ax = g.x[i] - g.x[a]
  let ay = g.y[i] - g.y[a]
  let bx = g.x[b] - g.x[i]
  let by = g.y[b] - g.y[i]
  const la = hypot(ax, ay)
  const lb = hypot(bx, by)
  if (g.c[i] || !la || !lb) {
    if (side > 0 ? lb : !la) return lb ? [bx / lb, by / lb] : [0, 0]
    return la ? [ax / la, ay / la] : [0, 0]
  }
  ax /= la
  ay /= la
  bx /= lb
  by /= lb
  const x = ax * lb + bx * la
  const y = ay * lb + by * la
  const l = hypot(x, y) || 1
  return [x / l, y / l]
}
const curve = (p, g, closed) => {
  const n = g.x.length
  let area = 0
  if (closed) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    area += g.x[i] * g.y[j] - g.x[j] * g.y[i]
  }
  const back = area < 0
  const at = (i) => (back ? n - 1 - i : i)
  p.moveTo(g.x[at(0)], g.y[at(0)])
  for (let q = 0; q < (closed ? n : n - 1); q++) {
    const i = at(q)
    const j = at((q + 1) % n)
    const d = hypot(g.x[j] - g.x[i], g.y[j] - g.y[i]) * 0.36
    const s = back ? -1 : 1
    const u = tan(g, i, closed, s)
    const v = tan(g, j, closed, -s)
    p.bezierCurveTo(g.x[i] + u[0] * d * s, g.y[i] + u[1] * d * s, g.x[j] - v[0] * d * s, g.y[j] - v[1] * d * s, g.x[j], g.y[j])
  }
  if (closed) p.closePath()
}
const path = (shape, closed = true) => {
  const go = () => {
    const p = new Path2D()
    for (const g of many(shape)) curve(p, g, closed)
    return p
  }
  return typeof shape === 'string' ? once(`${closed ? 'P' : 'O'}${shape}`, go) : go()
}
const box = (shape) => {
  let a = 1e9
  let b = 1e9
  let c = -1e9
  let d = -1e9
  for (const g of many(shape)) for (let i = 0; i < g.x.length; i++) {
    a = min(a, g.x[i])
    c = max(c, g.x[i])
    b = min(b, g.y[i])
    d = max(d, g.y[i])
  }
  return [a, b, c, d]
}
// рівні точки вздовж кривої: [x, y, напрям]
export const walk = (shape, n, closed = false) => {
  const g = geo(shape)
  const m = g.x.length
  const K = 10
  const pts = []
  for (let i = 0; i < (closed ? m : m - 1); i++) {
    const j = (i + 1) % m
    const d = hypot(g.x[j] - g.x[i], g.y[j] - g.y[i]) * 0.36
    const u = tan(g, i, closed, 1)
    const v = tan(g, j, closed, -1)
    for (let q = 0; q < K; q++) {
      const t = q / K
      const o = 1 - t
      const [A, B, C, D] = [o * o * o, 3 * o * o * t, 3 * o * t * t, t * t * t]
      pts.push([A * g.x[i] + B * (g.x[i] + u[0] * d) + C * (g.x[j] - v[0] * d) + D * g.x[j], A * g.y[i] + B * (g.y[i] + u[1] * d) + C * (g.y[j] - v[1] * d) + D * g.y[j]])
    }
  }
  if (!closed) pts.push([g.x[m - 1], g.y[m - 1]])
  else pts.push(pts[0])
  const len = [0]
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const all = len[len.length - 1]
  const res = []
  let i = 1
  for (let q = 0; q < n; q++) {
    const want = (all * q) / (closed ? n : max(1, n - 1))
    while (i < pts.length - 1 && len[i] < want) i++
    const t = clamp((want - len[i - 1]) / (len[i] - len[i - 1] || 1))
    res.push([lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t), atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0])])
  }
  return res
}
const pick = (w, t) => {
  const f = clamp(t) * (w.length - 1)
  const i = min(w.length - 2, floor(f))
  return lerp(w[i], w[i + 1], f - i)
}
// трубка вздовж хребта: хвіст, шия, лапа, щупальце. w — півширина від початку до кінця
export const tube = (spine, w, n = 9) => {
  const p = walk(spine, n)
  const L = []
  const R = []
  p.forEach(([x, y, a], i) => {
    const r = pick(w, i / (n - 1))
    L.push([x + sin(a) * r, y - cos(a) * r])
    R.push([x - sin(a) * r, y + cos(a) * r])
  })
  const tip = w[w.length - 1] < 1.5
  if (tip) {
    L.pop()
    R.pop()
    L.push([p[n - 1][0], p[n - 1][1], 1])
  }
  return list([...L, ...R.reverse()])
}
// хутро: край фігури розбивається на пасма. n — скільки, l — довжина, lean — нахил уздовж краю, [from, to] — частина контуру
export const fuzz = (shape, n, l, lean = 0.7, from = 0, to = 1, seed = 1) => {
  const go = () => {
    const R = rng(seed * 991 + n)
    const p = walk(shape, n * 3, true)
    const g = geo(shape)
    let area = 0
    for (let i = 0; i < g.x.length; i++) {
      const j = (i + 1) % g.x.length
      area += g.x[i] * g.y[j] - g.x[j] * g.y[i]
    }
    const s = area < 0 ? -1 : 1
    const res = []
    for (let i = 0; i < n; i++) {
      const [x, y] = p[i * 3]
      const [mx, my, a] = p[i * 3 + 1]
      const u = i / n
      const on = from < to ? u >= from && u <= to : u >= from || u <= to
      if (!on) {
        res.push([x, y], [mx, my], p[i * 3 + 2].slice(0, 2))
        continue
      }
      const k = l * (i % 3 === seed % 3 ? 1.25 + R() * 0.35 : 0.5 + R() * 0.35) // велике пасмо, два малих
      const nx = sin(a) * s
      const ny = -cos(a) * s
      const flow = Array.isArray(lean)
      const dx = (flow ? lean[0] : cos(a) * lean) * k
      const dy = (flow ? lean[1] : sin(a) * lean) * k
      const mid = [mx + nx * k * 0.62 + dx * 0.2, my + ny * k * 0.62 + dy * 0.2]
      const tip = [mx + nx * k * (flow ? 0.7 : 1) + dx, my + ny * k * (flow ? 0.7 : 1) + dy, 1]
      // пасмо проти обходу контуру: спершу кінчик, потім вигин
      if (dx * cos(a) + dy * sin(a) < 0) res.push([x, y, 1], tip, mid)
      else res.push([x, y, 1], mid, tip)
    }
    return list(res)
  }
  return typeof shape === 'string' ? once(`z${shape}|${n}|${l}|${lean}|${from}|${to}|${seed}`, go) : go()
}
// хребет, що гойдається: корінь стоїть, кінчик ходить найдужче
export const sway = (spine, amp, a, waves = 1, n = 7, from = 0) =>
  list(walk(spine, n).map(([x, y, d], i) => {
    const u = i / (n - 1)
    const k = amp * max(0, u - from) ** 1.3 * sin(a - u * waves * PI)
    return [x + sin(d) * k, y - cos(d) * k]
  }))
export const ring = (x, y, rx, ry = rx, a = 0) => {
  const k = []
  for (let i = 0; i < 8; i++) {
    const q = (i / 8) * TAU
    const u = cos(q) * rx
    const v = sin(q) * ry
    k.push([x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a)])
  }
  return { ...list(k), whole: true }
}
// нога з коліном: стегно (hx,hy), стопа (fx,fy), куди гнеться, скакальний суглоб (ax, ah) над стопою
export const limb = (hx, hy, fx, fy, bend, w, ax = 0, ah = 0, stretch = 1.06) => {
  const X = fx + ax
  const Y = fy - ah
  const d = hypot(X - hx, Y - hy) || 1
  const a = (d * stretch) / 2
  const h = Math.sqrt(max(0, a * a - (d / 2) ** 2)) * bend
  const kx = (hx + X) / 2 + ((Y - hy) / d) * h
  const ky = (hy + Y) / 2 - ((X - hx) / d) * h
  const sp = ah ? [[hx, hy], [kx, ky], [X, Y], [fx, fy]] : [[hx, hy], [kx, ky], [fx, fy]]
  return tube(sp, w, 9)
}

/* ---------- заготовки, які малюються один раз ---------- */
const sheet = (w, h) => {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w)
  c.height = Math.ceil(h)
  return [c, c.getContext('2d')]
}
const nebula = (seed, cs, n, W, H) => {
  const q = 0.75
  const [c, x] = sheet((W + 60) * q, (H + 60) * q)
  x.scale(q, q)
  x.translate(30, 30)
  const R = rng(seed * 313)
  for (let i = 0; i < 5; i++) {
    const col = cs[1 + (i % (cs.length - 1))]
    const X = R() * W
    const Y = R() * H
    const r = 150 + R() * 230
    const g = x.createRadialGradient(X, Y, 0, X, Y, r)
    g.addColorStop(0, alpha(col, 0.75))
    g.addColorStop(0.5, alpha(col, 0.25))
    g.addColorStop(1, alpha(col, 0))
    x.fillStyle = g
    x.fillRect(X - r, Y - r, r * 2, r * 2)
  }
  const stars = []
  x.fillStyle = '#fff'
  for (let i = 0; i < n; i++) {
    const X = R() * W
    const Y = R() * H
    const v = R()
    if (v > 0.8) stars.push([X, Y, v])
    else {
      x.globalAlpha = 0.35 + 0.65 * R()
      x.beginPath()
      x.arc(X, Y, 1.5 + v * 2.6, 0, TAU)
      x.fill()
    }
  }
  return [c, stars]
}
const scaleTile = (ctx, r, col) => {
  const w = Math.round(2 * r * 1.7)
  const h = Math.round(1.6 * r * 1.7)
  const [c, x] = sheet(w, h)
  const sx = w / (2 * r)
  const sy = h / (1.6 * r)
  x.scale(sx, sy)
  x.strokeStyle = col
  x.lineWidth = max(2, r * 0.13)
  x.beginPath()
  for (let q = -2; q < 3; q++) for (let X = (((q % 2) + 2) % 2) * r - 2 * r; X <= 4 * r; X += r * 2) {
    const y = q * r * 0.8
    x.moveTo(X - r, y)
    x.quadraticCurveTo(X - r * 0.8, y + r * 0.95, X, y + r * 1.05)
    x.quadraticCurveTo(X + r * 0.8, y + r * 0.95, X + r, y)
  }
  x.stroke()
  return [ctx.createPattern(c, 'repeat'), sx, sy]
}

/* ---------- перо ---------- */
export function makePen(ctx) {
  let M = [1, 0, 0, 1] // поворот і віддзеркалення поточної групи, щоб світло завжди падало згори зліва
  const L0 = [-0.62, -0.78]
  const local = () => {
    const [a, b, c, d] = M
    const D = a * d - b * c || 1
    const x = (d * L0[0] - c * L0[1]) / D
    const y = (-b * L0[0] + a * L0[1]) / D
    const l = hypot(x, y) || 1
    return [x / l, y / l]
  }
  const k = { ctx, t: 0, a: 0, g: 1, lx: 0, ly: 0, blink: 0, rim: null, clamp, lerp, tube, fuzz, sway, ring, limb, walk, mix, alpha, dark, pale, rng }
  k.w = (speed, ph = 0) => sin(k.t * speed + ph)

  // група: поворот і масштаб навколо точки (x, y); усі координати всередині лишаються звичайними
  k.G = (x, y, r, fn, sx = 1, sy = sx, dx = 0, dy = 0) => {
    const keep = M
    const c = cos(r)
    const s = sin(r)
    ctx.save()
    ctx.translate(x + dx, y + dy)
    ctx.rotate(r)
    ctx.scale(sx, sy)
    ctx.translate(-x, -y)
    const [a, b, C, d] = M
    M = [(a * c + C * s) * sx, (b * c + d * s) * sx, (C * c - a * s) * sy, (d * c - b * s) * sy]
    fn()
    M = keep
    ctx.restore()
  }
  // обидва боки: малюємо лівий, правий дзеркалиться навколо x = cx
  k.M = (fn, cx = 0) => {
    fn(-1)
    k.G(cx, 0, 0, () => fn(1), -1, 1)
  }
  // тіло з контуром і тінню
  k.s = (shape, m, o = {}) => {
    const p = path(shape)
    const c = paint(m)
    const w = o.w ?? 5
    const [lx, ly] = local()
    if (w) {
      ctx.save()
      ctx.translate(-lx * w * 0.35, -ly * w * 0.35)
      ctx.strokeStyle = o.line || c.l
      ctx.lineWidth = w * 2
      ctx.lineJoin = 'round'
      ctx.stroke(p)
      ctx.restore()
    }
    const sh = o.sh ?? 22
    if (!sh && !o.in && !o.ao) {
      ctx.fillStyle = o.fill || c.b
      ctx.fill(p)
      return
    }
    ctx.save()
    ctx.clip(p)
    const rim = o.rim === undefined ? (sh >= 16 ? k.rim : null) : o.rim
    ctx.fillStyle = rim || c.s
    ctx.fillRect(-BIG, -BIG, BIG * 2, BIG * 2)
    if (rim) {
      const r = o.rw ?? 7
      ctx.translate(lx * r, ly * r)
      ctx.fillStyle = c.s
      ctx.fill(p)
      ctx.translate(-lx * r, -ly * r)
    }
    ctx.save()
    ctx.translate(lx * sh, ly * sh)
    if (o.hi) {
      ctx.clip(p)
      ctx.fillStyle = c.h
      ctx.fillRect(-BIG, -BIG, BIG * 2, BIG * 2)
      ctx.translate(-lx * (sh + o.hi), -ly * (sh + o.hi))
    }
    ctx.fillStyle = o.fill || c.b
    ctx.fill(p)
    ctx.restore()
    if (o.ao) {
      const [, y0, , y1] = box(shape)
      const g = ctx.createLinearGradient(0, y0, 0, y1)
      g.addColorStop(0.35, alpha(c.s, 0))
      g.addColorStop(1, alpha(c.s, o.ao))
      ctx.fillStyle = g
      ctx.fillRect(-BIG, -BIG, BIG * 2, BIG * 2)
    }
    o.in?.()
    ctx.restore()
  }
  // пласка пляма без контуру
  k.f = (shape, col, a = 1, mode) => {
    ctx.save()
    ctx.globalAlpha *= a
    if (mode) ctx.globalCompositeOperation = mode
    ctx.fillStyle = col
    ctx.fill(path(shape))
    ctx.restore()
  }
  // мазок тушшю: тоншає до кінців
  k.i = (line, w = 4, col = '#1b1026', head = 0.35) => {
    const n = 9
    const p = walk(line, n)
    const A = []
    const B = []
    p.forEach(([x, y, a], i) => {
      const u = i / (n - 1)
      const r = (w / 2) * (u < head ? sin((u / head) * PI * 0.5) : cos(((u - head) / (1 - head)) * PI * 0.5)) ** 0.7
      A.push([x + sin(a) * r, y - cos(a) * r])
      B.push([x - sin(a) * r, y + cos(a) * r])
    })
    ctx.fillStyle = col
    ctx.fill(path([...A, ...B.reverse()]))
  }
  k.ink = (lines, w, col) => lines.forEach((x) => k.i(x, w, col))
  // рівна лінія
  k.l = (line, w, col, a = 1) => {
    ctx.save()
    ctx.globalAlpha *= a
    ctx.strokeStyle = col
    ctx.lineWidth = w
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.stroke(path(line, !!line.whole))
    ctx.restore()
  }
  // м’яке сяйво
  k.glow = (x, y, r, col, a = 1) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, alpha(col, a))
    g.addColorStop(0.35, alpha(col, a * 0.45))
    g.addColorStop(1, alpha(col, 0))
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
    ctx.restore()
  }
  k.grad = (x0, y0, x1, y1, ...cs) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    cs.forEach((c, i) => g.addColorStop(i / (cs.length - 1), c))
    return g
  }
  k.rad = (x, y, r, ...cs) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    cs.forEach((c, i) => g.addColorStop(i / (cs.length - 1), c))
    return g
  }

  /* --- око --- */
  // w, h — розмір; o: c — райдужка, d — темний верх райдужки, tilt — нахил, lid — насупленість 0…1, pup: round | slit | wide | none | star, white — білок, lash — товщина вії
  k.eye = (x, y, w, h, o = {}) => {
    w *= 1 + (1 - k.g) * 0.2
    h *= 1 + (1 - k.g) * 0.24
    const { c = '#ffb02e', d = dark(c, 0.62), tilt = 0, lid = 0.25, pup = 'round', white = '#fffaf0', lash = 7, ink = '#170c20', fx = 0.62, glow } = o
    const sh = clamp(1 - k.blink * 1.15)
    const sq = min(1, sh + k.a * 0.06)
    k.G(x, y, tilt, () => {
      const top = -h * (1 - lid * 0.55)
      const L = [[x - w, y + h * 0.1, 1], [x - w * 0.55, y + top * 0.86], [x + w * 0.1, y + top], [x + w * 0.72, y + top * 0.62 + lid * h * 0.1], [x + w, y + h * 0.02, 1], [x + w * 0.6, y + h * 0.78], [x - w * 0.05, y + h], [x - w * 0.68, y + h * 0.72]]
      if (glow) k.glow(x, y, max(w, h) * 2.6, glow, 0.55 + k.a * 0.3)
      if (sq > 0.12) {
        ctx.save()
        ctx.translate(x, y)
        ctx.scale(1, sq)
        ctx.translate(-x, -y)
        const p = path(L)
        ctx.fillStyle = white
        ctx.fill(p)
        ctx.save()
        ctx.clip(p)
        const ir = h * 1.02
        const iw = min(ir * 0.94, w * fx * 1.25)
        const ix = x + k.lx * w * 0.26
        const iy = y + k.ly * h * 0.2 + h * 0.03
        if (pup !== 'none') {
          const g = ctx.createLinearGradient(0, iy - ir, 0, iy + ir)
          g.addColorStop(0, d)
          g.addColorStop(0.45, mix(d, c, 0.75))
          g.addColorStop(1, pale(c, 0.45))
          ctx.fillStyle = ink
          ctx.beginPath()
          ctx.ellipse(ix, iy, iw * 1.1, ir * 1.07, 0, 0, TAU)
          ctx.fill()
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.ellipse(ix, iy, iw, ir, 0, 0, TAU)
          ctx.fill()
          ctx.fillStyle = alpha(pale(c, 0.7), 0.55)
          ctx.beginPath()
          ctx.ellipse(ix, iy + ir * 0.56, iw * 0.62, ir * 0.3, 0, 0, TAU)
          ctx.fill()
          ctx.fillStyle = ink
          ctx.beginPath()
          if (pup === 'star') {
            for (let i = 0; i < 8; i++) {
              const q = (i / 8) * TAU - PI / 2
              const r = i % 2 ? 0.2 : 0.62
              ctx[i ? 'lineTo' : 'moveTo'](ix + cos(q) * iw * r, iy + sin(q) * ir * r)
            }
            ctx.fillStyle = '#fffdf2'
          } else ctx.ellipse(ix, iy, iw * (pup === 'slit' ? 0.2 - k.a * 0.06 : pup === 'wide' ? 0.62 : 0.46 - k.a * 0.1), ir * (pup === 'wide' ? 0.3 : pup === 'slit' ? 0.82 : 0.5 - k.a * 0.1), 0, 0, TAU)
          ctx.fill()
        }
        // тінь від повіки
        ctx.fillStyle = 'rgba(40,16,70,.28)'
        ctx.beginPath()
        ctx.ellipse(x, y + top * 0.98, w * 1.15, h * 0.42, 0, 0, TAU)
        ctx.fill()
        // відблиски
        ctx.fillStyle = '#fff'
        ctx.beginPath()
        ctx.ellipse(ix - iw * 0.36, iy - ir * 0.36, iw * 0.3, ir * 0.25, -0.4, 0, TAU)
        ctx.ellipse(ix + iw * 0.4, iy + ir * 0.44, iw * 0.13, ir * 0.11, 0, 0, TAU)
        ctx.fill()
        ctx.restore()
        ctx.restore()
      }
      // верхня повіка — головна лінія ока
      const e = 1 - sq
      const yy = (v) => lerp(v, h * 0.35, e)
      k.i([[x - w * 1.1, y + yy(h * 0.16)], [x - w * 0.6, y + yy(top * 0.84)], [x + w * 0.1, y + yy(top)], [x + w * 0.74, y + yy(top * 0.6 + lid * h * 0.1)], [x + w * 1.12, y + yy(h * 0.06)]], lash * 1.7, ink, 0.5)
      if (sq > 0.4) k.i([[x - w * 0.62, y + h * 0.8 * sq], [x, y + h * 1.03 * sq], [x + w * 0.62, y + h * 0.8 * sq]], lash * 0.6, ink, 0.5)
    })
  }

  /* --- крила --- */
  // пташине крило від плеча (x, y) праворуч. L — розмах, up — підйом (радіани), open 0…1, n — махових пер, c — [покривні, середні, махові, кінчики]
  k.wing = (x, y, o) => {
    const { L = 400, up = 0.6, open = 1, n = 13, c, tip = 1, bend = 0.5, wide = 1, w = 3.5, rows = 2, fan = 1.9, glow } = o
    const [c1, c2, c3, c4 = c3] = c
    const a1 = -up - bend * 0.55
    const a2 = -up + bend * (0.75 + (1 - open) * 1.6)
    const q0 = [x, y]
    const q1 = [x + cos(a1) * L * 0.3, y + sin(a1) * L * 0.3]
    const q2 = [q1[0] + cos(a2) * L * 0.36, q1[1] + sin(a2) * L * 0.36]
    const arm = [q0, q1, q2]
    const P = walk(arm, 40)
    const feather = (s, len, wd, ang, col, end) => {
      const [px, py] = P[min(39, floor(s * 39))]
      const dx = cos(ang)
      const dy = sin(ang)
      const nx = -dy
      const ny = dx
      const at = (u, v) => [px + dx * len * u + nx * wd * v, py + dy * len * u + ny * wd * v]
      const sh = [at(-0.04, 0), at(0.25, -0.8), at(0.72, -0.92), [...at(1, 0.25 * tip), 1], at(0.8, 0.8), at(0.3, 0.72)]
      let fill = col
      if (end && end !== col) fill = k.grad(...at(0.25, 0), ...at(0.95, 0), col, end)
      k.s(sh, col, { sh: 0, w, fill })
      k.i([at(0.18, 0), at(0.6, -0.06), at(0.93, 0.12)], w * 0.9, alpha(paint(col).l, 0.55), 0.2)
    }
    if (glow) k.glow(q2[0], q2[1], L * 0.8, glow, 0.4)
    const flut = (s) => sin(k.t * 3 + s * 5) * 0.025
    const base = PI * 0.5 + up * 0.18
    const end = a2 - 0.12
    const ang = (s) => lerp(base, end, s ** 1.35 * (0.35 + 0.65 * open)) + flut(s)
    // махові й другорядні
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1)
      const len = L * wide * lerp(0.36, 0.62, s ** 0.8) * (0.62 + 0.38 * open)
      feather(s, len, L * 0.052 * (fan / 1.9), ang(s), c3, c4)
    }
    for (let r = 0; r < rows; r++) {
      const m = n - r
      for (let i = 0; i < m; i++) {
        const s = i / (m - 1)
        feather(s, L * wide * lerp(0.25, 0.32, s) * (r ? 0.58 : 1) * (0.7 + 0.3 * open), L * 0.046, ang(s) - 0.04, r ? c1 : c2, null)
      }
    }
    k.s(tube(arm, [L * 0.075, L * 0.062, L * 0.05, L * 0.012], 9), c1, { sh: 10, w })
    return q2
  }
  // перетинчасте крило від плеча (x, y) праворуч
  k.bat = (x, y, o) => {
    const { L = 380, up = 0.7, open = 1, c, bone = dark(c, 0.3), n = 4, w = 4.5, claw = '#e9e0cf', tear = 0, inn } = o
    const a1 = -up - 0.25
    const e = [x + cos(a1) * L * 0.34, y + sin(a1) * L * 0.34]
    const a2 = -up * 0.8 + 0.2 + (1 - open) * 1.4
    const p = [e[0] + cos(a2) * L * 0.36, e[1] + sin(a2) * L * 0.36]
    const tips = []
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1)
      const a = lerp(a2 - 0.1, PI * 0.62, s ** 0.92 * (0.4 + 0.6 * open)) + sin(k.t * 2.4 + i) * 0.02
      const len = L * lerp(0.72, 0.5, s) * (0.7 + 0.3 * open)
      tips.push([p[0] + cos(a) * len, p[1] + sin(a) * len, 1])
    }
    const sh = [[x, y, 1], [e[0], e[1]], [p[0], p[1], 1]]
    tips.forEach((q, i) => {
      if (i) {
        const z = tips[i - 1]
        sh.push([lerp(lerp(z[0], q[0], 0.5), p[0], 0.2 + tear * 0.1), lerp(lerp(z[1], q[1], 0.5), p[1], 0.2 + tear * 0.1)])
      }
      sh.push(q)
    })
    const last = tips[n - 1]
    sh.push([lerp(last[0], x, 0.55) + L * 0.05, lerp(last[1], y + L * 0.3, 0.6) - L * 0.06], [x + L * 0.02, y + L * 0.26, 1])
    k.s(sh, c, { w, sh: L * 0.05, ao: 0.4, in: inn })
    tips.forEach((q, i) => i && k.s(tube([p, [lerp(p[0], q[0], 0.5) + (q[1] - p[1]) * 0.05, lerp(p[1], q[1], 0.5) - (q[0] - p[0]) * 0.05], q], [L * 0.016, L * 0.011, 0], 6), bone, { sh: 0, w: w * 0.55 }))
    k.s(tube([[x, y], e, p, tips[0]], [L * 0.05, L * 0.036, L * 0.024, L * 0.014, 0], 12), bone, { sh: 8, w })
    if (claw) k.s([[p[0] - L * 0.02, p[1] + 2, 1], [p[0] - L * 0.012, p[1] - L * 0.06], [p[0] + L * 0.045, p[1] - L * 0.1, 1], [p[0] + L * 0.025, p[1]]], claw, { sh: 0, w: w * 0.7 })
    return p
  }

  /* --- дрібниці --- */
  // ріг: від основи до вістря, r — півширина біля основи, n — кілець
  k.horn = (spine, r, m, n = 0, o = {}) => {
    k.s(tube(spine, [r, r * 0.78, r * 0.45, 0], 9), m, { sh: r * 0.7, w: 4, ...o })
    if (n) {
      const p = walk(spine, n + 3)
      for (let i = 1; i <= n; i++) {
        const [x, y, a] = p[i]
        const q = r * (1 - (i / (n + 2)) ** 1.4) * 0.95
        k.i([[x + sin(a) * q, y - cos(a) * q], [x + cos(a) * q * 0.4, y + sin(a) * q * 0.4], [x - sin(a) * q, y + cos(a) * q]], 3.4, alpha(paint(m).l, 0.75), 0.5)
      }
    }
  }
  // кристал: стоїть у (x, y), росте під кутом ang (0 = вгору)
  k.crys = (x, y, l, w, ang, c, o = {}) => {
    k.G(x, y, ang, () => {
      const z = l * 0.74
      const all = [[x - w, y, 1], [x - w * 0.92, y - z, 1], [x + w * 0.1, y - l, 1], [x + w, y - z * 0.9, 1], [x + w * 0.9, y, 1]]
      if (o.glow) k.glow(x, y - l * 0.5, l * 0.9, c, o.glow)
      k.s(all, c, { sh: 0, w: o.w ?? 4, fill: mix(c, '#1c0f48', 0.12) })
      k.f([[x - w, y, 1], [x - w * 0.92, y - z, 1], [x - w * 0.3, y - z * 0.93, 1], [x - w * 0.34, y, 1]], pale(c, 0.42), 1)
      k.f([[x - w * 0.92, y - z, 1], [x + w * 0.1, y - l, 1], [x - w * 0.3, y - z * 0.93, 1]], pale(c, 0.72), 1)
      k.f([[x + w * 0.42, y, 1], [x + w * 0.46, y - z * 0.95, 1], [x + w, y - z * 0.9, 1], [x + w * 0.9, y, 1]], dark(c, 0.42), 1)
      k.f([[x + w * 0.1, y - l, 1], [x + w, y - z * 0.9, 1], [x + w * 0.46, y - z * 0.95, 1]], dark(c, 0.14), 1)
      k.i([[x - w * 0.62, y - l * 0.12], [x - w * 0.62, y - z * 0.8]], w * 0.16, 'rgba(255,255,255,.75)', 0.6)
    })
  }
  // аніме-полум’я: стоїть у (x, y), шарами від зовнішнього до серцевини
  k.fire = (x, y, w, h, cs = ['#d8321c', '#ff8a1e', '#ffd84a', '#fffbe0'], o = {}) => {
    const { n = 5, sp = 5, ph = 0, lean = 0, line } = o
    const R = rng(77 + n * 13 + floor(ph * 10))
    const seeds = Array.from({ length: n }, () => [R(), R(), R()])
    cs.forEach((c, q) => {
      const s = 1 - q * (0.86 / cs.length)
      const pts = [[x - w * 0.5 * s, y, 0], [x - w * 0.62 * s, y - h * 0.16 * s]]
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n
        const [r1, r2, r3] = seeds[i]
        const mid = 1 - abs(u - 0.5) * 1.35
        const hh = h * s * mid * (0.72 + 0.34 * sin(k.t * (sp + r1 * 3) + r2 * TAU + ph))
        const px = x + (u - 0.5) * w * 1.04 * s + sin(k.t * (sp * 0.7 + r3 * 2) + r1 * TAU) * w * 0.07 + (lean * hh)
        if (i) {
          const v = u - 0.5 / n
          pts.push([x + (v - 0.5) * w * s + lean * hh * 0.4, y - h * s * (0.36 + 0.3 * mid) * (0.85 + r2 * 0.3)])
        }
        pts.push([px - w * 0.03, y - hh * 0.72], [px, y - hh, 1], [px + w * 0.05, y - hh * 0.6])
      }
      pts.push([x + w * 0.6 * s, y - h * 0.16 * s], [x + w * 0.5 * s, y, 0], [x, y + h * 0.1 * s])
      if (!q && line) k.s(pts, c, { sh: 0, line, w: 5 })
      else k.f(pts, c)
    })
  }
  // чотирипроменева зірочка
  k.star = (x, y, r, col = '#fff', a = 1) => {
    ctx.save()
    ctx.globalAlpha *= a
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.moveTo(x, y - r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.quadraticCurveTo(x, y, x, y + r)
    ctx.quadraticCurveTo(x, y, x - r, y)
    ctx.quadraticCurveTo(x, y, x, y - r)
    ctx.fill()
    ctx.restore()
  }
  // зоряне небо всередині фігури (викликати з in:). Туманність і дрібні зірки малюються один раз, мерехтять лише великі
  k.space = (seed = 1, cs = ['#2b1a6e', '#7a3bd0', '#1f6fd0', '#e060c0'], n = 60, x0 = -450, y0 = -450, W = 900, H = 900) => {
    const [pic, stars] = once(`space${seed}${cs}${n}${W}x${H}`, () => nebula(seed, cs, n, W, H))
    ctx.drawImage(pic, x0 - 30 + sin(k.t * 0.3) * 26, y0 - 30 + cos(k.t * 0.23) * 14, W + 60, H + 60)
    for (const [x, y, q] of stars) k.star(x0 + x, y0 + y, 9 + q * 9, '#fff', 0.55 + 0.45 * sin(k.t * (1 + q * 3) + q * 20))
  }
  // луска рядами (викликати з in:). Візерунок — одна плитка, що повторюється
  k.scales = (x0, y0, x1, y1, r, col, a = 0.35) => {
    const [tile, sx, sy] = once(`scale${r}${col}${a}`, () => scaleTile(ctx, r, alpha(col, a)))
    ctx.save()
    ctx.translate(x0, y0)
    ctx.scale(1 / sx, 1 / sy)
    ctx.fillStyle = tile
    ctx.fillRect(0, 0, (x1 - x0) * sx, (y1 - y0) * sy)
    ctx.restore()
  }
  // зуби вздовж лінії: n штук завдовжки l, у бік side
  k.teeth = (line, n, l, side = 1, col = '#fffdf2') => {
    const p = walk(line, n + 1)
    for (let i = 0; i < n; i++) {
      const [x, y, a] = p[i]
      const [X, Y] = p[i + 1]
      const z = l * (i === 0 || i === n - 1 ? 1 : 0.62 + 0.2 * (i % 2))
      k.s([[x, y, 1], [(x + X) / 2 - sin(a) * z * side, (y + Y) / 2 + cos(a) * z * side, 1], [X, Y, 1]], col, { sh: 0, w: 2.2, line: '#2a1420' })
    }
  }

  /* --- тіла --- */
  // стопа: paw — лапа, hoof — копито, pad — товста нога слона, claw — лапа з пазурами
  const footShape = (x, y, r, dir = -1) => list([[x + dir * r * 1.25, y + 8], [x + dir * r * 1.2, y - r * 0.62], [x + dir * r * 0.3, y - r * 1.05], [x - dir * r * 0.75, y - r * 0.8], [x - dir * r * 0.95, y + 8]])
  k.toes = (x, y, r, col, dir = -1, n = 3) => {
    for (let i = 0; i < n; i++) {
      const u = x + dir * r * (1 - i * 0.62)
      k.i([[u, y + 5], [u + dir * 2, y - r * 0.24], [u - dir * r * 0.14, y - r * 0.42]], 4.5, col, 0.2)
    }
  }
  // чотиринога істота збоку (дивиться ліворуч). f/F — ближня й дальня передня нога [x стегна, y, x стопи, y стопи], h/H — задні
  k.quad = (o) => {
    const { m, d = dark(m, 0.2), body, f, F, h, H, fw = [58, 38, 26], hw = [82, 52, 26, 24], hock = [42, 94], foot = 'paw', fs = 40, fc = '#3a2c34', b = 0, y = 392, claw, knee = -0.25 } = o
    const front = (p) => limb(p[0], p[1] + b, p[2], p[3] ?? y, p[4] ?? knee, fw)
    const hind = (p) => limb(p[0], p[1] + b, p[2], p[3] ?? y, 0.95, hw, hock[0], hock[1])
    const end = (p) => {
      const x = p[2]
      const Y = p[3] ?? y
      if (foot === 'hoof') k.s([[x - fs * 0.62, Y - fs * 0.62, 1], [x + fs * 0.5, Y - fs * 0.62, 1], [x + fs * 0.66, Y + 8, 1], [x - fs * 0.95, Y + 8, 1]], fc, { sh: 9, w: 4 })
      else if (foot === 'pad') for (let i = -1; i < 2; i++) k.s(ring(x + i * fs * 0.62 - fs * 0.1, Y - 4, fs * 0.3, fs * 0.26), fc, { sh: 0, w: 3 })
      else if (claw) for (let i = 0; i < 3; i++) k.s([[x - fs * (1.15 - i * 0.66), Y - fs * 0.34], [x - fs * (1.5 - i * 0.66), Y + 9, 1], [x - fs * (0.8 - i * 0.66), Y + 2]], claw, { sh: 0, w: 3 })
      else k.toes(x, Y, fs, paint(m).l)
    }
    const boots = (p) => (foot === 'paw' ? [footShape(p[2], p[3] ?? y, fs)] : [])
    if (H) {
      k.s([hind(H), ...boots(H)], d, { sh: 14 })
      end(H)
    }
    if (F) {
      k.s([front(F), ...boots(F)], d, { sh: 14 })
      end(F)
    }
    o.mid?.()
    k.s([...many(body), ...(f ? [front(f), ...boots(f)] : []), ...(h ? [hind(h), ...boots(h)] : [])], m, { sh: o.sh ?? 28, hi: o.hi ?? 7, ao: o.ao ?? 0.35, in: o.in, fill: o.fill })
    if (h) end(h)
    if (f) end(f)
  }
  // пасма волосся: [x, y, кут, довжина, товщина]
  k.hair = (rows, m, o = {}) => rows.forEach(([x, y, a, l, r], q) => {
    const { amp = 0.13, sp = 2.2, curl = 0.35, w = 3.6, tip } = o
    const sp1 = []
    for (let i = 0; i < 5; i++) {
      const u = i / 4
      const z = a + curl * u + sin(k.t * sp - u * 2.2 + q * 0.7) * amp * u
      sp1.push([x + cos(z) * l * u, y + sin(z) * l * u])
    }
    k.s(tube(sp1, [r * 0.72, r, r * 0.66, 0], 9), m, { sh: r * 0.5, w, rim: null, fill: tip ? k.grad(x, y, sp1[4][0], sp1[4][1], Array.isArray(m) ? m[0] : m, tip) : undefined })
  })
  // пташина лапа
  k.talon = (x, y, r, m, dir = -1) => {
    ;[[0.75, 0.1], [0.2, 0.36], [-0.75, 0.02]].forEach(([u, v]) => k.s([[x - dir * r * 0.12, y - r * 0.3], [x + dir * r * u * 0.6, y - r * 0.24 + r * v * 0.3], [x + dir * r * (u * 1.25), y + r * v * 0.45, 1], [x + dir * r * u * 0.4, y + r * v * 0.5 + 3], [x + dir * r * 0.12, y]], m, { sh: 0, w: 3.6 }))
  }
  // пухнаста хмара чи вовна: купа кіл
  k.puff = (pts, m, o = {}) => k.s(pts.map(([x, y, r], i) => ring(x, y + sin(k.t * 1.6 + i) * r * 0.03, r)), m, { sh: 24, hi: 6, ...o })
  // блискавка
  k.bolt = (x0, y0, x1, y1, r = 9, col = '#9fd8ff', seed = 1, n = 7) => {
    const R = rng(floor(k.t * 14) * 7 + seed * 131)
    const p = []
    const l = hypot(x1 - x0, y1 - y0)
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const z = i && i < n ? (R() - 0.5) * l * 0.2 : 0
      p.push([lerp(x0, x1, u) - ((y1 - y0) / l) * z, lerp(y0, y1, u) + ((x1 - x0) / l) * z, 1])
    }
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineJoin = ctx.lineCap = 'round'
    const q = path(p, false)
    for (const [w, c, a] of [[r * 3.4, col, 0.22], [r * 1.5, col, 0.7], [r * 0.6, '#ffffff', 1]]) {
      ctx.globalAlpha = a
      ctx.strokeStyle = c
      ctx.lineWidth = w
      ctx.stroke(q)
    }
    ctx.restore()
  }
  // вигадані руни
  const RUNES = ['0,-10 0,10|0,-10 7,-3|0,0 7,7', '-6,-10 -6,10|-6,-10 6,2|6,-10 6,10', '0,-10 0,10|-7,-4 0,-10 7,-4', '-6,10 -6,-8 6,-2 6,10', '-7,-10 7,10|7,-10 -7,10', '0,-10 0,10|0,-3 7,-10|0,3 -7,10', '-5,-10 5,0 -5,10', '-6,-10 0,-2 6,-10|0,-2 0,10', '-6,-10 -6,10|6,-10 6,10|-6,0 6,0', '0,-10 7,0 0,10 -7,0 0,-10']
  k.rune = (x, y, r, i, col = '#7fffe0', a = 1, rot = 0) => k.G(x, y, rot, () => {
    ctx.save()
    ctx.globalAlpha *= a
    for (const [w, c, mode] of [[r * 0.5, alpha(col, 0.28), 'lighter'], [r * 0.2, pale(col, 0.45), 'source-over']]) {
      ctx.globalCompositeOperation = mode
      ctx.strokeStyle = c
      ctx.lineWidth = w
      ctx.lineCap = ctx.lineJoin = 'round'
      ctx.beginPath()
      for (const q of RUNES[i % RUNES.length].split('|')) q.split(' ').forEach((v, j) => {
        const [u, z] = v.split(',')
        ctx[j ? 'lineTo' : 'moveTo'](x + (u * r) / 10, y + (z * r) / 10)
      })
      ctx.stroke()
    }
    ctx.restore()
  })
  k.bubble = (x, y, r, a = 0.9) => {
    k.f(ring(x, y, r), '#dffcff', 0.18 * a)
    k.l(ring(x, y, r), max(1.5, r * 0.09), '#effeff', 0.75 * a)
    k.i([[x - r * 0.62, y - r * 0.1], [x - r * 0.45, y - r * 0.5], [x - r * 0.05, y - r * 0.66]], r * 0.2, `rgba(255,255,255,${0.9 * a})`, 0.5)
  }
  // прозоре крильце комахи
  k.gauze = (x, y, ang, l, r, col = '#d9f4ff', o = {}) => k.G(x, y, ang + sin(k.t * (o.sp ?? 40)) * (o.beat ?? 0.12), () => {
    const sh = [[x, y, 1], [x + l * 0.3, y - r * 0.7], [x + l * 0.8, y - r * 0.85], [x + l, y - r * 0.1], [x + l * 0.75, y + r * 0.6], [x + l * 0.25, y + r * 0.32]]
    k.f(sh, col, 0.42)
    k.l([...sh, [x, y, 1]], 3.6, o.line || '#2b3a5c', 0.85)
    ;[[0.97, -0.3], [0.86, 0.25], [0.6, -0.72], [0.55, 0.4]].forEach(([u, v]) => k.l([[x, y], [x + l * u * 0.5, y + r * v * 0.4], [x + l * u, y + r * v]], 2, o.line || '#2b3a5c', 0.45))
    k.i([[x + l * 0.3, y - r * 0.45], [x + l * 0.75, y - r * 0.58]], r * 0.14, 'rgba(255,255,255,.8)', 0.5)
  })
  // складене крило птаха, що дивиться ліворуч: плече в (x, y), c — [плече, середні, махові]
  k.fold = (x, y, rot, L, c, tip) => k.G(x, y, rot, () => {
    const row = (n, bx, by, st, len, dl, r, m, end) => {
      for (let j = n - 1; j >= 0; j--) {
        const X = x + bx * L
        const Y = y + (by + j * st) * L
        const l = (len - j * dl) * L
        const q = j * 0.07
        const at = (u, v) => [X + cos(q) * l * u - sin(q) * r * L * v, Y + sin(q) * l * u + cos(q) * r * L * v]
        k.s([at(0, -0.6), at(0.5, -1), at(0.86, -0.7), [...at(1, 0.1), 1], at(0.84, 0.75), at(0.45, 1), at(0, 0.8)], m, { sh: 0, w: 3.4, fill: end ? k.grad(...at(0.3, 0), ...at(1, 0), m, end) : undefined })
        k.i([at(0.2, 0), at(0.9, 0.05)], 3, alpha(paint(m).l, 0.5), 0.2)
      }
    }
    row(5, 0.2, 0, 0.062, 0.88, 0.09, 0.055, c[2], tip)
    row(5, 0.08, 0.01, 0.066, 0.58, 0.06, 0.055, c[1])
    k.s([[x - L * 0.06, y - L * 0.02], [x + L * 0.08, y - L * 0.1], [x + L * 0.34, y - L * 0.03], [x + L * 0.4, y + L * 0.12], [x + L * 0.26, y + L * 0.28], [x + L * 0.06, y + L * 0.24]], c[0], { sh: L * 0.05, w: 4, rim: null })
    for (let q = 0; q < 3; q++) for (let j = 0; j < 3; j++) k.i([[x + L * (0.04 + q * 0.1), y + L * (0.02 + j * 0.075)], [x + L * (0.09 + q * 0.1), y + L * (0.045 + j * 0.075)], [x + L * (0.04 + q * 0.1), y + L * (0.075 + j * 0.075)]], 3.4, alpha(paint(c[0]).l, 0.6), 0.5)
  })
  k.blush = (x, y, r, col = '#ff7a8a') => {
    k.f(ring(x, y, r, r * 0.58), col, 0.42)
    for (let i = -1; i < 2; i++) k.i([[x + i * r * 0.5 + r * 0.14, y - r * 0.3], [x + i * r * 0.5 - r * 0.14, y + r * 0.3]], r * 0.14, alpha(col, 0.8), 0.5)
  }
  // шипи вздовж лінії: n штук, h — висота посередині, lean — нахил
  k.spikes = (line, n, h, m, lean = 0.4, o = {}) => {
    const p = walk(line, n * 2 + 1)
    for (let i = 0; i < n; i++) {
      const [x0, y0] = p[i * 2]
      const [mx, my, a] = p[i * 2 + 1]
      const [x1, y1] = p[i * 2 + 2]
      const z = h * (0.55 + 0.45 * sin(((i + 0.5) / n) * PI)) * (o.even ? 1.1 : 1)
      const c = [mx + sin(a) * z + cos(a) * lean * z, my - cos(a) * z + sin(a) * lean * z]
      k.s([[x0, y0, 1], [lerp(x0, c[0], 0.5) - cos(a) * z * 0.08, lerp(y0, c[1], 0.5) - sin(a) * z * 0.08], [...c, 1], [x1, y1, 1], [mx - sin(a) * 6, my + cos(a) * 6]], m, { sh: 5, w: 3.6, rim: null, ...o })
    }
  }
  // котячий ротик
  k.mew = (x, y, r, w = 4, col = '#2a1420') => {
    k.i([[x, y], [x - r * 0.32, y + r * 0.44], [x - r, y + r * 0.1]], w, col, 0.3)
    k.i([[x, y], [x + r * 0.32, y + r * 0.44], [x + r, y + r * 0.1]], w, col, 0.3)
  }
  return k
}

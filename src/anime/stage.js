// Декорації для істот: по одній місцині на яйце. Кожна малюється один раз трьома шарами:
// далекий, середній із землею, передній розмитий.
// Координати: висота завжди 1000 (від −500 до 500), w — половина ширини, земля починається приблизно з y = 200.
import { clamp, lerp, rng } from '../fxKit'
import { makePen, mix, ring, tube } from './pen'

const { sin, cos, PI } = Math
const TAU = PI * 2

/* ---------- помічники ---------- */
const sky = (k, w, ...c) => {
  k.ctx.fillStyle = k.grad(0, -500, 0, 330, ...c)
  k.ctx.fillRect(-w - 60, -560, w * 2 + 120, 1120)
}
// лінія пагорбів чи гір; sharp = гострі вершини
const ridge = (w, y, h, step, seed, sharp = 0) => {
  const R = rng(seed)
  const p = [[-w - 200, 640, 1], [-w - 200, y, sharp]]
  for (let x = -w - 120; x <= w + 120; x += step) p.push([x + (R() - 0.5) * step * 0.6, y - (sharp ? 0.15 + R() : R()) * h * (p.length % 2 ? 1 : 0.35), sharp])
  p.push([w + 200, y, sharp], [w + 200, 640, 1])
  return p
}
// купчаста хмара: рівний низ, пухкий верх; кожна пухлина має своє світло й тінь
const cloud = (k, x, y, s, seed, lit, mid, low) => {
  const R = rng(seed * 97)
  const m = [mid, mix(mid, low, 0.42), lit, lit]
  const P = []
  for (const [n, wide, up, r] of [[5, 190, 118, 52], [7, 300, 66, 50], [9, 420, 14, 40]]) for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n
    const h = sin(u * PI) ** 0.7
    P.push([x + ((u - 0.5) * wide + (R() - 0.5) * 34 + (up > 100 ? (R() - 0.5) * 60 : 0)) * s, y - (up * h + R() * 22) * s, (r * (0.55 + h * 0.5) + R() * 16) * s])
  }
  // спільна тінь унизу
  k.f(P.map(([a, b, r]) => ring(a + 9 * s, b + 13 * s, r)), mix(mid, low, 0.8))
  P.forEach(([a, b, r]) => {
    const d = clamp((y - b) / (150 * s))
    k.s(ring(a, b, r), m, { w: 0, sh: r * 0.36, hi: r * 0.05, rim: null, fill: k.grad(0, b - r, 0, b + r, mix(lit, mid, (1 - d) * 0.4), mix(mid, low, (1 - d) * 0.3)) })
  })
}
// промені світла віялом з точки
const rays = (k, x, y, a0, a1, n, len, col, a, seed = 1) => {
  const R = rng(seed * 31)
  const g = k.rad(x, y, len, k.alpha(col, a), k.alpha(col, a * 0.55), k.alpha(col, 0))
  for (let i = 0; i < n; i++) {
    const q = lerp(a0, a1, (i + 0.2 + R() * 0.6) / n)
    const d = 0.012 + R() * 0.035
    k.f([[x, y, 1], [x + cos(q - d) * len, y + sin(q - d) * len, 1], [x + cos(q + d) * len, y + sin(q + d) * len, 1]], g, 0.5 + R() * 0.5, 'lighter')
  }
}
const grass = (k, w, y0, y1, n, h, cols, seed) => {
  const R = rng(seed)
  for (let i = 0; i < n; i++) {
    const u = i / n
    const x = -w - 20 + R() * (w * 2 + 40)
    const y = lerp(y0, y1, u)
    const q = h * (0.5 + u * 0.8) * (0.6 + R() * 0.7)
    for (let j = -1; j <= 1; j++) k.i([[x + j * q * 0.12, y], [x + j * q * 0.3, y - q * 0.6], [x + j * q * (0.5 + R() * 0.3), y - q * (1 - Math.abs(j) * 0.2)]], q * 0.17, cols[Math.floor(R() * cols.length)], 0.1)
  }
}
const stars = (k, w, y1, n, seed, r = 3) => {
  const R = rng(seed)
  for (let i = 0; i < n; i++) {
    const x = (R() * 2 - 1) * (w + 20)
    const y = lerp(-500, y1, R() ** 1.2)
    const q = R()
    if (q > 0.93) k.star(x, y, 9 + R() * 11, '#fff', 0.9)
    else k.f(ring(x, y, r * (0.35 + q * 0.6)), '#fff', 0.35 + R() * 0.6)
  }
}
// гілляста рослина або корал
const branch = (k, x, y, l, a, w, col, R, d = 0) => {
  const X = x + cos(a) * l
  const Y = y + sin(a) * l
  k.f(tube([[x, y], [(x + X) / 2 + (R() - 0.5) * l * 0.2, (y + Y) / 2], [X, Y]], [w, w * 0.8, w * 0.62], 5), col)
  if (d < 3) for (const s of [-1, 1]) branch(k, X, Y, l * (0.62 + R() * 0.2), a + s * (0.3 + R() * 0.4), w * 0.62, col, R, d + 1)
}
const fern = (k, x, y, l, a, col, col2, n = 9) => {
  const sp = [[x, y], [x + cos(a) * l * 0.5, y + sin(a) * l * 0.6], [x + cos(a) * l * 1.05, y + sin(a) * l * 0.72]]
  const P = k.walk(sp, n + 2)
  k.l(sp, l * 0.018, col2)
  P.forEach(([px, py, q], i) => {
    if (!i) return
    const u = i / (n + 1)
    const L = l * 0.34 * sin(clamp(u * 0.86 + 0.12) * PI) + l * 0.03
    for (const s of [-1, 1]) {
      const b = q + s * (1.15 - u * 0.5)
      k.f([[px, py, 1], [px + cos(b - 0.2 * s) * L * 0.55, py + sin(b - 0.2 * s) * L * 0.55], [px + cos(b) * L, py + sin(b) * L, 1], [px + cos(b + 0.25 * s) * L * 0.5, py + sin(b + 0.25 * s) * L * 0.5]], s < 0 ? col : col2)
    }
  })
}
const stone = (k, x, y, r, m, seed, o) => {
  const R = rng(seed * 53)
  const P = []
  for (let i = 0; i < 9; i++) {
    const a = PI + (i / 8) * PI
    P.push([x + cos(a) * r * (0.85 + R() * 0.3), y + sin(a) * r * (0.5 + R() * 0.32), i % 2])
  }
  P.push([x + r * 0.94, y + r * 0.1], [x, y + r * 0.2], [x - r * 0.94, y + r * 0.1])
  k.f(ring(x + r * 0.1, y + r * 0.1, r * 1.12, r * 0.17), 'rgba(10,4,30,.28)')
  k.s(P, m, { w: 0, sh: r * 0.3, hi: r * 0.1, rim: null, ...o })
}

/* ---------- місцини ---------- */
const far = {
  // сонячна лісова галявина
  white(k, w) {
    sky(k, w, '#1f7fe0', '#5fb4fa', '#b4e2ff', '#f4fbef')
    k.glow(w * 0.62, -330, 420, '#fff6c8', 0.9)
    k.f(ring(w * 0.62, -330, 58), '#fffdf0')
    cloud(k, -w * 0.68, 120, 1.5, 3, '#ffffff', '#e6f3fd', '#9cc6e8')
    cloud(k, w * 0.72, 140, 1.25, 5, '#ffffff', '#e6f3fd', '#a6cdec')
    cloud(k, w * 0.02, -240, 0.5, 8, '#ffffff', '#eef7fe', '#b0d4f0')
    cloud(k, -w * 0.6, -350, 0.42, 9, '#ffffff', '#eef7fe', '#b0d4f0')
    k.f(ridge(w, 190, 110, 190, 4), '#86bcd0', 0.85)
    k.f(ridge(w, 220, 80, 150, 9), '#8ccf86')
    // далекі дерева
    const R = rng(12)
    for (let x = -w; x < w; x += 46) k.f(ring(x + R() * 30, 214 - R() * 12, 20 + R() * 16, 16 + R() * 12), R() > 0.5 ? '#5fae62' : '#74bd6a')
  },
  // руїни рунного кола в сутінках
  runic(k, w) {
    sky(k, w, '#071b2c', '#0f4256', '#22877f', '#a9e6bd')
    stars(k, w, 0, 90, 5, 3)
    k.glow(0, -90, 520, '#7ff0d0', 0.5)
    // велике рунне коло в небі
    k.l(ring(0, -90, 300, 300), 5, '#b8ffe4', 0.55)
    k.l(ring(0, -90, 262, 262), 3, '#b8ffe4', 0.4)
    for (let i = 0; i < 16; i++) k.rune(cos((i / 16) * TAU) * 281, -90 + sin((i / 16) * TAU) * 281, 13, i, '#d8fff0', 0.7, (i / 16) * TAU + PI / 2)
    k.f(ridge(w, 190, 150, 170, 6), '#1f6f70', 0.9)
    // далекі арки
    for (const [x, s] of [[-w * 0.78, 1.1], [w * 0.7, 1.35], [w * 0.28, 0.7], [-w * 0.34, 0.75]]) {
      const c = '#175459'
      k.f([[x - 78 * s, 230, 1], [x - 74 * s, 230 - 230 * s, 1], [x - 46 * s, 230 - 230 * s, 1], [x - 44 * s, 230, 1]], c)
      k.f([[x + 44 * s, 230, 1], [x + 46 * s, 230 - 210 * s, 1], [x + 76 * s, 230 - 224 * s, 1], [x + 78 * s, 230, 1]], c)
      k.f([[x - 88 * s, 230 - 226 * s, 1], [x, 230 - 262 * s], [x + (s > 1 ? 88 : 20) * s, 230 - 226 * s, 1], [x + (s > 1 ? 88 : 20) * s, 230 - 196 * s, 1], [x, 230 - 224 * s], [x - 88 * s, 230 - 196 * s, 1]], c)
    }
    k.f(ridge(w, 230, 50, 120, 11), '#174b48')
  },
  // морське дно
  water(k, w) {
    sky(k, w, '#a8f4ff', '#3cc0e4', '#157ebc', '#0b4a86')
    rays(k, w * 0.1, -640, 0.9, 2.24, 11, 1250, '#eaffff', 0.5, 3)
    k.f(ridge(w, 200, 270, 210, 21), '#1572a8', 0.7)
    k.f(ridge(w, 230, 160, 150, 17), '#0f5c92', 0.85)
    const R = rng(8)
    for (let i = 0; i < 7; i++) { // далека зграйка
      const x = -w * 0.5 + i * 38 + R() * 20
      const y = -150 + R() * 90
      k.f([[x - 16, y], [x, y - 8], [x + 14, y, 1], [x + 24, y - 9, 1], [x + 24, y + 9, 1], [x + 14, y, 1], [x, y + 8]], '#0d6aa6', 0.75)
    }
  },
  // джунглі
  scaly(k, w) {
    sky(k, w, '#effcb8', '#b9e88e', '#5fb878', '#2f8a5c')
    k.glow(w * 0.3, -420, 640, '#fbffd0', 0.7)
    const R = rng(33)
    for (const [c, n, a, y] of [['#8fd08a', 9, 0.8, 190], ['#5fae6c', 7, 0.9, 215], ['#3a8a56', 6, 1, 240]]) for (let i = 0; i < n; i++) {
      const x = -w + ((i + R() * 0.8) / n) * w * 2.05
      const t = 16 + R() * 20
      k.f([[x - t, y + 40, 1], [x - t * 0.6, -100], [x - t * 0.8, -520, 1], [x + t * 0.8, -520, 1], [x + t * 0.6, -100], [x + t, y + 40, 1]], c, a)
      k.f([0, 1, 2, 3].map((q) => ring(x + (q - 1.5) * 90, -470 + R() * 70, 90 + R() * 40, 62)), c, a)
    }
    // водоспад
    k.f([[-w * 0.52 - 34, -520, 1], [-w * 0.52 + 40, -520, 1], [-w * 0.52 + 54, 240, 1], [-w * 0.52 - 46, 240, 1]], k.grad(0, -500, 0, 240, '#e8fff4', '#c4f4ec', '#ffffff'), 0.9)
    for (let i = 0; i < 6; i++) k.l([[-w * 0.52 - 26 + i * 13, -520], [-w * 0.52 - 32 + i * 15, 230]], 3, '#8fd8d0', 0.6)
    k.puff([0, 1, 2, 3, 4].map((i) => [-w * 0.52 - 70 + i * 36, 236, 26 + (i % 2) * 10]), '#f4fffa', { w: 0, sh: 0, hi: 0, rim: null })
    rays(k, w * 0.4, -620, 1.5, 2.7, 8, 1200, '#fdffd8', 0.42, 7)
  },
  // полярне сяйво
  frozen(k, w) {
    sky(k, w, '#060c30', '#122c70', '#3a78bc', '#c4ecff')
    stars(k, w, 60, 150, 9, 3.2)
    // завіси сяйва
    for (const [y, h, c1, c2, s] of [[-250, 260, '#5affc0', '#3a7aff', 1], [-170, 210, '#8affd8', '#b06aff', 4], [-330, 180, '#c88aff', '#4ad0ff', 7]]) for (let x = -w - 20; x < w + 20; x += 9) {
      const q = y + sin(x * 0.006 + s) * 60 + sin(x * 0.017 + s * 2) * 24
      const b = 0.16 + 0.16 * (0.5 + 0.5 * sin(x * 0.03 + s)) * (0.6 + 0.4 * sin(x * 0.11 + s))
      k.ctx.fillStyle = k.grad(0, q - h, 0, q + 30, k.alpha(c2, 0), k.alpha(c2, b * 0.7), k.alpha(c1, b * 1.5), k.alpha(c1, 0))
      k.ctx.globalCompositeOperation = 'lighter'
      k.ctx.fillRect(x, q - h, 10, h + 30)
      k.ctx.globalCompositeOperation = 'source-over'
    }
    // крижані гори з гранями
    const R = rng(14)
    for (const [y, h, n, c] of [[205, 300, 6, '#5f9ed6'], [225, 210, 8, '#8cc4ec']]) for (let i = 0; i < n; i++) {
      const x = -w + ((i + 0.3 + R() * 0.5) / n) * w * 2
      const q = h * (0.6 + R() * 0.6)
      const b = q * (0.5 + R() * 0.2)
      k.f([[x - b, y, 1], [x, y - q, 1], [x + b, y, 1]], c)
      k.f([[x - b, y, 1], [x, y - q, 1], [x + b * 0.1, y - q * 0.55, 1], [x - b * 0.12, y, 1]], mix(c, '#ffffff', 0.55))
      k.f([[x, y - q, 1], [x + b * 0.1, y - q * 0.55, 1], [x + b * 0.34, y - q * 0.6, 1]], mix(c, '#ffffff', 0.8))
    }
  },
  // над хмарами
  azure(k, w) {
    sky(k, w, '#0d2f8c', '#2768d8', '#6fb4fb', '#ffe2c4')
    stars(k, w, -240, 34, 4, 2.6)
    k.glow(w * 0.1, 150, 620, '#ffe9c0', 0.75)
    cloud(k, w * 0.78, 40, 1.5, 2, '#ffffff', '#c3d8fa', '#5f7fd0')
    cloud(k, w * 0.6, 180, 1.7, 7, '#fff8ee', '#b4ccf6', '#5a78c8')
    cloud(k, w * 0.42, -300, 0.5, 6, '#ffffff', '#cfe0fb', '#7f9ee0')
    cloud(k, -w * 0.8, 180, 1.5, 9, '#fff8ee', '#b9d0f7', '#6684d2')
    cloud(k, -w * 0.3, 200, 0.8, 12, '#fff4e2', '#c4d6f8', '#7f98dc')
    // літаючий острів
    const x = -w * 0.6
    k.s([[x - 120, -120], [x - 60, -40], [x - 20, 60, 1], [x + 30, -20], [x + 110, -120]], ['#8a7a98', '#5a4a78', '#b0a0b8', '#000'], { w: 0, sh: 26, rim: null })
    k.s([[x - 140, -116], [x - 90, -146], [x, -154], [x + 90, -148], [x + 130, -118], [x + 60, -100], [x - 70, -100]], ['#7fd07a', '#4aa060', '#c8f0a0', '#000'], { w: 0, sh: 14, hi: 6, rim: null })
    k.f([[x + 66, -110, 1], [x + 80, -110, 1], [x + 90, 90], [x + 58, 90]], k.grad(0, -110, 0, 90, k.alpha('#ffffff', 0.95), k.alpha('#ffffff', 0)))
    for (const [a, r] of [[-60, 30], [-24, 38], [14, 28]]) k.s(ring(x + a, -172, r, r * 0.9), ['#5fc070', '#3a9058', '#b0eaa0', '#000'], { w: 0, sh: 12, hi: 6, rim: null })
  },
  // аметистова печера
  crystal(k, w) {
    k.ctx.fillStyle = k.rad(0, -20, w + 420, '#ffe2ff', '#c88af0', '#6a35b8', '#2c1260', '#120628')
    k.ctx.fillRect(-w - 60, -560, w * 2 + 120, 1120)
    const R = rng(41)
    for (let i = 0; i < 26; i++) { // далекі кристали по колу
      const a = (i / 26) * TAU + R() * 0.2
      const q = 0.62 + R() * 0.2
      const x = cos(a) * (w * q + 60)
      const y = sin(a) * 330 * (q + 0.3) - 20
      k.crys(x * 1.25, y * 1.25, 120 + R() * 140, 18 + R() * 18, a - PI / 2, ['#8f5ae0', '#a86af0', '#7a48cc'][i % 3], { w: 0 })
    }
    // стіни печери
    const wall = (r, c, s) => {
      const Q = rng(s)
      const P = []
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * TAU
        P.push([cos(a) * (w * r + 60) * (0.9 + Q() * 0.2), sin(a) * 430 * r * (0.86 + Q() * 0.26), 1])
      }
      k.ctx.save()
      k.ctx.beginPath()
      k.ctx.rect(-w - 80, -580, w * 2 + 160, 1160)
      P.forEach(([x, y], i) => k.ctx[i ? 'lineTo' : 'moveTo'](x, y))
      k.ctx.closePath()
      k.ctx.fillStyle = c
      k.ctx.fill('evenodd')
      k.ctx.restore()
    }
    wall(0.98, '#4a2090', 5)
    wall(1.12, '#2c1260', 9)
    rays(k, 0, -620, 1.1, 2.04, 7, 1150, '#ffe6ff', 0.34, 6)
  },
  // нічний ліс і кратер метеорита
  cosmic(k, w) {
    sky(k, w, '#05041a', '#160f48', '#3a2080', '#8a4ab0')
    // Чумацький Шлях
    const R = rng(77)
    k.G(0, -170, -0.42, () => {
      for (let i = 0; i < 26; i++) k.glow(-w * 1.3 + (i / 25) * w * 2.6, -170 + sin(i) * 34, 130 + R() * 120, ['#5a3ad0', '#c050c0', '#3a7ae0', '#f0a0d0'][i % 4], 0.3)
      for (let i = 0; i < 330; i++) k.f(ring((R() * 2 - 1) * w * 1.3, -170 + (R() - 0.5) * (R() - 0.5) * 520, 0.8 + R() * 2.2), '#fff', 0.35 + R() * 0.6)
    })
    stars(k, w, 160, 150, 3, 3.4)
    // планета з кільцем
    const x = w * 0.6
    k.l(ring(x, -290, 150, 34, -0.35), 9, '#ffd8a0', 0.5)
    k.s(ring(x, -290, 78), ['#ff9a7a', '#8a3a8a', '#ffe0b0', '#000'], { w: 0, sh: 34, hi: 8, rim: null })
    k.ctx.save()
    k.ctx.beginPath()
    k.ctx.rect(x - 200, -286, 400, 200)
    k.ctx.clip()
    k.l(ring(x, -290, 150, 34, -0.35), 9, '#ffe6c0', 0.95)
    k.ctx.restore()
    // метеори
    for (const [a, y, l] of [[-0.7, -330, 210], [-0.2, -420, 150], [0.05, -240, 120]]) {
      k.i([[w * a + l, y - l * 0.62], [w * a + l * 0.4, y - l * 0.25], [w * a, y]], 9, '#fff4d8', 0.96)
      k.star(w * a, y, 17, '#fff')
    }
    k.f(ridge(w, 200, 90, 160, 8), '#241255')
    for (let i = 0; i < w / 9; i++) { // ліс на обрії
      const q = (R() * 2 - 1) * (w + 30)
      const h = 50 + R() * 90
      k.f([[q - h * 0.26, 226, 1], [q, 226 - h, 1], [q + h * 0.26, 226, 1]], R() > 0.5 ? '#160a3a' : '#1c0f48')
    }
  },
  // лавове поле
  demonic(k, w) {
    sky(k, w, '#120208', '#4a0a14', '#b8301a', '#ffb850')
    k.glow(w * 0.4, 190, 560, '#ff8a3a', 0.7)
    // вулкан
    const x = w * 0.46
    k.f([[x - 330, 230, 1], [x - 150, 0], [x - 60, -140, 1], [x + 56, -140, 1], [x + 150, 10], [x + 330, 230, 1]], '#3a0f1c')
    k.f([[x - 60, -140, 1], [x + 56, -140, 1], [x + 20, -40], [x + 44, 60], [x + 6, 230, 1], [x - 30, 230, 1], [x - 6, 80], [x - 34, -20]], k.grad(0, -140, 0, 230, '#fff2b0', '#ffb02e', '#ff5a1e'))
    k.fire(x, -128, 150, 240, ['#c92a1c', '#ff7a1e', '#ffc84a', '#fff3c0'], { n: 5, ph: 2 })
    const R = rng(19)
    for (const [y, s, c, l] of [[-330, 0.8, '#5a1622', '#c0402a'], [-410, 1.1, '#34101c', '#7a2422'], [-500, 1.4, '#1c0812', '#3a1218']]) {
      const n = Math.ceil((w * 2.2) / (330 * s))
      for (let i = 0; i <= n; i++) cloud(k, -w * 1.1 + ((i + R() * 0.6) / n) * w * 2.2, y + R() * 60, s * (0.8 + R() * 0.4), i + 20, c, c, l)
    }
    k.f(ridge(w, 200, 190, 130, 23, 1), '#2c0a18')
    k.f(ridge(w, 226, 90, 90, 29, 1), '#1c0612')
  },
  // небеса
  divine(k, w) {
    sky(k, w, '#2f5fc4', '#7fa8ea', '#ffc6a4', '#ffe09a')
    k.glow(0, -90, 620, '#ffe9a8', 0.75)
    rays(k, 0, -90, 0, TAU, 24, 1100, '#fff3c0', 0.42, 2)
    k.f(ring(0, -90, 104), '#fff6d0', 0.95)
    cloud(k, -w * 0.72, 110, 1.6, 4, '#fff6e4', '#ffd2b4', '#c97a9a')
    cloud(k, w * 0.74, 90, 1.7, 6, '#fff6e4', '#ffd2b4', '#c97a9a')
    cloud(k, -w * 0.5, -320, 0.5, 3, '#fff4e0', '#ffd8c0', '#b48ac0')
    cloud(k, w * 0.42, -350, 0.42, 8, '#fff4e0', '#ffd8c0', '#b48ac0')
    // далекий храм
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = s * (w * 0.3 + i * 70)
      const h = 230 - i * 40
      k.f([[x - 13, 220, 1], [x - 11, 220 - h, 1], [x + 11, 220 - h, 1], [x + 13, 220, 1]], '#fff0d4', 0.9)
      k.f([[x - 24, 220 - h, 1], [x + 24, 220 - h, 1], [x + 20, 206 - h, 1], [x - 20, 206 - h, 1]], '#f0b84a', 0.95)
    }
    cloud(k, -w * 0.32, 236, 0.9, 11, '#ffeed8', '#ffc4a8', '#c0789c')
    cloud(k, w * 0.3, 240, 1, 13, '#ffeed8', '#ffc4a8', '#c0789c')
  },
}

const ground = (k, w, y, ...c) => {
  k.f([[-w - 200, 640, 1], [-w - 200, y + 6], [-w * 0.4, y - 8], [w * 0.4, y + 6], [w + 200, y - 6], [w + 200, 640, 1]], k.grad(0, y - 10, 0, 500, ...c))
}
const mid = {
  white(k, w) {
    ground(k, w, 236, '#b8e86a', '#7fcb52', '#3f9a44')
    // стежка
    k.f([[-40, 232], [46, 232], [40, 290], [190, 380], [330, 520, 1], [-420, 520, 1], [-190, 380], [-30, 300]], k.grad(0, 232, 0, 500, '#ecd49a', '#c9a262'), 0.9)
    // дуби й каміння обабіч галявини
    const P = { w: 0, rim: null }
    const oak = (x, y, z, seed) => {
      const Q = rng(seed)
      k.s(tube([[x, y + 14], [x + 6 * z, y - 110 * z], [x - 4 * z, y - 230 * z]], [34 * z, 23 * z, 18 * z]), ['#8a5f3e', '#5d3d30', '#b88a5a', '#000'], { ...P, sh: 12 * z })
      k.s(tube([[x + 2 * z, y - 130 * z], [x + 70 * z, y - 200 * z]], [13 * z, 7 * z], 6), '#5d3d30', { ...P, sh: 0 })
      const crown = Array.from({ length: 13 }, (_, q) => { const a = q * 2.4; const r = Math.sqrt(q / 13); return [x + cos(a) * r * 150 * z, y - 290 * z + sin(a) * r * 92 * z, (62 + Q() * 26) * z] })
      k.f(crown.map(([a, b, r]) => ring(a + 8 * z, b + 16 * z, r)), '#2f7a44')
      crown.sort((a, b) => b[1] - a[1]).forEach(([a, b, r]) => k.s(ring(a, b, r), ['#57b04c', '#3a9048', '#8fd860', '#000'], { ...P, sh: r * 0.42, hi: r * 0.1 }))
    }
    const q = clamp(w / 640, 0.42, 1) // на вузькому екрані дерева менші й стоять по краях
    oak(-w * 0.8, 262, 1.15 * q, 3)
    oak(w * 0.74, 258, 1.3 * q, 8)
    oak(w * 0.42, 240, 0.62 * q, 5)
    oak(-w * 0.44, 238, 0.54 * q, 6)
    for (const [x, y, r] of [[w * 0.56, 296, 52 * q], [w * 0.65, 308, 34 * q], [-w * 0.6, 302, 40 * q]]) k.s([[x - r * 1.3, y, 1], [x - r * 1.05, y - r * 0.7], [x - r * 0.2, y - r * 1.05], [x + r * 0.8, y - r * 0.75], [x + r * 1.35, y, 1]], ['#b8bcc4', '#7f8796', '#e6eaf0', '#000'], { ...P, sh: r * 0.4, hi: r * 0.12 })
    grass(k, w, 270, 500, Math.round(w * 0.36), 50, ['#4fae4a', '#8fd860', '#3a9444', '#b4ec7a'], 5)
    const R = rng(9)
    for (let i = 0; i < w / 14; i++) {
      const X = (R() * 2 - 1) * w
      const Y = 300 + R() * 190
      const r = 5 + (Y - 290) * 0.035
      for (let q = 0; q < 6; q++) k.f(ring(X + cos(q * 1.047) * r, Y + sin(q * 1.047) * r * 0.8, r * 0.62), '#fff')
      k.f(ring(X, Y, r * 0.55), '#ffc83c')
    }
  },
  runic(k, w) {
    ground(k, w, 244, '#3f9a78', '#1c5a50', '#0a2628')
    const men = (x, y, s, i) => {
      k.s([[x - 60 * s, y, 1], [x - 66 * s, y - 220 * s], [x - 30 * s, y - 300 * s, 1], [x + 34 * s, y - 284 * s, 1], [x + 62 * s, y - 190 * s], [x + 56 * s, y, 1]], ['#4f7a7a', '#22444e', '#a0d8c0', '#000'], { w: 0, sh: 30 * s, hi: 10 * s, rim: null })
      for (let q = 0; q < 3; q++) {
        k.glow(x, y - (70 + q * 72) * s, 62 * s, '#6affd8', 0.6)
        k.rune(x, y - (70 + q * 72) * s, 24 * s, i + q, '#d0fff0', 1)
      }
      k.f([[x - 74 * s, y + 6, 1], [x - 50 * s, y - 26 * s], [x, y - 14 * s], [x + 50 * s, y - 24 * s], [x + 70 * s, y + 6, 1]], '#2f7a5a')
    }
    men(-w * 0.8, 330, 1.12, 1)
    men(w * 0.82, 336, 1.24, 5)
    men(-w * 0.46, 272, 0.62, 8)
    men(w * 0.48, 270, 0.56, 11)
    // сяйне коло на землі
    k.G(0, 368, 0, () => {
      k.glow(0, 368, 420, '#5affd0', 0.45)
      for (const [r, q] of [[330, 7], [286, 4], [180, 4]]) k.l(ring(0, 368, r), q, '#c8fff0', 0.75)
      for (let i = 0; i < 14; i++) k.rune(cos((i / 14) * TAU) * 308, 368 + sin((i / 14) * TAU) * 308, 17, i + 3, '#e0fff6', 0.9, (i / 14) * TAU + PI / 2)
      for (let i = 0; i < 6; i++) k.l([[cos((i / 6) * TAU) * 286, 368 + sin((i / 6) * TAU) * 286, 1], [cos(((i + 2) / 6) * TAU) * 286, 368 + sin(((i + 2) / 6) * TAU) * 286, 1]], 3, '#c8fff0', 0.5)
    }, 1, 0.24)
    grass(k, w, 280, 500, Math.round(w * 0.22), 46, ['#2f8a66', '#1c5a4a', '#5fc08a'], 7)
  },
  water(k, w) {
    ground(k, w, 256, '#d8d8a8', '#7fb8a8', '#2a6a88')
    for (let i = 0; i < 9; i++) k.i([[-w + i * w * 0.24, 300 + i * 20], [-w + i * w * 0.24 + 90, 292 + i * 20], [-w + i * w * 0.24 + 190, 304 + i * 20]], 7, '#5fa0a0', 0.5)
    const R = rng(27)
    // водорості
    for (const [x, c] of [[-0.92, '#2f8a5a'], [-0.84, '#3fa86a'], [-0.74, '#2a7a58'], [0.8, '#3fa86a'], [0.9, '#2f8a5a'], [0.97, '#2a7a58']]) {
      const X = x * w
      const h = 260 + R() * 260
      const sp = [0, 1, 2, 3, 4, 5].map((i) => [X + sin(i * 1.3 + x * 9) * 26, 330 - (i / 5) * h])
      k.f(tube(sp, [9, 13, 13, 11, 8, 0], 14), c)
      k.walk(sp, 13).forEach(([px, py], i) => i && i < 12 && k.f([[px, py], [px + (i % 2 ? 40 : -40), py - 18], [px + (i % 2 ? 62 : -62), py - 44, 1], [px + (i % 2 ? 24 : -24), py - 34]], c))
    }
    // корали
    for (const [x, y, l, c] of [[-0.62, 330, 74, '#ff7a8a'], [0.66, 336, 84, '#ffb04a'], [-0.44, 286, 44, '#d06ad0'], [0.44, 288, 46, '#ff8ab0']]) branch(k, x * w, y, l, -PI / 2, l * 0.2, c, R)
    stone(k, -w * 0.72, 372, 96, ['#4a7a96', '#24506e', '#9cd0dc', '#000'], 3)
    stone(k, w * 0.78, 384, 120, ['#4a7a96', '#24506e', '#9cd0dc', '#000'], 6)
    for (const [x, y, r] of [[-0.36, 400, 26], [0.34, 420, 30]]) k.s([[x * w - r, y, 1], [x * w - r * 0.9, y - r * 0.8], [x * w, y - r * 1.2], [x * w + r * 0.9, y - r * 0.8], [x * w + r, y, 1]], ['#ffc8a8', '#c98a8a', '#fff0e0', '#000'], { w: 0, sh: r * 0.3, rim: null })
  },
  scaly(k, w) {
    ground(k, w, 246, '#8fc85a', '#3f8a46', '#1a4a30')
    const f = (x, y, l, a) => { for (const q of [-1.1, -0.6, -0.15, 0.3, 0.75]) fern(k, x, y, l * (1 - Math.abs(q) * 0.2), -PI / 2 + q + a, '#5fb858', '#2f7a42') }
    f(-w * 0.82, 340, 250, 0.2)
    f(w * 0.84, 350, 280, -0.2)
    f(-w * 0.42, 262, 110, 0)
    f(w * 0.5, 262, 120, 0)
    stone(k, w * 0.6, 350, 90, ['#7a8a6a', '#42563f', '#c0d09a', '#000'], 4)
    stone(k, -w * 0.62, 372, 70, ['#7a8a6a', '#42563f', '#c0d09a', '#000'], 8)
    // ліани
    const R = rng(6)
    for (let i = 0; i < 6; i++) {
      const x = (i < 3 ? -1 : 1) * w * (0.55 + R() * 0.45)
      const l = 160 + R() * 240
      const sp = [[x, -540], [x + 20, -540 + l * 0.5], [x - 6, -540 + l]]
      k.l(sp, 9, '#2f6a3a')
      k.walk(sp, 9).forEach(([px, py], q) => q > 1 && k.f([[px, py, 1], [px + (q % 2 ? 26 : -26), py + 4], [px + (q % 2 ? 36 : -36), py + 30, 1], [px + (q % 2 ? 10 : -10), py + 22]], q % 2 ? '#5fb04a' : '#3f8a44'))
    }
    grass(k, w, 270, 500, Math.round(w * 0.3), 60, ['#3f8f44', '#6fc04e', '#2a6f3c', '#9fdc62'], 8)
    for (const [x, y] of [[-0.3, 330], [0.26, 410], [-0.5, 440], [0.7, 440]]) for (let q = 0; q < 5; q++) k.f(ring(x * w + cos(q * 1.257) * 11, y + sin(q * 1.257) * 9, 8), q % 2 ? '#ff7ab0' : '#ff9ac8')
  },
  frozen(k, w) {
    ground(k, w, 236, '#f8fdff', '#cfeafa', '#7fb0dc')
    for (let i = 0; i < 7; i++) k.i([[-w + i * w * 0.32, 300 + (i % 3) * 60], [-w + i * w * 0.32 + 130, 286 + (i % 3) * 60], [-w + i * w * 0.32 + 270, 306 + (i % 3) * 60]], 12, '#a8d0ee', 0.5)
    // замерзле озеро
    k.f([[-300, 372], [-120, 338], [150, 340], [330, 380], [150, 424], [-160, 420]], k.grad(0, 336, 0, 424, '#bfe8ff', '#7ac0ec'), 0.9)
    for (const [x, y, l] of [[-120, 372, 120], [60, 392, 150], [120, 362, 90]]) k.i([[x, y], [x + l * 0.5, y - 5], [x + l, y + 2]], 6, '#ffffff', 0.4)
    for (const [x, y, s] of [[-0.8, 350, 1.25], [0.82, 356, 1.4], [-0.5, 270, 0.6], [0.52, 268, 0.62]]) for (const [d, l, a, c] of [[-46, 150, -0.34, '#8fd0f8'], [40, 170, 0.3, '#a8dcfa'], [-4, 250, 0.02, '#bfe8ff'], [70, 100, 0.6, '#8fd0f8'], [-78, 96, -0.62, '#7ac0f0']]) k.crys(x * w + d * s, y, l * s, 27 * s, a, c, { w: 0, glow: 0.12 })
    for (const [x, y, r] of [[-0.8, 372, 150], [0.84, 382, 170], [-0.5, 280, 70], [0.52, 280, 74]]) k.f([[x * w - r, y, 1], [x * w - r * 0.5, y - r * 0.24], [x * w + r * 0.3, y - r * 0.2], [x * w + r, y, 1]], '#f2faff')
  },
  azure(k, w) {
    const R = rng(3)
    for (const [y, s, c, base] of [[262, 0.55, ['#e6f0ff', '#9dbcf2', '#5f84d8'], '#7ea4ea'], [330, 0.75, ['#f4f9ff', '#b4ccf6', '#6c8ede'], '#9bbaf0'], [430, 1, ['#ffffff', '#cddffb', '#86a6e8'], '#bcd2f8']]) {
      k.f([[-w - 200, y - 4, 1], [w + 200, y - 4, 1], [w + 200, 640, 1], [-w - 200, 640, 1]], base)
      const n = Math.ceil((w * 2.3) / (270 * s))
      for (let i = 0; i <= n; i++) cloud(k, -w * 1.15 + ((i + R() * 0.5) / n) * w * 2.3, y + 24, s * (0.8 + R() * 0.45), i + y, ...c)
    }
  },
  crystal(k, w) {
    ground(k, w, 262, '#7a48c0', '#48228a', '#1c0a44')
    // озерце світла
    k.G(0, 372, 0, () => {
      k.glow(0, 372, 420, '#ff9aff', 0.5)
      k.f(ring(0, 372, 340), k.rad(0, 372, 340, '#ffd8ff', '#c080f0', '#6a3ac0'), 0.5)
      k.l(ring(0, 372, 340), 5, '#ffe0ff', 0.6)
    }, 1, 0.2)
    const gr = (x, y, s, cs) => {
      for (const [d, l, a, q] of [[-70, 190, -0.5, 1], [76, 180, 0.52, 2], [-34, 280, -0.2, 0], [44, 260, 0.24, 1], [0, 360, 0.03, 2], [-104, 110, -0.8, 0], [108, 110, 0.84, 1], [16, 150, 0.1, 0]]) k.crys(x + d * s, y, l * s, 34 * s, a, cs[q], { w: 0, glow: 0.16 })
    }
    gr(-w * 0.82, 350, 1.15, ['#b06af4', '#d08aff', '#8f52e6'])
    gr(w * 0.84, 360, 1.25, ['#ff7ad0', '#c070ff', '#9a5af0'])
    gr(-w * 0.46, 276, 0.5, ['#7ad0ff', '#a890ff', '#c080ff'])
    gr(w * 0.48, 276, 0.46, ['#8f6aff', '#ffa0e0', '#b070ff'])
    const R = rng(15)
    for (let i = 0; i < 14; i++) k.crys((R() * 2 - 1) * w, 300 + R() * 170, 26 + R() * 40, 8 + R() * 7, (R() - 0.5) * 0.9, ['#d090ff', '#ff9ae0', '#8fc8ff'][i % 3], { w: 0 })
    // стеля
    for (let i = 0; i < 8; i++) k.crys(-w + ((i + 0.5) / 8) * w * 2, -530, 120 + R() * 170, 20 + R() * 18, PI + (R() - 0.5) * 0.3, ['#7a48cc', '#9a62ea'][i % 2], { w: 0 })
  },
  cosmic(k, w) {
    ground(k, w, 236, '#4a3490', '#2a1a60', '#0e0730')
    // кратер із розпеченим краєм
    k.G(0, 370, 0, () => {
      k.f(ring(0, 370, 470), '#1a0f44')
      k.l(ring(0, 370, 470), 16, '#6a4ac0', 0.9)
      k.f(ring(0, 380, 400), k.rad(0, 380, 400, '#ffd89a', '#ff7a5a', '#7a2a8a', '#1a0f44'), 0.95)
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + 0.1
        k.i([[cos(a) * 470, 370 + sin(a) * 470], [cos(a + 0.03) * 560, 370 + sin(a + 0.03) * 560], [cos(a) * 660, 370 + sin(a) * 660]], 26, '#1a0f44', 0.05)
      }
    }, 1, 0.21)
    k.glow(0, 360, 480, '#ff9a6a', 0.45)
    // уламки метеорита
    const met = (x, y, r, s) => {
      stone(k, x, y, r, ['#4a3a68', '#1f1440', '#a890d8', '#000'], s)
      k.glow(x, y - r * 0.3, r * 1.4, '#ff8a4a', 0.5)
      k.i([[x - r * 0.5, y - r * 0.1], [x - r * 0.1, y - r * 0.34], [x + r * 0.2, y - r * 0.2], [x + r * 0.6, y - r * 0.4]], r * 0.1, '#ffd070', 0.4)
      k.i([[x - r * 0.1, y - r * 0.34], [x - r * 0.04, y - r * 0.6]], r * 0.08, '#ffd070', 0.2)
    }
    met(-w * 0.76, 356, 120, 2)
    met(w * 0.78, 372, 140, 5)
    met(-w * 0.44, 288, 46, 7)
    met(w * 0.42, 290, 52, 9)
    const R = rng(31)
    for (let i = 0; i < 12; i++) stone(k, (R() * 2 - 1) * w, 290 + R() * 190, 9 + R() * 18, ['#5a4688', '#2a1a58', '#b8a0e8', '#000'], i + 11)
  },
  demonic(k, w) {
    ground(k, w, 242, '#5a1c20', '#2c0d18', '#0e040a')
    // ріка лави
    k.f([[w * 0.4, 238], [w * 0.52, 240], [w * 0.3, 290], [w * 0.5, 350], [w * 0.2, 430], [w * 0.4, 540, 1], [-w * 0.3, 540, 1], [-w * 0.1, 440], [w * 0.2, 350], [w * 0.12, 286]], k.grad(0, 238, 0, 500, '#fff0a0', '#ffa82e', '#ff5a1e'))
    k.glow(w * 0.2, 390, 420, '#ff7a2a', 0.6)
    const R = rng(13)
    for (let i = 0; i < 9; i++) stone(k, w * (0.02 + R() * 0.4), 300 + i * 24, 16 + R() * 22, ['#3a1820', '#16070e', '#8a3a2a', '#000'], i + 2)
    // шпилі
    for (const [x, y, h, b, a] of [[-0.9, 350, 380, 60, 0.1], [-0.7, 360, 250, 46, -0.06], [0.9, 356, 420, 64, -0.12], [0.72, 366, 240, 44, 0.08], [-0.5, 280, 130, 24, 0.05]]) k.G(x * w, y, a, () => k.s([[x * w - b, y, 1], [x * w - b * 0.4, y - h * 0.5], [x * w, y - h, 1], [x * w + b * 0.5, y - h * 0.46], [x * w + b, y, 1]], ['#46202c', '#1c0a14', '#d8602e', '#000'], { w: 0, sh: 16, hi: 6, rim: null }))
    for (const L of [[[-w * 0.84, 372], [-w * 0.6, 392], [-w * 0.5, 430], [-w * 0.24, 446]], [[-w * 0.6, 392], [-w * 0.44, 370]], [[w * 0.62, 400], [w * 0.8, 430], [w * 0.96, 424]]]) {
      k.i(L, 16, '#ff5a1e', 0.3)
      k.i(L, 7, '#ffe08a', 0.3)
    }
  },
  divine(k, w) {
    const R = rng(4)
    for (const [y, s, c, base] of [[270, 0.6, ['#ffe6cc', '#f7b4a4', '#a8688f'], '#e09a9c'], [350, 0.8, ['#fff0dc', '#ffc8b0', '#b8789a'], '#eeb0a4']]) {
      k.f([[-w - 200, y - 4, 1], [w + 200, y - 4, 1], [w + 200, 640, 1], [-w - 200, 640, 1]], base)
      const n = Math.ceil((w * 2.3) / (270 * s))
      for (let i = 0; i <= n; i++) cloud(k, -w * 1.15 + ((i + R() * 0.5) / n) * w * 2.3, y + 24, s * (0.8 + R() * 0.45), i + y, ...c)
    }
    // колони
    for (const s of [-1, 1]) {
      const x = s * w * 0.84
      k.s([[x - 52, 400, 1], [x - 46, -270, 1], [x + 46, -270, 1], [x + 52, 400, 1]], ['#fff8ea', '#d8b8a8', '#ffffff', '#000'], { w: 0, sh: 34, rim: null })
      for (let i = -2; i <= 2; i++) k.l([[x + i * 18, -262], [x + i * 20, 396]], 4, '#e2c4ac', 0.8)
      k.s([[x - 80, -270, 1], [x + 80, -270, 1], [x + 70, -312, 1], [x - 70, -312, 1]], ['#ffd45a', '#c98a2e', '#fff6c8', '#000'], { w: 0, sh: 13, hi: 6, rim: null })
      k.s([[x - 76, 400, 1], [x + 76, 400, 1], [x + 68, 362, 1], [x - 68, 362, 1]], ['#ffd45a', '#c98a2e', '#fff6c8', '#000'], { w: 0, sh: 13, hi: 6, rim: null })
      k.f([[x - 100, -312, 1], [x + 100, -312, 1], [x + 100, -350, 1], [x - 100, -350, 1]], '#fff8ea')
    }
    // мармуровий острівець із золотим краєм
    k.f([[-470, 420], [0, 452], [470, 420], [380, 540, 1], [-380, 540, 1]], '#b8829a')
    k.G(0, 392, 0, () => {
      k.f(ring(0, 410, 480), '#d99a3a')
      k.f(ring(0, 392, 480), '#ffd668')
      k.f(ring(0, 386, 452), k.rad(0, 300, 560, '#fffbee', '#ffe9cc', '#eebca4'))
      for (const r of [360, 250]) k.l(ring(0, 386, r), 5, '#f0b84a', 0.8)
      for (let i = 0; i < 16; i++) k.l([[cos((i / 16) * TAU) * 250, 386 + sin((i / 16) * TAU) * 250], [cos((i / 16) * TAU) * 360, 386 + sin((i / 16) * TAU) * 360]], 4, '#f0b84a', 0.7)
    }, 1, 0.2)
    for (let i = 0; i < 7; i++) cloud(k, -w * 1.15 + ((i + R() * 0.4) / 6.4) * w * 2.3, 520, 0.95, i + 40, '#fff8ec', '#ffdcc6', '#cf90a8')
  },
}

// передній шар: темні силуети по краях, їх розмиваємо
const front = {
  white(k, w) { for (const s of [-1, 1]) for (let i = 0; i < 9; i++) k.i([[s * (w + 20 - i * 16), 560], [s * (w - 10 - i * 22), 440 - (9 - i) * 14], [s * (w - 60 - i * 30), 380 - (9 - i) * 22]], 34, i % 2 ? '#2f8a3a' : '#57b04a', 0.1) },
  runic(k, w) { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) fern(k, s * (w + 10), 560, 330, -PI / 2 - s * (0.2 + i * 0.22), '#0c3436', '#082628') },
  water(k, w) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.f(tube([[s * (w + 10 - i * 46), 560], [s * (w - 50 - i * 40), 340], [s * (w + 10 - i * 60), 140 + i * 70]], [26, 30, 0], 9), i % 2 ? '#0a4468' : '#0d5a7a') },
  scaly(k, w) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) fern(k, s * (w + 10), 560, 400, -PI / 2 - s * (0.1 + i * 0.22), '#123a28', '#0c2c20')
      for (let i = 0; i < 3; i++) fern(k, s * (w + 20), -540, 300, PI / 2 + s * (0.2 + i * 0.3), '#123a28', '#0c2c20')
    }
  },
  frozen(k, w) {
    for (const s of [-1, 1]) {
      k.f([[s * (w + 60), 600, 1], [s * (w + 60), 380], [s * (w - 130), 440], [s * (w - 420), 560, 1]], '#eaf6ff')
      k.crys(s * (w - 10), 540, 330, 50, -s * 0.3, '#6fb4e8', { w: 0 })
    }
  },
  azure(k, w) { for (const s of [-1, 1]) cloud(k, s * (w - 10), 560, 1.5, 5 + s, '#ffffff', '#dbe8fd', '#8fb0ee') },
  crystal(k, w) { for (const s of [-1, 1]) for (const [d, l, a] of [[0, 430, 0.2], [90, 300, 0.42], [190, 190, 0.6]]) k.crys(s * (w + 10 - d), 570, l, 56, -s * a, '#3a1a78', { w: 0 }) },
  cosmic(k, w) {
    for (const s of [-1, 1]) {
      stone(k, s * (w - 20), 560, 250, ['#1c1044', '#0c0626', '#5a42a0', '#000'], 4 + s)
      stone(k, s * (w - 250), 570, 130, ['#1c1044', '#0c0626', '#5a42a0', '#000'], 8 + s)
    }
  },
  demonic(k, w) { for (const s of [-1, 1]) for (const [d, h, a] of [[0, 470, 0.14], [110, 300, 0.3], [210, 170, 0.4]]) k.G(s * (w - d), 580, -s * a, () => k.f([[s * (w - d) - 60, 580, 1], [s * (w - d) - 20, 580 - h * 0.5], [s * (w - d), 580 - h, 1], [s * (w - d) + 26, 580 - h * 0.5], [s * (w - d) + 60, 580, 1]], '#14050c')) },
  divine(k, w) { for (const s of [-1, 1]) cloud(k, s * (w - 10), 570, 1.5, 5 + s, '#fffaf0', '#ffe0cc', '#dc9cae') },
}

// колір світла місцини (c) і її темний тон (d); glory — яскравість променів слави (на світлих місцинах менша, щоб не вибілювало)
export const MOOD = {
  white: { c: '#ffe9a0', d: '#2a6fc0', glory: 0.6 },
  runic: { c: '#7fffe0', d: '#0c3a44', glory: 1 },
  water: { c: '#a8f0ff', d: '#0a4478', glory: 0.7 },
  scaly: { c: '#d8ff8a', d: '#1c5a34', glory: 0.7 },
  frozen: { c: '#d0f4ff', d: '#163a80', glory: 0.7 },
  azure: { c: '#bfe0ff', d: '#1c44a0', glory: 0.55 },
  crystal: { c: '#ffb0ff', d: '#3a1678', glory: 0.75 },
  cosmic: { c: '#ffd89a', d: '#1c1058', glory: 1 },
  demonic: { c: '#ffb04a', d: '#4a0a14', glory: 0.9 },
  divine: { c: '#fff0a8', d: '#c98a3a', glory: 0.5 },
}

export const newCanvas = (w, h) => {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

// м’яке розмиття без фільтрів: зменшити вдвічі кілька разів і так само повернути
const blur = (cv, n) => {
  const step = (c, q) => {
    const o = newCanvas(c.width * q, c.height * q)
    const x = o.getContext('2d')
    x.imageSmoothingEnabled = true
    x.drawImage(c, 0, 0, o.width, o.height)
    return o
  }
  let c = cv
  for (let i = 0; i < n; i++) c = step(c, 0.5)
  for (let i = 0; i < n; i++) c = step(c, 2)
  return c
}

// Намалювати місцину під розмір W×H. margin — запас по краях на рух камери (частка).
export function paintStage(egg, W, H, margin = 0.06) {
  const s = (H * (1 + margin * 2)) / 1000
  const w = (W * (1 + margin * 2)) / 2 / s
  const layer = (fn, q = 1) => {
    const cv = newCanvas(W * (1 + margin * 2) * q, H * (1 + margin * 2) * q)
    const ctx = cv.getContext('2d')
    ctx.setTransform(s * q, 0, 0, s * q, cv.width / 2, cv.height / 2)
    const k = makePen(ctx)
    k.t = 1.3
    fn[egg](k, w)
    return cv
  }
  return { far: layer(far), mid: layer(mid), front: blur(layer(front, Math.min(1, 260 / H)), 3), margin }
}

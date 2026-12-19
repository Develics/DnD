// Спільні дрібниці для canvas-анімацій (класи й боги).
export const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Детермінований генератор: сцена щоразу однакова, без Math.random
export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const easeOut = (t) => 1 - (1 - t) ** 3
export const easeIn = (t) => t * t * t

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}


export function glowSprite(stops) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 64
  const g = cv.getContext('2d')
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  stops.forEach(([o, c]) => gr.addColorStop(o, c))
  g.fillStyle = gr
  g.fillRect(0, 0, 64, 64)
  return cv
}

export function jag(R, x0, y0, x1, y1, disp, segs) {
  let pts = [[x0, y0], [x1, y1]]
  let d = disp
  for (let k = 0; k < segs; k++) {
    const next = []
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i]
      const [bx, by] = pts[i + 1]
      next.push(pts[i], [(ax + bx) / 2 + (R() - 0.5) * d, (ay + by) / 2 + (R() - 0.5) * d * 0.4])
    }
    next.push(pts[pts.length - 1])
    pts = next
    d *= 0.55
  }
  return pts
}


export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
export const easeOutBack = (t) => {
  const c = 1.70158
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2
}
// пружний відскок: 0 → 1 з кількома підстрибами
export const bounce = (t) => {
  const n = 7.5625
  const d = 2.75
  if (t < 1 / d) return n * t * t
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375
  return n * (t -= 2.625 / d) * t + 0.984375
}

const sprites = {}
// кольорові світні плями (кешуються)
const TINTS = {
  white: [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']],
  gold: [[0, 'rgba(255,250,225,1)'], [0.25, 'rgba(255,215,120,.85)'], [0.6, 'rgba(230,160,50,.25)'], [1, 'rgba(230,160,50,0)']],
  blue: [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(190,225,255,.8)'], [0.6, 'rgba(120,170,255,.25)'], [1, 'rgba(120,170,255,0)']],
  red: [[0, 'rgba(255,230,200,1)'], [0.25, 'rgba(255,110,60,.85)'], [0.6, 'rgba(200,30,20,.28)'], [1, 'rgba(200,30,20,0)']],
  orange: [[0, 'rgba(255,255,230,1)'], [0.2, 'rgba(255,200,90,.9)'], [0.55, 'rgba(255,110,20,.3)'], [1, 'rgba(255,110,20,0)']],
  green: [[0, 'rgba(240,255,225,1)'], [0.25, 'rgba(170,235,140,.8)'], [0.6, 'rgba(70,170,80,.25)'], [1, 'rgba(70,170,80,0)']],
  pink: [[0, 'rgba(255,245,250,1)'], [0.25, 'rgba(255,190,215,.8)'], [0.6, 'rgba(240,110,170,.25)'], [1, 'rgba(240,110,170,0)']],
  violet: [[0, 'rgba(255,235,255,1)'], [0.25, 'rgba(210,130,255,.85)'], [0.6, 'rgba(130,50,220,.3)'], [1, 'rgba(130,50,220,0)']],
  teal: [[0, 'rgba(235,255,250,1)'], [0.25, 'rgba(150,245,225,.8)'], [0.6, 'rgba(50,190,175,.25)'], [1, 'rgba(50,190,175,0)']],
}
export const sprite = (name) => (sprites[name] ||= glowSprite(TINTS[name]))
// світна пляма з кешу: drawGlow(ctx, 'gold', x, y, радіус, alpha)
export function drawGlow(ctx, name, x, y, r, a = 1) {
  ctx.globalAlpha = a
  ctx.drawImage(sprite(name), x - r, y - r, r * 2, r * 2)
  ctx.globalAlpha = 1
}
// чотирипроменева іскра
export function spark4(ctx, x, y, r) {
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.quadraticCurveTo(x, y, x, y + r)
  ctx.quadraticCurveTo(x, y, x - r, y)
  ctx.quadraticCurveTo(x, y, x, y - r)
  ctx.fill()
}

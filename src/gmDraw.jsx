// Олівець «Майстра гри»: лінії поверх карти, спільні для Майстра й гравців.
// Лінія: { id, by: 'gm' | id гравця, c: колір, w: товщина, p: [x0, y0, x1, y1, …] }, координати — у сотих клітинки.
import { memo } from 'react'
import { CELL, COLS, ROWS } from './gmData'

export const PEN_COLORS = ['#ffd23f', '#ff5a4a', '#4aa8ff', '#5fdc7a', '#d58bff', '#ff9a3c', '#ffffff', '#1c1c1c']
export const PEN_SIZES = [4, 8, 16]
export const MAX_STROKES = 400 // на одній карті
export const MAX_PER_PLAYER = 150
const MAX_POINTS = 700
const K = CELL / 100

export const drawKey = (world, loc) => `${world}:${loc}`
export const colorFor = (id) => PEN_COLORS[[...String(id)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % 6]
export const pt = (x, y) => [Math.round(Math.min(COLS, Math.max(0, x)) * 100), Math.round(Math.min(ROWS, Math.max(0, y)) * 100)]

// Прибирає зайві точки (Рамер — Дуглас — Пекер): лінія виглядає так само, а важить у кілька разів менше
export function simplify(p, eps = 2.4) {
  const n = p.length / 2
  if (n < 3) return p
  const keep = new Uint8Array(n)
  keep[0] = keep[n - 1] = 1
  const stack = [[0, n - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    const ax = p[a * 2]
    const ay = p[a * 2 + 1]
    const dx = p[b * 2] - ax
    const dy = p[b * 2 + 1] - ay
    const len = Math.hypot(dx, dy)
    let best = 0
    let at = -1
    for (let i = a + 1; i < b; i++) {
      const qx = p[i * 2] - ax
      const qy = p[i * 2 + 1] - ay
      const d = len ? Math.abs(qx * dy - qy * dx) / len : Math.hypot(qx, qy)
      if (d > best) {
        best = d
        at = i
      }
    }
    if (best > eps) {
      keep[at] = 1
      stack.push([a, at], [at, b])
    }
  }
  const out = []
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 2], p[i * 2 + 1])
  return out
}

// Перевіряє лінію зі сховища, файлу чи мережі; погану — відкидає
export function cleanStroke(s, by) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.p) || s.p.length < 2) return null
  const p = []
  for (let i = 0; i + 1 < s.p.length && p.length < MAX_POINTS * 2; i += 2) {
    const x = Number(s.p[i])
    const y = Number(s.p[i + 1])
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null
    p.push(...pt(x / 100, y / 100))
  }
  return {
    id: typeof s.id === 'string' && /^[a-z0-9]{4,40}$/.test(s.id) ? s.id : Math.random().toString(36).slice(2, 12),
    by: by || (typeof s.by === 'string' && /^[a-z0-9]{2,40}$/.test(s.by) ? s.by : 'gm'),
    c: typeof s.c === 'string' && /^#[0-9a-f]{6}$/i.test(s.c) ? s.c : PEN_COLORS[0],
    w: Math.min(30, Math.max(1, Number(s.w) || PEN_SIZES[1])),
    p,
  }
}
export function cleanDraws(d) {
  const out = {}
  if (!d || typeof d !== 'object') return out
  for (const [k, list] of Object.entries(d)) {
    if (!/^(sun|sphere):[\w-]{1,40}$/.test(k) || !Array.isArray(list)) continue
    const l = list.map((s) => cleanStroke(s)).filter(Boolean).slice(-MAX_STROKES)
    if (l.length) out[k] = l
  }
  return out
}

// Плавна крива через середини відрізків
export function strokePath(p) {
  const X = (i) => +(p[i * 2] * K).toFixed(1)
  const Y = (i) => +(p[i * 2 + 1] * K).toFixed(1)
  const n = p.length / 2
  if (n === 1) return `M${X(0)} ${Y(0)}l.01 0`
  let d = `M${X(0)} ${Y(0)}`
  for (let i = 1; i < n - 1; i++) d += `Q${X(i)} ${Y(i)} ${(X(i) + X(i + 1)) / 2} ${(Y(i) + Y(i + 1)) / 2}`
  return `${d}L${X(n - 1)} ${Y(n - 1)}`
}

// Які лінії зачепила гумка на відрізку (ax, ay) → (bx, by); усе в клітинках, tol — радіус гумки
export function hitStrokes(list, ax, ay, bx, by, tol) {
  const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / Math.max(0.05, tol)))
  const hit = []
  for (const s of list) {
    const r = (tol + s.w / 2 / CELL) * 100
    const n = s.p.length / 2
    let ok = false
    for (let k = 0; k <= steps && !ok; k++) {
      const x = (ax + ((bx - ax) * k) / steps) * 100
      const y = (ay + ((by - ay) * k) / steps) * 100
      for (let i = 0; i < Math.max(1, n - 1) && !ok; i++) {
        const j = Math.min(n - 1, i + 1)
        const x1 = s.p[i * 2]
        const y1 = s.p[i * 2 + 1]
        const dx = s.p[j * 2] - x1
        const dy = s.p[j * 2 + 1] - y1
        const L = dx * dx + dy * dy
        const t = L ? Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / L)) : 0
        ok = Math.hypot(x - x1 - dx * t, y - y1 - dy * t) <= r
      }
    }
    if (ok) hit.push(s.id)
  }
  return hit
}

const Stroke = memo(function Stroke({ s }) {
  const d = strokePath(s.p)
  return (
    <g>
      <path d={d} strokeWidth={s.w + 3} className="sh" />
      <path d={d} stroke={s.c} strokeWidth={s.w} />
    </g>
  )
})
export const Strokes = memo(function Strokes({ list, gone }) {
  return list.map((s) => (gone?.has(s.id) ? null : <Stroke key={s.id} s={s} />))
})

// Кольори й товщина в панелі параметрів
export function PenOptions({ t, pen, setPen }) {
  return (
    <>
      <span className="gm-dots" role="group" aria-label={t.pen.color}>
        {PEN_COLORS.map((c) => (
          <button key={c} className={`gm-dot${pen.c === c ? ' on' : ''}`} style={{ '--c': c }} onClick={() => setPen((p) => ({ ...p, c }))} aria-label={`${t.pen.color} ${c}`} aria-pressed={pen.c === c} />
        ))}
      </span>
      <span className="gm-shapes gm-sizes" role="group" aria-label={t.pen.size}>
        {PEN_SIZES.map((w, i) => (
          <button key={w} className={pen.w === w ? 'on' : ''} onClick={() => setPen((p) => ({ ...p, w }))} aria-pressed={pen.w === w} title={t.pen.sizes[i]} aria-label={t.pen.sizes[i]}>
            <i style={{ width: 4 + i * 4, height: 4 + i * 4 }} />
          </button>
        ))}
      </span>
    </>
  )
}

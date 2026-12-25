// Полотно «Майстра гри»: карта світу (Сонце або Велике сплетіння сфер) на все поле, токени, мітки, лінійка.
import { memo, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Zone, SunEmblem, WeaveEmblem } from './gmArt'
import { Face } from './gmShared'
import { BOARD_W, BOARD_H, CELL, COLS, ROWS, FT, clamp } from './gmData'
import { zoomAt } from './gmPanels'
import { Strokes, hitStrokes, pt, simplify, strokePath } from './gmDraw'

// Верхній лівий кут токена лягає на лінії сітки (центр — для непарних розмірів посередині клітинки)
const snapC = (v, size, on) => (on ? Math.round(v - size / 2) + size / 2 : v)
const half = (v) => Math.round(v * 2) / 2
const NONE = []
const YES = () => true

// Лінійка й фігури атаки в клітинках: лінія (відстань), конус, квадрат, коло. Довжина округлюється до клітинки (1 кл. = 5 фт).
// Конус: його ширина на дальньому краї дорівнює довжині (правило D&D 5e). Квадрат тягнеться від кута, коло — від центру.
export function rulerInfo(r) {
  const shape = r.shape || 'line'
  const dx = r.x2 - r.x1
  const dy = r.y2 - r.y1
  const out = (n, o) => ({ shape, n, ft: n * FT, ax: r.x1, ay: r.y1, ...o })
  if (shape === 'line') return out(Math.round(Math.max(Math.abs(dx), Math.abs(dy))), { ex: r.x2, ey: r.y2 })
  if (shape === 'square') {
    const n = Math.round(Math.max(Math.abs(dx), Math.abs(dy)))
    const sx = dx < 0 ? -1 : 1
    const sy = dy < 0 ? -1 : 1
    return out(n, { ex: r.x1 + sx * n, ey: r.y1 + sy * n, rect: { x: Math.min(r.x1, r.x1 + sx * n), y: Math.min(r.y1, r.y1 + sy * n), w: n, h: n } })
  }
  const dist = Math.hypot(dx, dy)
  const n = Math.round(dist)
  const ux = dist ? dx / dist : 1
  const uy = dist ? dy / dist : 0
  const tx = r.x1 + ux * n
  const ty = r.y1 + uy * n
  if (shape === 'circle') return out(n, { ex: tx, ey: ty })
  return out(n, { ex: tx, ey: ty, pts: [[r.x1, r.y1], [tx - (uy * n) / 2, ty + (ux * n) / 2], [tx + (uy * n) / 2, ty - (ux * n) / 2]] })
}
export const rulerText = (r, t) => {
  const g = rulerInfo(r)
  const base = `${g.n} ${t.opt.cells} · ${g.ft} ${t.opt.ft}`
  if (g.shape === 'line') return base
  return `${t.opt.shapes[g.shape]} · ${g.shape === 'circle' ? `${t.opt.radius} ` : ''}${base}`
}

const Token = memo(function Token({ L, info, selected, ox, oy, size, single, onResizeDown, z }) {
  const px = clamp(L.x + ox, 0, COLS) * CELL
  const py = clamp(L.y + oy, 0, ROWS) * CELL
  if (L.kind === 'mark') {
    return (
      <div className={`gm-mk${selected ? ' sel' : ''}${L.locked ? ' locked' : ''}`} data-uid={L.uid} style={{ left: px, top: py, zIndex: z, opacity: L.opacity ?? 1, '--ring': L.color || '#e5483a' }}>
        <span className="gm-mk-pin">
          <i>{L.icon || '📍'}</i>
        </span>
        {L.name ? <span className="gm-mk-lbl">{L.name}</span> : null}
        {selected && <span className="gm-ants" />}
      </div>
    )
  }
  const s = size ?? L.size ?? 1
  return (
    <div
      className={`gm-tk ${L.kind}${selected ? ' sel' : ''}${L.locked ? ' locked' : ''}`}
      data-uid={L.uid}
      style={{ left: px, top: py, zIndex: z, width: s * CELL, height: s * CELL, opacity: L.opacity ?? 1, '--ring': L.color || info.ring, '--tc': info.tc, '--s': s }}
    >
      <span className="gm-tface">
        <Face info={info} />
      </span>
      {L.kind === 'mon' && <span className="gm-tnum">{L.n}</span>}
      <span className="gm-tlabel">{L.name || info.name}</span>
      {selected && <span className="gm-ants" />}
      {selected && single && !L.locked && <span className="gm-handle" onPointerDown={(e) => onResizeDown(e, L)} />}
    </div>
  )
})

// Лінійки зверху й зліва (в клітинках), рухаються разом із полотном
export const Rulers = memo(function Rulers({ view, vp }) {
  const step = [1, 2, 5, 10].find((s) => s * CELL * view.z >= 34) || 10
  const ticks = (n, off, len) => {
    const out = []
    for (let i = 0; i <= n; i++) {
      const p = off + i * CELL * view.z
      if (p < -30 || p > len + 30) continue
      const major = i % step === 0
      if (!major && CELL * view.z < 9) continue
      out.push(
        <i key={i} className={major ? 'M' : ''} style={{ '--p': `${p}px` }}>
          {major ? <b>{i}</b> : null}
        </i>
      )
    }
    return out
  }
  return (
    <>
      <div className="gm-ruler h" aria-hidden="true">{ticks(COLS, view.x, vp.w)}</div>
      <div className="gm-ruler v" aria-hidden="true">{ticks(ROWS, view.y, vp.h)}</div>
    </>
  )
})

export default function Board({
  scene, world, view, setView, vp, onSize, vpRef, tool, panHeld, sel, setSel, ui, infoOf, t, ready,
  onMoveLayers, onResize, onAddMark, onErase, onDropItem, ruler, setRuler, rulerShape, curRef, canMove,
  strokes = NONE, pen, onStroke, onRub, canRub = YES,
}) {
  const boardRef = useRef(null)
  const g = useRef(null)
  const liveRef = useRef(null)
  const [live, setLiveState] = useState(null)
  const setLive = (v) => {
    liveRef.current = v
    setLiveState(v)
  }
  const { layers } = scene
  // олівець: поточна лінія малюється напряму в SVG, без перемальовування всього вікна
  const penRef = useRef(null)
  const [gone, setGone] = useState(null) // лінії, які гумка вже зачепила

  // розмір вікна перегляду
  useEffect(() => {
    const el = vpRef.current
    if (!el) return
    const ro = new ResizeObserver(() => onSize(el.clientWidth, el.clientHeight))
    ro.observe(el)
    onSize(el.clientWidth, el.clientHeight)
    return () => ro.disconnect()
  }, [vpRef, onSize])

  // колесо миші — масштаб навколо курсора (слухач не пасивний, щоб не масштабувалась сторінка)
  useEffect(() => {
    const el = vpRef.current
    if (!el) return
    const onWheel = (e) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))
      setView((v) => zoomAt(v, { w: r.width, h: r.height }, k, e.clientX - r.left, e.clientY - r.top), true)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [vpRef, setView])

  const toBoard = (cx, cy) => {
    const r = boardRef.current.getBoundingClientRect()
    return [((cx - r.left) / r.width) * COLS, ((cy - r.top) / r.height) * ROWS]
  }
  const capture = (e) => vpRef.current.setPointerCapture?.(e.pointerId)

  const drawLive = () => penRef.current?.setAttribute('d', g.current?.type === 'pen' ? strokePath(g.current.p) : '')
  const rub = (bx, by) => {
    const G = g.current
    const ids = hitStrokes(strokes.filter((s) => !G.ids.has(s.id) && canRub(s)), G.x, G.y, bx, by, 9 / view.z / CELL)
    G.x = bx
    G.y = by
    if (ids.length) {
      ids.forEach((id) => G.ids.add(id))
      setGone(new Set(G.ids))
    }
  }

  const down = (e) => {
    if (e.button === 1 || (e.button === 0 && (tool === 'hand' || panHeld))) {
      capture(e)
      g.current = { type: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }
      e.preventDefault()
      return
    }
    if (g.current?.type === 'pen' || g.current?.type === 'rub') return // другий палець не заважає малювати
    const uid = e.target.closest?.('[data-uid]')?.dataset.uid
    const [bx, by] = toBoard(e.clientX, e.clientY)
    // гумка: інструмент «Гумка», права кнопка з олівцем або «Ластик» повз токени
    if ((e.button === 0 && (tool === 'rub' || (tool === 'erase' && !uid))) || (e.button === 2 && tool === 'pen')) {
      capture(e)
      g.current = { type: 'rub', x: bx, y: by, ids: new Set() }
      rub(bx, by)
      return
    }
    if (e.button !== 0) return
    capture(e)
    if (tool === 'pen') {
      if (bx < 0 || by < 0 || bx > COLS || by > ROWS) return
      g.current = { type: 'pen', p: pt(bx, by) }
      drawLive()
      return
    }
    if (tool === 'zoom') {
      const r = vpRef.current.getBoundingClientRect()
      setView((v) => zoomAt(v, vp, e.altKey ? 1 / 1.6 : 1.6, e.clientX - r.left, e.clientY - r.top), true)
      return
    }
    if (tool === 'mark') {
      if (uid) setSel([uid])
      else onAddMark(bx, by)
      return
    }
    if (tool === 'erase') {
      if (uid) onErase(uid)
      return
    }
    if (tool === 'ruler') {
      g.current = { type: 'ruler' }
      // фігури стають центром чи кутом на сітці (з прив’язкою — на півклітинки), лінія міряє від точки кліку
      const o = rulerShape !== 'line' && ui.snap && !e.altKey ? [half(bx), half(by)] : [bx, by]
      setRuler({ shape: rulerShape, x1: o[0], y1: o[1], x2: bx, y2: by })
      return
    }
    // Гравець (онлайн): рухає лише свого персонажа, а будь-яке інше місце «хапає» карту
    if (canMove) {
      const L = uid && canMove.has(uid) ? layers.find((x) => x.uid === uid) : null
      if (L && !L.locked) {
        setSel([uid])
        g.current = { type: 'drag', sx: bx, sy: by, uids: [uid], base: { [uid]: [L.x, L.y] }, primary: L, moved: false }
      } else g.current = { type: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }
      return
    }
    // інструмент «Переміщення»
    if (uid) {
      const L = layers.find((x) => x.uid === uid)
      if (!L) return
      let next = sel
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        next = sel.includes(uid) ? sel.filter((x) => x !== uid) : [...sel, uid]
        setSel(next)
        if (!next.includes(uid)) return
      } else if (!sel.includes(uid)) {
        next = [uid]
        setSel(next)
      }
      if (L.locked) return
      const movable = layers.filter((x) => next.includes(x.uid) && !x.locked)
      g.current = { type: 'drag', sx: bx, sy: by, uids: movable.map((x) => x.uid), base: Object.fromEntries(movable.map((x) => [x.uid, [x.x, x.y]])), primary: L, moved: false }
    } else {
      if (!e.shiftKey) setSel([])
      g.current = { type: 'marquee', add: e.shiftKey, base: sel }
      setLive({ type: 'marquee', x1: bx, y1: by, x2: bx, y2: by })
    }
  }

  const move = (e) => {
    const [bx, by] = toBoard(e.clientX, e.clientY)
    if (curRef.current) curRef.current.textContent = bx >= 0 && bx <= COLS && by >= 0 && by <= ROWS ? `${Math.floor(bx) + 1} : ${Math.floor(by) + 1}` : '—'
    const G = g.current
    if (!G) return
    if (G.type === 'pen') {
      const evs = e.nativeEvent.getCoalescedEvents?.() || []
      for (const q of evs.length ? evs : [e]) {
        const [x, y] = pt(...toBoard(q.clientX, q.clientY))
        const n = G.p.length
        if (Math.hypot(x - G.p[n - 2], y - G.p[n - 1]) >= 4) G.p.push(x, y)
      }
      drawLive()
    } else if (G.type === 'rub') {
      rub(bx, by)
    } else if (G.type === 'pan') {
      setView((v) => ({ ...v, x: G.vx + e.clientX - G.sx, y: G.vy + e.clientY - G.sy }), true)
    } else if (G.type === 'drag') {
      let dx = bx - G.sx
      let dy = by - G.sy
      if (!G.moved && Math.hypot(dx, dy) < 0.12) return
      G.moved = true
      if (ui.snap && !e.altKey) {
        const p0 = G.base[G.primary.uid] || [G.primary.x, G.primary.y]
        const s = G.primary.kind === 'mark' ? 1 : G.primary.size || 1
        dx = snapC(p0[0] + dx, s, true) - p0[0]
        dy = snapC(p0[1] + dy, s, true) - p0[1]
      }
      setLive({ type: 'drag', uids: new Set(G.uids), dx, dy })
    } else if (G.type === 'resize') {
      setLive({ type: 'resize', uid: G.uid, size: clamp(half(2 * Math.max(Math.abs(bx - G.cx), Math.abs(by - G.cy))), 0.5, 10) })
    } else if (G.type === 'marquee') {
      setLive({ type: 'marquee', x1: liveRef.current?.x1 ?? bx, y1: liveRef.current?.y1 ?? by, x2: bx, y2: by })
    } else if (G.type === 'ruler') {
      setRuler((r) => (r ? { ...r, x2: bx, y2: by } : r))
    }
  }

  const up = (e) => {
    const G = g.current
    g.current = null
    vpRef.current.releasePointerCapture?.(e.pointerId)
    const L = liveRef.current
    if (!G) return
    if (G.type === 'pen') {
      onStroke(simplify(G.p))
      drawLive()
    } else if (G.type === 'rub') {
      if (G.ids.size) onRub([...G.ids])
      setGone(null)
    }
    if (G.type === 'drag' && G.moved && L?.type === 'drag') {
      onMoveLayers(G.uids.map((uid) => ({ uid, x: clamp(G.base[uid][0] + L.dx, 0, COLS), y: clamp(G.base[uid][1] + L.dy, 0, ROWS) })))
    } else if (G.type === 'resize' && L?.type === 'resize') {
      onResize(L.uid, L.size)
    } else if (G.type === 'marquee' && L?.type === 'marquee') {
      const x1 = Math.min(L.x1, L.x2)
      const x2 = Math.max(L.x1, L.x2)
      const y1 = Math.min(L.y1, L.y2)
      const y2 = Math.max(L.y1, L.y2)
      if (x2 - x1 > 0.15 || y2 - y1 > 0.15) {
        const hit = layers.filter((x) => !x.hidden && x.x >= x1 && x.x <= x2 && x.y >= y1 && x.y <= y2).map((x) => x.uid)
        setSel(G.add ? [...new Set([...G.base, ...hit])] : hit)
      }
    }
    setLive(null)
  }

  const resizeDown = (e, L) => {
    e.stopPropagation()
    capture(e)
    g.current = { type: 'resize', uid: L.uid, cx: L.x, cy: L.y }
    setLive({ type: 'resize', uid: L.uid, size: L.size || 1 })
  }

  const drop = (e) => {
    e.preventDefault()
    let d
    try {
      d = JSON.parse(e.dataTransfer.getData('text/plain'))
    } catch {
      return
    }
    if (!d?.kind || !d?.ref) return
    const [bx, by] = toBoard(e.clientX, e.clientY)
    onDropItem(d.kind, d.ref, bx, by)
  }

  const selSet = new Set(sel)
  const dragSet = live?.type === 'drag' ? live.uids : null
  const emb = 168
  const rg = ruler ? rulerInfo(ruler) : null

  return (
    <div
      ref={vpRef}
      className={`gm-vp tool-${canMove && tool === 'move' ? 'hand' : tool}${panHeld ? ' pan' : ''}${live?.type === 'drag' && live.dx !== undefined ? ' dragging' : ''}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={() => curRef.current && (curRef.current.textContent = '—')}
      onDragOver={(e) => e.preventDefault()}
      onDrop={drop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="gm-checker" />
      <div
        ref={boardRef}
        className={`gm-board${ui.labels ? ' labels' : ''}${ui.grid ? ' grid' : ''}${ready ? ' ready' : ''}`}
        style={{ width: BOARD_W, height: BOARD_H, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}
      >
        <Zone key={`${world}:${scene.loc}`} world={world} loc={scene.loc} fx={ui.fx} />

        {ui.emblems && (
          <div key={world} className="gm-emb" style={{ left: BOARD_W / 2, top: 10, width: emb }}>
            <motion.div initial={{ scale: 0.2, opacity: 0, y: -30 }} animate={ready ? { scale: 1, opacity: 1, y: 0 } : {}} transition={{ type: 'spring', stiffness: 90, damping: 13, delay: 0.15 }}>
              {world === 'sun' ? <SunEmblem size={emb} /> : <WeaveEmblem size={emb} />}
            </motion.div>
            <span className={`gm-emb-l ${world === 'sun' ? 'sun' : 'sph'}`}>{world === 'sun' ? `☀ ${t.sun}` : t.sphere}</span>
          </div>
        )}

        <div className="gm-grid" />

        <svg className="gm-draw" width={BOARD_W} height={BOARD_H} aria-hidden="true">
          <Strokes list={strokes} gone={gone} />
          {tool === 'pen' && <path ref={penRef} stroke={pen.c} strokeWidth={pen.w} />}
        </svg>

        <div className="gm-tokens">
          {layers.map((L, i) => {
            if (L.hidden) return null
            const info = infoOf(L)
            if (!info) return null
            const inDrag = dragSet?.has(L.uid)
            return (
              <Token
                key={L.uid}
                L={L}
                info={info}
                selected={selSet.has(L.uid)}
                ox={inDrag ? live.dx : 0}
                oy={inDrag ? live.dy : 0}
                size={live?.type === 'resize' && live.uid === L.uid ? live.size : undefined}
                single={sel.length === 1 && !canMove}
                onResizeDown={resizeDown}
                z={canMove?.has(L.uid) ? layers.length : i} // свою фішку гравець завжди може взяти, навіть коли на ній стоїть чужа
              />
            )
          })}
        </div>

        {rg && (
          <>
            <svg className="gm-ruler-svg" width={BOARD_W} height={BOARD_H} aria-hidden="true">
              {rg.shape === 'line' ? (
                <>
                  <line x1={ruler.x1 * CELL} y1={ruler.y1 * CELL} x2={ruler.x2 * CELL} y2={ruler.y2 * CELL} className="gm-rline" />
                  <circle cx={ruler.x1 * CELL} cy={ruler.y1 * CELL} r={5 / view.z + 2} className="gm-rdot" />
                  <circle cx={ruler.x2 * CELL} cy={ruler.y2 * CELL} r={5 / view.z + 2} className="gm-rdot" />
                </>
              ) : (
                rg.n > 0 && (
                  <g className={`gm-rshape ${rg.shape}`}>
                    {rg.shape === 'circle' && <circle cx={rg.ax * CELL} cy={rg.ay * CELL} r={rg.n * CELL} />}
                    {rg.shape === 'square' && <rect x={rg.rect.x * CELL} y={rg.rect.y * CELL} width={rg.rect.w * CELL} height={rg.rect.h * CELL} />}
                    {rg.shape === 'cone' && <polygon points={rg.pts.map(([x, y]) => `${x * CELL},${y * CELL}`).join(' ')} />}
                    {rg.shape === 'circle' && <line x1={rg.ax * CELL} y1={rg.ay * CELL} x2={rg.ex * CELL} y2={rg.ey * CELL} className="gm-rrad" />}
                    <circle cx={rg.ax * CELL} cy={rg.ay * CELL} r={4 / view.z + 2} className="gm-rdot" />
                  </g>
                )
              )}
            </svg>
            <div
              className={`gm-rlabel ${rg.shape}`}
              style={{
                left: (rg.shape === 'line' ? (ruler.x1 + ruler.x2) / 2 : rg.ex) * CELL,
                top: (rg.shape === 'line' ? (ruler.y1 + ruler.y2) / 2 : rg.ey) * CELL,
                transform: `translate(-50%, -135%) scale(${1 / view.z})`,
              }}
            >
              {rulerText(ruler, t)}
            </div>
          </>
        )}

        {live?.type === 'marquee' && (
          <div
            className="gm-marquee gm-ants"
            style={{ left: Math.min(live.x1, live.x2) * CELL, top: Math.min(live.y1, live.y2) * CELL, width: Math.abs(live.x2 - live.x1) * CELL, height: Math.abs(live.y2 - live.y1) * CELL }}
          />
        )}
      </div>
    </div>
  )
}

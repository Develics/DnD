// Вікно гравця «Майстра гри»: бачить ту саму карту, що й Майстер, і рухає лише свого персонажа.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { characters, nsUi } from './nineSunsData'
import { ALIAS, monUi, suUrl, TYPE_COLOR } from './monstersData'
import { useDialog } from './useDialog'
import { gmUi, BOARD_W, BOARD_H, COLS, ROWS, clamp } from './gmData'
import { BASE, FILE_MONSTERS, charImgs, Face } from './gmShared'
import { SunEmblem, WeaveEmblem } from './gmArt'
import Board, { rulerText } from './gmBoard'
import { zoomAt } from './gmPanels'
import { cleanName, joinRoom } from './gmNet'
import './gamemaster.css'

const ID_KEY = 'dnd-gm-player'
const SHAPES = ['line', 'cone', 'square', 'circle']
const GLYPH = { line: '╱', cone: '◁', square: '□', circle: '○' }
const EMPTY = new Set()
const NO = () => {}

const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => (b % 36).toString(36)).join('')
const readMe = () => {
  try {
    const d = JSON.parse(localStorage.getItem(ID_KEY))
    if (d && typeof d.pid === 'string' && /^[a-z0-9]{8,40}$/.test(d.pid)) return { pid: d.pid, name: cleanName(d.name) }
  } catch {
    // нового гравця заведемо нижче
  }
  return { pid: rid(), name: '' }
}
const saveMe = (m) => {
  try {
    localStorage.setItem(ID_KEY, JSON.stringify(m))
  } catch {
    // не страшно
  }
}

export default function GmPlayer({ l, code, broker = 0, onClose }) {
  const t = useMemo(() => ({ ...nsUi[l], ...monUi[l], ...gmUi[l] }), [l])
  const p = t.player
  const rootRef = useRef(null)
  useDialog(rootRef, true)

  const [me, setMe] = useState(readMe)
  const [named, setNamed] = useState(() => !!readMe().name)
  const [draft, setDraft] = useState(me.name || '')
  const [conn, setConn] = useState({ st: 'connecting', why: '' })
  const [snap, setSnap] = useState(null)
  const [lib, setLib] = useState({ people: [], cpics: {}, uploaded: [], pics: {}, net: false })
  const [pend, setPend] = useState({})
  const [gone, setGone] = useState(null) // 'kicked' | 'full'
  const [tool, setTool] = useState('move')
  const [shape, setShape] = useState('line')
  const [ruler, setRuler] = useState(null)
  const [snapOn, setSnapOn] = useState(true)
  const [view, setViewRaw] = useState({ z: 0.6, x: 20, y: 20 })
  const [vp, setVp] = useState({ w: 800, h: 500 })
  const vpRef = useRef(null)
  const vpSize = useRef({ w: 800, h: 500 })
  const curRef = useRef(null)
  const auto = useRef(true)
  const link = useRef(null)
  const meRef = useRef(me)
  useEffect(() => {
    meRef.current = me
  }, [me])

  // ───── зв’язок із Майстром ─────
  useEffect(() => {
    if (!named) return
    const room = joinRoom(code, meRef.current.pid, broker, {
      onState: (st, why) => {
        setConn({ st, why: why || '' })
        if (st === 'online') room.send({ t: 'hello', pid: meRef.current.pid, name: meRef.current.name })
      },
      onData: (d) => {
        if (!d || typeof d !== 'object') return
        if (d.t === 'state' && Array.isArray(d.layers)) {
          if (d.lib) setLib(d.lib)
          setSnap(d)
          // власні, ще не підтверджені ходи тримаємо, поки Майстер не підтвердить їх (або 2,5 с)
          setPend((o) => {
            const n = {}
            const now = Date.now()
            for (const [uid, v] of Object.entries(o)) {
              const L = d.layers.find((x) => x.uid === uid)
              if (L && now - v.at < 2500 && (Math.abs(L.x - v.x) > 0.01 || Math.abs(L.y - v.y) > 0.01)) n[uid] = v
            }
            return n
          })
        } else if (d.t === 'kick' || d.t === 'full') {
          setGone(d.t === 'kick' ? 'kicked' : 'full')
          room.close()
        }
      },
    })
    link.current = room
    return () => {
      room.close()
      link.current = null
    }
  }, [code, broker, named])

  const join = (e) => {
    e.preventDefault()
    const m = { pid: me.pid, name: cleanName(draft, p.defName) }
    saveMe(m)
    setMe(m)
    setNamed(true)
  }

  // ───── персонажі й картинки (так само, як у вікні Майстра) ─────
  const chars = useMemo(
    () => [
      ...characters.map((c) => ({ ...c, src: lib.cpics?.[c.id] || charImgs[c.image] || null })),
      ...(lib.people || []).map((q) => ({ id: q.id, symbol: '🧙', src: q.src, uk: { name: q.name }, ru: { name: q.name } })),
    ],
    [lib.cpics, lib.people]
  )
  const byChar = useMemo(() => new Map(chars.map((c) => [c.id, c])), [chars])
  const byId = useMemo(
    () => new Map([...(lib.uploaded || []).map((u) => ({ id: u.id, src: u.src, name: { uk: u.name, ru: u.name }, custom: true })), ...FILE_MONSTERS, ...BASE.map((m) => (lib.pics?.[m.id] ? { ...m, src: lib.pics[m.id] } : m))].map((m) => [m.id, m])),
    [lib.uploaded, lib.pics]
  )
  const infoOf = useCallback(
    (L) => {
      if (L.kind === 'char') {
        const c = byChar.get(L.ref)
        return c ? { name: c[l].name, src: c.src, emoji: c.symbol, ring: '#d9a441', tc: '#d9a441' } : null
      }
      if (L.kind === 'mark') return { name: L.name || t.layerKinds.mark, emoji: L.icon || '📍', ring: L.color || '#e5483a', tc: L.color || '#e5483a' }
      const m = byId.get(ALIAS[L.ref] || L.ref)
      return m ? { name: m.name[l], src: m.src, emoji: m.emoji || '👾', img: lib.net ? m.img : null, url: m.custom ? null : suUrl(m), ring: '#c4473a', tc: m.custom ? '#d9a441' : TYPE_COLOR[m.type] } : null
    },
    [byChar, byId, l, lib.net, t]
  )

  const world = snap?.world || 'sun'
  const layers = useMemo(() => (snap ? snap.layers.map((L) => (pend[L.uid] ? { ...L, x: pend[L.uid].x, y: pend[L.uid].y } : L)) : []), [snap, pend])
  const scene = useMemo(() => ({ loc: snap?.loc || 'glade', layers }), [snap?.loc, layers])
  const roster = snap?.roster || []
  const myRef = roster.find((r) => r.pid === me.pid)?.ref || null
  const mine = myRef ? layers.find((x) => x.kind === 'char' && x.ref === myRef) : null
  const canMove = useMemo(() => (mine && !mine.locked ? new Set([mine.uid]) : EMPTY), [mine])
  const sel = useMemo(() => (mine ? [mine.uid] : []), [mine])
  const ui = useMemo(() => ({ snap: snapOn, labels: snap?.cfg?.labels ?? true, grid: snap?.cfg?.grid ?? true, fx: snap?.cfg?.fx ?? true, emblems: snap?.cfg?.emblems ?? true, rulers: false }), [snapOn, snap?.cfg])

  const claim = (ref) => link.current?.send({ t: 'claim', ref })
  const onMove = useCallback(
    (ups) => {
      const u = ups[0]
      if (!u || !myRef) return
      setPend((o) => ({ ...o, [u.uid]: { x: u.x, y: u.y, at: Date.now() } }))
      link.current?.send({ t: 'move', world, ref: myRef, x: u.x, y: u.y })
    },
    [myRef, world]
  )

  // ───── полотно ─────
  const setView = useCallback((v, user) => {
    if (user) auto.current = false
    setViewRaw((o) => (typeof v === 'function' ? v(o) : v))
  }, [])
  const fitView = useCallback((size) => {
    const s = size || vpSize.current
    const z = clamp(Math.min((s.w - 24) / BOARD_W, (s.h - 24) / BOARD_H), 0.15, 2)
    setViewRaw({ z, x: (s.w - BOARD_W * z) / 2, y: (s.h - BOARD_H * z) / 2 })
    auto.current = true
  }, [])
  const onSize = useCallback(
    (w, h) => {
      vpSize.current = { w, h }
      setVp((o) => (o.w === w && o.h === h ? o : { w, h }))
      if (auto.current) fitView({ w, h })
    },
    [fitView]
  )
  const zoomBy = (k) => setView((v) => zoomAt(v, vpSize.current, k), true)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName || '')) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const status = gone ? (gone === 'full' ? p.full : p.kicked) : conn.st === 'online' ? (snap ? p.online : p.wait) : conn.why === 'nohost' ? p.nohost : conn.why === 'network' ? p.noServer : conn.st === 'connecting' ? p.connecting : p.offline
  const live = !gone && conn.st === 'online'
  const takenBy = (ref) => roster.find((r) => r.ref === ref && r.pid !== me.pid)
  const placed = new Set(layers.filter((x) => x.kind === 'char').map((x) => x.ref))
  const list = [...chars].sort((a, b) => Number(placed.has(b.id)) - Number(placed.has(a.id)))
  const hint = !myRef ? p.hintPick : mine?.locked ? p.hintLocked : p.hintMove

  return (
    <motion.div
      ref={rootRef}
      tabIndex={-1}
      className="gm-root ready gm-player"
      role="dialog"
      aria-modal="true"
      aria-label={p.title}
      initial={{ opacity: 0, scale: 1.03 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <header className="gm-title">
        <span className="gm-logo" aria-hidden="true"><i />Мг</span>
        <span className="gm-docname">{p.title} — {p.room} {code}</span>
        <span className={`gm-pstat${live ? ' on' : ''}`} role="status"><i />{status}</span>
        <button className="gm-x" onClick={onClose} aria-label={p.leave} title={`${p.leave} (Esc)`}>✕</button>
      </header>

      <div className="gm-options">
        <span className="gm-shapes" role="group" aria-label={t.tools.ruler}>
          <button className={tool === 'move' ? 'on' : ''} onClick={() => { setTool('move'); setRuler(null) }} aria-pressed={tool === 'move'} title={p.move} aria-label={p.move}>✋</button>
          {SHAPES.map((s) => (
            <button key={s} className={tool === 'ruler' && shape === s ? 'on' : ''} onClick={() => { setTool('ruler'); setShape(s); setRuler(null) }} aria-pressed={tool === 'ruler' && shape === s} title={`${t.tools.ruler}: ${t.opt.shapes[s]}`} aria-label={`${t.tools.ruler}: ${t.opt.shapes[s]}`}>{GLYPH[s]}</button>
          ))}
        </span>
        {tool === 'ruler' ? (
          <span className="gm-opt-lbl">{shape === 'line' && `${t.opt.dist}: `}<b>{ruler ? rulerText(ruler, t) : '—'}</b></span>
        ) : (
          <>
            <label className="gm-check"><input type="checkbox" checked={snapOn} onChange={(e) => setSnapOn(e.target.checked)} /> {p.snap}</label>
            <span className="gm-opt-hint">{hint}</span>
          </>
        )}
        <span className="gm-opt-right">
          <button className="gm-obtn" onClick={() => zoomBy(0.8)} aria-label={p.zout} title={p.zout}>−</button>
          <button className="gm-obtn" onClick={() => zoomBy(1.25)} aria-label={p.zin} title={p.zin}>＋</button>
          <button className="gm-obtn" onClick={() => fitView()} title={p.fit}>⤢</button>
        </span>
      </div>

      <div className="gm-body gm-pbody">
        <main className="gm-center">
          <div className="gm-canvas">
            <Board
              scene={scene}
              world={world}
              view={view}
              setView={setView}
              vp={vp}
              onSize={onSize}
              vpRef={vpRef}
              tool={tool}
              panHeld={false}
              sel={sel}
              setSel={NO}
              ui={ui}
              infoOf={infoOf}
              t={t}
              ready
              onMoveLayers={onMove}
              onResize={NO}
              onAddMark={NO}
              onErase={NO}
              onDropItem={NO}
              ruler={ruler}
              setRuler={setRuler}
              rulerShape={shape}
              curRef={curRef}
              canMove={canMove}
            />
            {!snap && !gone && (
              <div className="gm-pwait" role="status">
                <div className="gm-splash-art sm" aria-hidden="true">
                  <SunEmblem size={56} />
                  <WeaveEmblem size={56} />
                </div>
                <p>{status}</p>
              </div>
            )}
          </div>
        </main>

        <aside className="gm-pdock" aria-label={p.who}>
          <h2>{p.who}</h2>
          <ul className="gm-plist">
            {list.map((c) => {
              const other = takenBy(c.id)
              const on = myRef === c.id
              return (
                <li key={c.id}>
                  <button className={`gm-pchar${on ? ' on' : ''}`} disabled={!!other || !live} onClick={() => claim(on ? null : c.id)} aria-pressed={on} title={on ? p.release : c[l].name}>
                    <span className="gm-face" style={{ '--tc': '#d9a441' }}><Face info={{ src: c.src, emoji: c.symbol }} /></span>
                    <span className="gm-pn">
                      <b>{c[l].name}</b>
                      <small>{on ? p.mine : other ? p.takenBy(other.name) : placed.has(c.id) ? `${p.free} · ${p.onMap}` : p.free}</small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          {roster.length > 0 && (
            <>
              <h2>{p.roster} · {roster.filter((r) => r.online).length}</h2>
              <ul className="gm-proster">
                {roster.map((r) => (
                  <li key={r.pid} className={r.online ? 'on' : ''}>
                    <i />
                    {r.name}
                    {r.ref && byChar.get(r.ref) ? <small> — {byChar.get(r.ref)[l].name}</small> : null}
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>

      {!named && (
        <div className="gm-modal-bg">
          <form className="gm-modal gm-pjoin" onSubmit={join} aria-label={p.hello}>
            <header><b>{p.hello}</b></header>
            <label htmlFor="gm-pname">{p.name}</label>
            <input id="gm-pname" type="text" maxLength={24} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={p.defName} autoFocus autoComplete="nickname" />
            <button className="gm-btn primary" type="submit">{p.join}</button>
          </form>
        </div>
      )}
      {(gone === 'kicked' || gone === 'full') && (
        <div className="gm-modal-bg">
          <div className="gm-modal gm-pjoin" role="alertdialog" aria-label={status}>
            <header><b>{status}</b></header>
            <button className="gm-btn primary" onClick={onClose}>{p.leave}</button>
          </div>
        </div>
      )}
      <footer className="gm-status">
        <span title={t.status.cursor}>⌖ <b ref={curRef}>—</b></span>
        <span>{COLS} × {ROWS}</span>
        <span className={`gm-st-live${live ? ' on' : ''}`}><i /> {status}</span>
      </footer>
    </motion.div>
  )
}

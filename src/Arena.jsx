import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { characters, nsUi } from './nineSunsData'
import { createMusic } from './music'
import { useDialog } from './useDialog'
import './world.css'

// Арена: карта src/assets/worlds/arena-forest.*
// Портрети персонажів: src/assets/characters/<id>.*  ·  картинки монстрів: src/assets/monsters/<назва>.png
// Музика (необов’язково): src/assets/music/forest|battle|tavern|city.*
const load = (files) => {
  const out = {}
  for (const [path, url] of Object.entries(files)) out[path.split('/').pop().replace(/\.[^.]+$/, '').toLowerCase()] = url
  return out
}
const worldImgs = load(import.meta.glob('./assets/worlds/*', { eager: true, query: '?url', import: 'default' }))
const charImgs = load(import.meta.glob('./assets/characters/*', { eager: true, query: '?url', import: 'default' }))
const monsterImgs = load(import.meta.glob('./assets/monsters/*', { eager: true, query: '?url', import: 'default' }))
const musicFiles = load(import.meta.glob('./assets/music/*', { eager: true, query: '?url', import: 'default' }))
const arenaImg = worldImgs['arena-forest']

// Базові монстри (емодзі). Файл з тією самою назвою в assets/monsters замінює емодзі картинкою;
// будь-який інший файл у цій папці додається як окремий монстр.
const DEFAULT_MONSTERS = [
  { id: 'goblin', emoji: '👺', name: { uk: 'Гоблін', ru: 'Гоблин' } },
  { id: 'wolf', emoji: '🐺', name: { uk: 'Вовк', ru: 'Волк' } },
  { id: 'skeleton', emoji: '💀', name: { uk: 'Скелет', ru: 'Скелет' } },
  { id: 'orc', emoji: '👹', name: { uk: 'Орк', ru: 'Орк' } },
  { id: 'spider', emoji: '🕷️', name: { uk: 'Павук', ru: 'Паук' } },
  { id: 'dragon', emoji: '🐲', name: { uk: 'Дракон', ru: 'Дракон' } },
  { id: 'slime', emoji: '🟢', name: { uk: 'Слиз', ru: 'Слизень' } },
  { id: 'bat', emoji: '🦇', name: { uk: 'Кажан', ru: 'Летучая мышь' } },
]
const pretty = (s) => {
  const x = s.replace(/[-_]+/g, ' ').trim()
  return x.charAt(0).toUpperCase() + x.slice(1)
}
const BASE_MONSTERS = (() => {
  const list = DEFAULT_MONSTERS.map((m) => ({ ...m, src: monsterImgs[m.id] }))
  for (const [id, src] of Object.entries(monsterImgs)) {
    if (!list.some((m) => m.id === id)) list.push({ id, src, name: { uk: pretty(id), ru: pretty(id) } })
  }
  return list
})()

const MARKS = ['#e5483a', '#f2c230', '#4fbf6a', '#4a90ff', '#a65cf0']
const TRACKS = [
  ['forest', '🌲'],
  ['battle', '⚔️'],
  ['tavern', '🍺'],
  ['city', '🏘️'],
]

const clamp = (v) => Math.min(1, Math.max(0, v))

// Стан арени (токени й завантажені монстри) зберігається в браузері
const STORE = 'dnd-arena-v1'
const readStore = () => {
  try {
    const d = JSON.parse(localStorage.getItem(STORE))
    return { tokens: Array.isArray(d?.tokens) ? d.tokens : [], uploaded: Array.isArray(d?.uploaded) ? d.uploaded : [] }
  } catch {
    return { tokens: [], uploaded: [] }
  }
}

// Зменшує завантажену картинку до 192×192, щоб вона вміщалась у localStorage
const toThumb = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const s = 192
      const c = document.createElement('canvas')
      c.width = s
      c.height = s
      const r = Math.max(s / img.width, s / img.height)
      const w = img.width * r
      const h = img.height * r
      c.getContext('2d').drawImage(img, (s - w) / 2, (s - h) / 2, w, h)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/png'))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('bad image'))
    }
    img.src = url
  })

function MusicBar({ t }) {
  const engine = useRef(null)
  const [now, setNow] = useState(null)
  const [vol, setVol] = useState(0.6)

  const eng = () => {
    if (!engine.current) {
      engine.current = createMusic(musicFiles)
      engine.current.setVolume(vol)
    }
    return engine.current
  }

  useEffect(() => () => engine.current?.stop(), [])

  const toggle = (kind) => {
    const e = eng()
    if (now === kind) {
      e.stop()
      setNow(null)
    } else {
      e.play(kind)
      setNow(kind)
    }
  }
  const stop = () => {
    engine.current?.stop()
    setNow(null)
  }
  const onVol = (e) => {
    const v = Number(e.target.value)
    setVol(v)
    engine.current?.setVolume(v)
  }

  return (
    <div className="ar-music" aria-label={t.music}>
      <div className="ar-bar">
        {TRACKS.map(([kind, emoji]) => (
          <button
            key={kind}
            className={`ar-round${now === kind ? ' on' : ''}`}
            onClick={() => toggle(kind)}
            aria-pressed={now === kind}
            title={t.tracks[kind]}
            aria-label={t.tracks[kind]}
          >
            {emoji}
          </button>
        ))}
        <button className="ar-round stop" onClick={stop} disabled={!now} title={t.stop} aria-label={t.stop}>■</button>
        <label className="ar-vol" title={t.volume}>
          🔊
          <input type="range" min="0" max="1" step="0.05" value={vol} onChange={onVol} aria-label={t.volume} />
        </label>
      </div>
      <p className="ar-now" aria-live="polite">
        {now ? `${TRACKS.find(([k]) => k === now)[1]} ${t.tracks[now]}` : t.idle}
      </p>
    </div>
  )
}

function Token({ tk, info, selected, boardRef, t, onSelect, onMove, onColor, onRemove }) {
  const grab = useRef(null)

  const down = (e) => {
    if (e.button !== undefined && e.button !== 0) return
    e.stopPropagation()
    const r = boardRef.current.getBoundingClientRect()
    grab.current = { ox: (e.clientX - r.left) / r.width - tk.x, oy: (e.clientY - r.top) / r.height - tk.y }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    onSelect(tk.uid)
  }
  const move = (e) => {
    if (!grab.current) return
    const r = boardRef.current.getBoundingClientRect()
    onMove(
      tk.uid,
      clamp((e.clientX - r.left) / r.width - grab.current.ox),
      clamp((e.clientY - r.top) / r.height - grab.current.oy)
    )
  }
  const up = (e) => {
    grab.current = null
    e.currentTarget.releasePointerCapture?.(e.pointerId)
  }

  return (
    <div
      className={`ar-token ${tk.kind}${selected ? ' sel' : ''}`}
      style={{ left: `${tk.x * 100}%`, top: `${tk.y * 100}%`, zIndex: tk.z, '--ring': tk.color || undefined }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <span className="ar-tface">
        {info.src ? <img src={info.src} alt="" draggable={false} /> : <span>{info.emoji}</span>}
      </span>
      {tk.kind === 'mon' && <span className="ar-tnum">{tk.n}</span>}
      <span className="ar-tlabel">{info.name}</span>
      {selected && (
        <div className={`ar-tools${tk.y < 0.2 ? ' below' : ''}`} onPointerDown={(e) => e.stopPropagation()}>
          <button className={`ar-dot none${tk.color ? '' : ' on'}`} onClick={() => onColor(tk.uid, null)} aria-label="—" />
          {MARKS.map((c) => (
            <button
              key={c}
              className={`ar-dot${tk.color === c ? ' on' : ''}`}
              style={{ '--c': c }}
              onClick={() => onColor(tk.uid, c)}
              aria-label={c}
            />
          ))}
          <button className="ar-del" onClick={() => onRemove(tk.uid)} title={t.remove} aria-label={t.remove}>🗑</button>
        </div>
      )}
    </div>
  )
}

export default function Arena({ l, onBack, onClose }) {
  const t = nsUi[l]
  const [st, setSt] = useState(readStore)
  const [sel, setSel] = useState(null)
  const boardRef = useRef(null)
  const fileRef = useRef(null)
  const dialogRef = useRef(null)
  useDialog(dialogRef, true)

  const monsters = useMemo(
    () => [...BASE_MONSTERS, ...st.uploaded.map((u) => ({ id: u.id, src: u.src, name: { uk: u.name, ru: u.name }, custom: true }))],
    [st.uploaded]
  )

  // Save with a small delay so dragging does not write to storage on every move
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        localStorage.setItem(STORE, JSON.stringify(st))
      } catch {
        // storage may be full or unavailable
      }
    }, 400)
    return () => clearTimeout(id)
  }, [st])

  useEffect(() => {
    if (!sel) return
    const onKey = (e) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) {
        setSt((s) => ({ ...s, tokens: s.tokens.filter((tk) => tk.uid !== sel) }))
        setSel(null)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [sel])

  const infoOf = (tk) => {
    if (tk.kind === 'char') {
      const c = characters.find((x) => x.id === tk.ref)
      return c ? { name: c[l].name, src: charImgs[c.image], emoji: c.symbol } : null
    }
    const m = monsters.find((x) => x.id === tk.ref)
    return m ? { name: m.name[l], src: m.src, emoji: m.emoji || '👾' } : null
  }

  const addToken = (kind, ref, x, y) =>
    setSt((s) => {
      const n = s.tokens.filter((tk) => tk.kind === kind && tk.ref === ref).length + 1
      const z = Math.max(0, ...s.tokens.map((tk) => tk.z)) + 1
      const uid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
      const px = x ?? 0.5 + (Math.random() - 0.5) * 0.25
      const py = y ?? 0.5 + (Math.random() - 0.5) * 0.25
      return { ...s, tokens: [...s.tokens, { uid, kind, ref, x: px, y: py, z, n, color: null }] }
    })

  const placed = (id) => st.tokens.some((tk) => tk.kind === 'char' && tk.ref === id)

  const toggleChar = (id) => {
    if (placed(id)) setSt((s) => ({ ...s, tokens: s.tokens.filter((tk) => !(tk.kind === 'char' && tk.ref === id)) }))
    else addToken('char', id)
  }

  const moveToken = (uid, x, y) =>
    setSt((s) => ({ ...s, tokens: s.tokens.map((tk) => (tk.uid === uid ? { ...tk, x, y } : tk)) }))
  const selectToken = (uid) => {
    setSel(uid)
    setSt((s) => {
      const z = Math.max(0, ...s.tokens.map((tk) => tk.z)) + 1
      return { ...s, tokens: s.tokens.map((tk) => (tk.uid === uid ? { ...tk, z } : tk)) }
    })
  }
  const colorToken = (uid, color) =>
    setSt((s) => ({ ...s, tokens: s.tokens.map((tk) => (tk.uid === uid ? { ...tk, color } : tk)) }))
  const removeToken = (uid) => {
    setSt((s) => ({ ...s, tokens: s.tokens.filter((tk) => tk.uid !== uid) }))
    setSel(null)
  }
  const clearAll = () => {
    if (st.tokens.length && window.confirm(t.clearAsk)) {
      setSt((s) => ({ ...s, tokens: [] }))
      setSel(null)
    }
  }

  const upload = async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    const added = []
    for (const f of files) {
      try {
        added.push({
          id: `u-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
          name: pretty(f.name.replace(/\.[^.]+$/, '')),
          src: await toThumb(f),
        })
      } catch {
        // not an image: skip
      }
    }
    if (added.length) setSt((s) => ({ ...s, uploaded: [...s.uploaded, ...added] }))
  }
  const deleteCustom = (id) =>
    setSt((s) => ({
      uploaded: s.uploaded.filter((u) => u.id !== id),
      tokens: s.tokens.filter((tk) => !(tk.kind === 'mon' && tk.ref === id)),
    }))

  const onDrop = (e) => {
    e.preventDefault()
    let d
    try {
      d = JSON.parse(e.dataTransfer.getData('text/plain'))
    } catch {
      return
    }
    if (!d?.kind || !d?.ref) return
    if (d.kind === 'char' && placed(d.ref)) return
    const r = boardRef.current.getBoundingClientRect()
    addToken(d.kind, d.ref, clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height))
  }
  const dragStart = (kind, ref) => (e) => e.dataTransfer.setData('text/plain', JSON.stringify({ kind, ref }))

  return (
    <motion.div
      className="w-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        ref={dialogRef}
        tabIndex={-1}
        className="w-modal ar-modal"
        role="dialog"
        aria-modal="true"
        aria-label={t.arena}
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="g-close" onClick={onClose} aria-label={t.close}>✕</button>
        <div className="w-scroll">
          <div className="ar-head">
            <button className="ar-back" onClick={onBack}>◀ {t.back}</button>
            <div className="ar-title">
              <h3>{t.arena}</h3>
              <p className="w-tag">{t.arenaSub}</p>
            </div>
            <MusicBar t={t} />
          </div>

          <div className="ar-main">
            <div
              className="ar-board"
              ref={boardRef}
              onPointerDown={() => setSel(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
            >
              {arenaImg && <img src={arenaImg} alt={t.arenaSub} draggable={false} />}
              {st.tokens.map((tk) => {
                const info = infoOf(tk)
                return info ? (
                  <Token
                    key={tk.uid}
                    tk={tk}
                    info={info}
                    selected={sel === tk.uid}
                    boardRef={boardRef}
                    t={t}
                    onSelect={selectToken}
                    onMove={moveToken}
                    onColor={colorToken}
                    onRemove={removeToken}
                  />
                ) : null
              })}
            </div>

            <aside className="ar-tray">
              <h4>{t.characters}</h4>
              <p className="ar-hint">{t.trayHint}</p>
              <div className="ar-chips">
                {characters.map((c) => (
                  <div key={c.id} className="ar-chipwrap">
                    <button
                      className={`ar-chip${placed(c.id) ? ' on' : ''}`}
                      onClick={() => toggleChar(c.id)}
                      draggable
                      onDragStart={dragStart('char', c.id)}
                      title={placed(c.id) ? t.remove : c[l].name}
                    >
                      <span className="ar-cface">
                        <span>{c.symbol}</span>
                        {charImgs[c.image] && <img src={charImgs[c.image]} alt="" draggable={false} loading="lazy" />}
                      </span>
                      <span className="ar-cname">{c[l].name}</span>
                    </button>
                  </div>
                ))}
              </div>

              <h4>{t.monsters}</h4>
              <p className="ar-hint">{t.monHint}</p>
              <div className="ar-chips">
                {monsters.map((m) => (
                  <div key={m.id} className="ar-chipwrap">
                    <button
                      className="ar-chip mon"
                      onClick={() => addToken('mon', m.id)}
                      draggable
                      onDragStart={dragStart('mon', m.id)}
                      title={m.name[l]}
                    >
                      <span className="ar-cface">
                        {m.src ? <img src={m.src} alt="" draggable={false} loading="lazy" /> : <span>{m.emoji}</span>}
                      </span>
                      <span className="ar-cname">{m.name[l]}</span>
                    </button>
                    {m.custom && (
                      <button className="ar-chip-x" onClick={() => deleteCustom(m.id)} title={t.delCustom} aria-label={t.delCustom}>×</button>
                    )}
                  </div>
                ))}
              </div>

              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={upload} />
              <button className="ar-action" onClick={() => fileRef.current?.click()}>{t.upload}</button>
              <button className="ar-action danger" onClick={clearAll} disabled={!st.tokens.length}>{t.clear}</button>
            </aside>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

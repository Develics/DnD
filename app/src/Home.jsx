// Стартовий екран програми: зліва вхід гравця за кодом, справа ігри Майстра (кожна — окремий файл).
import { useCallback, useEffect, useRef, useState } from 'react'
import { SunEmblem, WeaveEmblem, Zone } from '../../src/gmArt'
import { BOARD_H, BOARD_W, COLS, LOC_BY_ID, ROWS } from '../../src/gmData'
import { parseRoom } from '../../src/gmNet'

const api = window.tavern
const LAST = 'tavern-last-room'

function when(ms, l, t) {
  const d = new Date(ms)
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const gap = Math.round((day(new Date()) - day(d)) / 864e5)
  const loc = l === 'ru' ? 'ru-RU' : 'uk-UA'
  if (gap === 0) return `${t.today}, ${d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })}`
  if (gap === 1) return t.yesterday
  return d.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' })
}

// Справжня карта гри в мініатюрі: локація і фішки на своїх місцях
function MapThumb({ g }) {
  const ref = useRef(null)
  const [k, setK] = useState(0.25)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setK(e.contentRect.width / BOARD_W))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return (
    <span className="ap-map" ref={ref} aria-hidden="true">
      {!g.bad && (
        <span className="ap-map-in" style={{ width: BOARD_W, height: BOARD_H, transform: `scale(${k})` }}>
          <Zone world={g.world} loc={g.loc} fx={false} />
        </span>
      )}
      {g.dots?.map((d, i) => (
        <i key={i} className={`ap-dot ${d.k}`} style={{ left: `${(d.x / COLS) * 100}%`, top: `${(d.y / ROWS) * 100}%`, '--s': Math.min(4, Math.max(1, d.s)) }} />
      ))}
    </span>
  )
}

function NameForm({ t, start, button, onDone, onCancel }) {
  const [v, setV] = useState(start)
  const ref = useRef(null)
  useEffect(() => {
    ref.current.focus()
    ref.current.select()
  }, [])
  return (
    <form
      className="ap-name"
      onSubmit={(e) => {
        e.preventDefault()
        if (v.trim()) onDone(v.trim())
      }}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
    >
      <input ref={ref} type="text" value={v} maxLength={60} aria-label={t.name} onChange={(e) => setV(e.target.value)} />
      <button type="submit" className="ap-btn gold" disabled={!v.trim()}>{button}</button>
      <button type="button" className="ap-btn" onClick={onCancel}>{t.cancel}</button>
    </form>
  )
}

function Card({ g, l, t, act, onOpen }) {
  const [mode, setMode] = useState('') // '' | 'menu' | 'name'
  const box = useRef(null)
  useEffect(() => {
    if (mode !== 'menu') return
    const off = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) setMode('')
    }
    document.addEventListener('pointerdown', off)
    document.addEventListener('keydown', off)
    return () => {
      document.removeEventListener('pointerdown', off)
      document.removeEventListener('keydown', off)
    }
  }, [mode])
  const pick = (fn) => () => {
    setMode('')
    fn()
  }
  const loc = LOC_BY_ID[g.loc]
  return (
    <li className={`ap-card${g.bad ? ' bad' : ''}`}>
      <button className="ap-open" disabled={g.bad} onClick={() => onOpen(g.id)} aria-label={`${t.play}: ${g.name}`}>
        <MapThumb g={g} />
      </button>
      {mode === 'name' ? (
        <NameForm t={t} start={g.name} button={t.ok} onCancel={() => setMode('')} onDone={(n) => { setMode(''); act(() => api.rename(g.id, n)) }} />
      ) : (
        <div className="ap-info">
          <div className="ap-txt">
            <h3 title={g.name}>{g.name}</h3>
            <p>{g.bad ? t.bad : when(g.changed, l, t)}</p>
            {!g.bad && <p>{[loc?.[l], g.chars ? `${t.chars}: ${g.chars}` : '', g.mons ? `${t.mons}: ${g.mons}` : ''].filter(Boolean).join(' · ')}</p>}
          </div>
          <div className="ap-more" ref={box}>
            <button className="ap-dots" aria-haspopup="menu" aria-expanded={mode === 'menu'} aria-label={`${t.more}: ${g.name}`} title={t.more} onClick={() => setMode(mode === 'menu' ? '' : 'menu')}>⋯</button>
            {mode === 'menu' && (
              <div className="ap-menu" role="menu">
                <button role="menuitem" onClick={() => setMode('name')}>{t.rename}</button>
                <button role="menuitem" disabled={g.bad} onClick={pick(() => act(() => api.copy(g.id)))}>{t.copy}</button>
                <button role="menuitem" onClick={pick(() => act(() => api.saveAs(g.id, t.saveAs)))}>{t.saveAs}</button>
                <button role="menuitem" onClick={pick(() => act(() => api.reveal(g.id)))}>{t.reveal}</button>
                <button role="menuitem" className="del" onClick={pick(() => window.confirm(t.ask(g.name)) && act(() => api.trash(g.id)))}>{t.trash}</button>
              </div>
            )}
          </div>
        </div>
      )}
    </li>
  )
}

export default function Home({ l, setL, t, say, onOpen, onJoin }) {
  const [games, setGames] = useState(null)
  const [adding, setAdding] = useState(false)
  const [code, setCode] = useState('')
  const [bad, setBad] = useState(false)
  const [ver, setVer] = useState('')
  const [size, setSize] = useState({ min: true, max: false })
  const [last, setLast] = useState(() => parseRoom(localStorage.getItem(LAST)))

  const load = useCallback(() => api.list().then(setGames, () => setGames([])), [])
  useEffect(() => {
    load()
    api.version().then(setVer)
    api.zoom(0).then(setSize)
    // файли могли змінити у Провіднику, поки вікно було позаду
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [load])

  const act = async (fn) => {
    try {
      await fn()
    } catch {
      say(t.errAny)
    }
    load()
  }
  const join = (r) => {
    setLast(r)
    localStorage.setItem(LAST, r.code)
    onJoin(r)
  }
  const create = (name) => api.create(name).then(onOpen, () => say(t.errAny))
  const pick = () => api.pick(t.open).then((id) => id && onOpen(id), () => say(t.notGame))

  return (
    <div className="gm-root ap-home">
      <header className="gm-title">
        <span className="gm-logo" aria-hidden="true">Мг</span>
        <span className="ap-bar">{t.title}</span>
      </header>
      <div className="ap-body">
        <aside className="ap-side">
          <div className="ap-emb" aria-hidden="true"><SunEmblem size={104} /><WeaveEmblem size={104} /></div>
          <h1>{t.title}</h1>
          <form
            className="ap-join"
            onSubmit={(e) => {
              e.preventDefault()
              const r = parseRoom(code)
              setBad(!r)
              if (r) join(r)
            }}
          >
            <h2>{t.player}</h2>
            <label htmlFor="ap-code">{t.playerSub}</label>
            <input id="ap-code" type="text" placeholder="ABCD EFGH" value={code} autoComplete="off" spellCheck="false" aria-label={t.code} aria-invalid={bad} aria-describedby="ap-code-err" onChange={(e) => { setCode(e.target.value); setBad(false) }} />
            <p id="ap-code-err" className="ap-bad" role="alert">{bad && t.badCode}</p>
            <button type="submit" className="ap-btn gold big" disabled={!code.trim()}>{t.enter}</button>
            {last && <p className="ap-last">{t.last} <button type="button" onClick={() => join({ code: last.code, broker: null })}>{last.code.slice(0, 4)} {last.code.slice(4)}</button></p>}
          </form>
          <footer>
            <span role="group" aria-label={t.lang} className="ap-lang">
              <button aria-pressed={l === 'uk'} onClick={() => setL('uk')}>Українська</button>
              <button aria-pressed={l === 'ru'} onClick={() => setL('ru')}>Русский</button>
            </span>
            <span role="group" aria-label={t.size} className="ap-lang">
              <button disabled={size.min} title={t.smaller} aria-label={t.smaller} onClick={() => api.zoom(-1).then(setSize)}>A−</button>
              <button disabled={size.max} title={t.bigger} aria-label={t.bigger} onClick={() => api.zoom(1).then(setSize)}>A+</button>
            </span>
            {ver && <small>{t.ver} {ver}</small>}
          </footer>
        </aside>
        <main className="ap-main">
          <div className="ap-head">
            <h2>{t.master}</h2>
            <button className="ap-btn" onClick={() => api.reveal('')}>{t.folder}</button>
            <button className="ap-btn" onClick={pick}>{t.open}</button>
            {games?.length > 0 && <button className="ap-btn gold" onClick={() => setAdding(true)}>+ {t.create}</button>}
          </div>
          {adding && <NameForm t={t} start={t.create} button={t.start} onDone={create} onCancel={() => setAdding(false)} />}
          {games && !games.length && !adding && (
            <div className="ap-empty">
              <h3>{t.empty}</h3>
              <p>{t.emptySub}</p>
              <button className="ap-btn gold big" onClick={() => setAdding(true)}>+ {t.create}</button>
            </div>
          )}
          {games?.length > 0 && <ul className="ap-grid">{games.map((g) => <Card key={g.id} g={g} l={l} t={t} act={act} onOpen={onOpen} />)}</ul>}
        </main>
      </div>
    </div>
  )
}

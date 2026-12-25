import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { setStoreBackend } from '../../src/gmShared'
import Home from './Home.jsx'
import { TX } from './texts'

const GameMaster = lazy(() => import('../../src/GameMaster'))
const GmPlayer = lazy(() => import('../../src/GmPlayer'))

const api = window.tavern
const ROOM = 'dnd-gm-room' // там Майстер тримає код кімнати; у програмі в кожної гри код свій
// Адреси сайту для посилань: гравцям, у яких не відкривається одна, Майстер дає іншу
const SITES = [
  { name: 'Vercel', url: 'https://dn-d-five.vercel.app/' },
  { name: 'GitHub', url: 'https://develics.github.io/DnD/' },
]
const HOME = { k: 'home' }

// Записи у файл ідуть по черзі; поки пишеться один, зберігаємо лише найсвіжіший з наступних
function makeSaver(onError) {
  let next = null
  let busy = null
  const run = async () => {
    while (next) {
      const { id, data, room } = next
      next = null
      try {
        await api.write(id, data, room)
        onError(false)
      } catch {
        onError(true)
      }
    }
    busy = null
  }
  return {
    put(id, data) {
      next = { id, data, room: localStorage.getItem(ROOM) || '' }
      busy ||= run()
    },
    idle: () => busy || Promise.resolve(),
  }
}

export default function App() {
  const [l, setL] = useState(() => (localStorage.getItem('tavern-lang') === 'ru' ? 'ru' : 'uk'))
  const [view, setView] = useState(HOME)
  const [toast, setToast] = useState('')
  const [err, setErr] = useState(false)
  const t = TX[l]
  const toastT = useRef(0)
  const [saver] = useState(() => makeSaver(setErr))
  const cur = useRef(null)

  useEffect(() => {
    document.documentElement.lang = l
    document.title = TX[l].title
    localStorage.setItem('tavern-lang', l)
  }, [l])

  const say = useCallback((s) => {
    setToast(s)
    clearTimeout(toastT.current)
    toastT.current = setTimeout(() => setToast(''), 2600)
  }, [])

  // Закрити те, що відкрито: вікно Майстра зникає і востаннє віддає гру на запис
  const goHome = useCallback(async () => {
    flushSync(() => setView(HOME))
    await new Promise((r) => setTimeout(r, 30))
    cur.current = null
    await saver.idle()
  }, [saver])

  const openGame = useCallback(async (id) => {
    if (cur.current === id) return
    await goHome()
    try {
      const g = await api.read(id)
      if (g.room) localStorage.setItem(ROOM, g.room)
      else localStorage.removeItem(ROOM)
      setStoreBackend({ read: () => g.data, write: (d) => saver.put(id, d) })
      cur.current = id
      setView({ k: 'gm', id, name: g.name })
    } catch {
      say(TX[l].errOpen)
    }
  }, [goHome, saver, say, l])

  const save = useCallback(async () => {
    await new Promise((r) => setTimeout(r, 500)) // вікно Майстра віддає зміни із затримкою 0,4 с
    await saver.idle()
    say(TX[l].saved)
  }, [saver, say, l])

  // Подвійне клацання по файлу гри та закриття програми
  useEffect(() => {
    const got = (p) => p && (p.bad ? say(TX[l].notGame) : openGame(p.id))
    api.pending().then(got)
    const a = api.onOpen(got)
    const b = api.onFlush(() => goHome().then(() => api.flushed()))
    return () => {
      a()
      b()
    }
  }, [openGame, goHome, say, l])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F11') {
        e.preventDefault()
        api.fullscreen()
      } else if (e.ctrlKey && !e.shiftKey && !e.altKey && view.k === 'gm') {
        if (e.code === 'KeyS') {
          e.preventDefault()
          save()
        } else if (e.code === 'KeyO') {
          e.preventDefault()
          goHome()
        }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [view.k, save, goHome])

  const gm = useMemo(() => view.k !== 'gm' ? null : {
    name: view.name,
    home: t.home,
    sites: SITES,
    file: [
      { label: t.save, sc: 'Ctrl+S', act: save },
      { label: t.saveAs, act: () => save().then(() => api.saveAs(view.id, t.saveAs)).then((ok) => ok && say(t.copied), () => say(t.errAny)) },
      { label: t.reveal, act: () => api.reveal(view.id) },
    ],
    exit: [
      { label: t.full, sc: 'F11', act: () => api.fullscreen() },
      { label: t.home, sc: 'Ctrl+O', act: goHome },
      { label: t.quit, sc: 'Alt+F4', act: () => api.quit() },
    ],
  }, [view, t, save, say, goHome])
  const pl = useMemo(() => ({ home: t.homePlayer }), [t])

  return (
    <>
      <Suspense fallback={<div className="ap-veil">{t.loading}</div>}>
        {view.k === 'home' && <Home l={l} setL={setL} t={t} say={say} onOpen={openGame} onJoin={(r) => setView({ k: 'player', ...r })} />}
        {view.k === 'gm' && <GameMaster key={view.id} l={l} onClose={goHome} app={gm} />}
        {view.k === 'player' && <GmPlayer key={view.code} l={l} code={view.code} broker={view.broker} onClose={goHome} app={pl} />}
      </Suspense>
      {err && <div className="ap-err" role="alert">{t.err}</div>}
      <div className="ap-toast" role="status">{toast && <span>{toast}</span>}</div>
    </>
  )
}

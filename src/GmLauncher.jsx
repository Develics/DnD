import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence } from 'framer-motion'
import { parseRoom, validCode } from './gmNet'
import { useOpener } from './openThing'

// Вікно «Майстер гри» (арена, бестіарій, персонажі, автопідбір) вантажиться окремо — лише коли його відкривають
const loadGm = () => import('./GameMaster')
const GameMaster = lazy(loadGm)
// Гравець заходить за посиланням ?room=КОД і одразу потрапляє у вікно гравця
const GmPlayer = lazy(() => import('./GmPlayer'))
const roomFromUrl = () => {
  try {
    const q = new URLSearchParams(window.location.search)
    const c = q.get('room')
    return validCode(c) ? { code: c, broker: Math.max(0, Math.min(9, parseInt(q.get('b'), 10) || 0)) } : null
  } catch {
    return null
  }
}

const T = {
  uk: { name: 'Майстер гри', sub: 'Арена, монстри, карти локацій і автопідбір', loading: 'Завантаження…', join: 'Є код кімнати?', ph: 'ABCD EFGH', go: 'Увійти', bad: 'У коді 8 літер і цифр. Перевір, чи всі на місці.' },
  ru: { name: 'Мастер игры', sub: 'Арена, монстры, карты локаций и автоподбор', loading: 'Загрузка…', join: 'Есть код комнаты?', ph: 'ABCD EFGH', go: 'Войти', bad: 'В коде 8 букв и цифр. Проверь, все ли на месте.' },
}

// Поки вікно вантажиться, показуємо порожній екран із тими самими кольорами (стилі вікна ще не підвантажені)
const veil = {
  position: 'fixed', inset: 0, zIndex: 300, display: 'grid', placeItems: 'center', color: '#d9a441',
  background: 'radial-gradient(ellipse at 50% 40%, #2a1a4a, #0b0714 70%)', font: "400 1.3rem 'Forum', serif",
}

export default function GmLauncher({ l }) {
  const [open, setOpen] = useState(false)
  const [room, setRoom] = useState(roomFromUrl)
  const [game, setGame] = useState(0) // номер відкритої гри: новий номер відкриває вікно Майстра заново
  const [code, setCode] = useState('')
  const [bad, setBad] = useState(false)
  useOpener('gm', () => setOpen(true))
  const leave = () => {
    setRoom(null)
    try {
      const u = new URL(window.location.href)
      u.searchParams.delete('room')
      u.searchParams.delete('b')
      window.history.replaceState(null, '', u.pathname + u.search + u.hash)
    } catch {
      // адресу не змінити — не страшно
    }
  }
  const t = T[l]
  const enter = (e) => {
    e.preventDefault()
    const r = parseRoom(code)
    setBad(!r)
    if (r) {
      setCode('')
      setRoom(r)
    }
  }
  return (
    <>
      <div className="gm-launch-wrap">
        <button
          className="gm-launch"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          onPointerEnter={loadGm}
          onFocus={loadGm}
        >
          <span className="gm-launch-ico" aria-hidden="true">✦</span>
          <span className="gm-launch-txt">
            {t.name}
            <small>{t.sub}</small>
          </span>
        </button>
        <form className="gm-code" onSubmit={enter}>
          <label htmlFor="gm-code">{t.join}</label>
          <input id="gm-code" type="text" value={code} placeholder={t.ph} autoComplete="off" autoCapitalize="characters" spellCheck="false" aria-invalid={bad} aria-describedby="gm-code-err" onChange={(e) => { setCode(e.target.value); setBad(false) }} />
          <button type="submit" disabled={!code.trim()}>{t.go}</button>
          <span id="gm-code-err" role="alert">{bad && t.bad}</span>
        </form>
      </div>
      {createPortal(
        <AnimatePresence>
          {room && (
            <Suspense key="gp" fallback={<div style={veil} role="status">{t.loading}</div>}>
              <GmPlayer l={l} code={room.code} broker={room.broker} onClose={leave} />
            </Suspense>
          )}
          {!room && open && (
            <Suspense key="gm" fallback={<div style={veil} role="status">{t.loading}</div>}>
              <GameMaster key={game} l={l} onClose={() => setOpen(false)} onReload={() => setGame((n) => n + 1)} />
            </Suspense>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  )
}

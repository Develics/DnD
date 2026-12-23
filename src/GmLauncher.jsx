import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence } from 'framer-motion'
import { validCode } from './gmNet'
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
  uk: { name: 'Майстер гри', sub: 'Арена, монстри, карти локацій і автопідбір', loading: 'Завантаження…' },
  ru: { name: 'Мастер игры', sub: 'Арена, монстры, карты локаций и автоподбор', loading: 'Загрузка…' },
}

// Поки вікно вантажиться, показуємо порожній екран із тими самими кольорами (стилі вікна ще не підвантажені)
const veil = {
  position: 'fixed', inset: 0, zIndex: 300, display: 'grid', placeItems: 'center', color: '#d9a441',
  background: 'radial-gradient(ellipse at 50% 40%, #2a1a4a, #0b0714 70%)', font: "400 1.3rem 'Forum', serif",
}

export default function GmLauncher({ l }) {
  const [open, setOpen] = useState(false)
  const [room, setRoom] = useState(roomFromUrl)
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
              <GameMaster l={l} onClose={() => setOpen(false)} />
            </Suspense>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  )
}

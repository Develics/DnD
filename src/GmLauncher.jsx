import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence } from 'framer-motion'

// Вікно «Майстер гри» (арена, бестіарій, персонажі, автопідбір) вантажиться окремо — лише коли його відкривають
const loadGm = () => import('./GameMaster')
const GameMaster = lazy(loadGm)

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
          {open && (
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

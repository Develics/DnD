// Кнопка аукціону під «Бронею» (він торгує артефактами, зброєю й бронею) та ще одна — молоток у шапці сайту.
import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { openThing, useOpener } from './openThing'
import { imageMap } from './assetMap'
import './auction.css'

const loadWindow = () => import('./AuctionWindow')
const AuctionWindow = lazy(loadWindow)
const pic = imageMap(import.meta.glob('./assets/casino/*', { eager: true, query: '?url', import: 'default' })).auction

const T = {
  uk: { name: 'Аукціон', sub: 'Десять лотів з артефактів, зброї та броні. Що винесуть, не знає ніхто', open: 'Увійти до зали', ico: 'Аукціон' },
  ru: { name: 'Аукцион', sub: 'Десять лотов из артефактов, оружия и брони. Что вынесут, не знает никто', open: 'Войти в зал', ico: 'Аукцион' },
}
const useL = () => (useTranslation().i18n.language === 'ru' ? 'ru' : 'uk')

export const Gavel = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M13.2 4.200l6.6 6.600M9.6 7.800l6.6 6.600M14 3.400l-5.2 5.200M20.6 10l-5.2 5.200M12.4 11.6 4 20M3.4 18.600l2 2M13 21h8" />
  </svg>
)

export function AuctionIcon() {
  const l = useL()
  return (
    <button className="top-ico" onClick={() => openThing({ sec: 'auction', at: 'auction' })} onPointerEnter={loadWindow} aria-label={T[l].ico} title={T[l].ico}>
      <Gavel />
    </button>
  )
}

export default function AuctionBanner() {
  const l = useL()
  const t = T[l]
  const [open, setOpen] = useState(false)
  useOpener('auction', () => setOpen(true))
  return (
    <div className="au-wrap" id="auction">
      <button className="au-banner" aria-haspopup="dialog" onClick={() => setOpen(true)} onPointerEnter={loadWindow} onFocus={loadWindow}>
        {pic && <img src={pic} alt="" loading="lazy" decoding="async" />}
        <span className="au-shine" aria-hidden="true" />
        <span className="au-b-t">
          <strong>{t.name}</strong>
          <span>{t.sub}</span>
          <em>
            <Gavel /> {t.open}
          </em>
        </span>
      </button>
      {createPortal(
        <AnimatePresence>
          {open && (
            <Suspense key="au" fallback={null}>
              <AuctionWindow l={l} onClose={() => setOpen(false)} />
            </Suspense>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  )
}

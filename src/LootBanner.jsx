// Випадкова здобич: банер під «Бронею», скриня в шапці сайту й кнопки «випадковий артефакт / зброя / броня» в розділах.
// Саме вікно (LootWindow.jsx) вантажиться лише тоді, коли його відкривають.
import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { openThing, useOpener } from './openThing'
import { LT } from './lootText'
import pic from './assets/loot/banner.webp'
import './loot.css'

const loadWindow = () => import('./LootWindow')
const LootWindow = lazy(loadWindow)
const useL = () => (useTranslation().i18n.language === 'ru' ? 'ru' : 'uk')

// Значки категорій: лінії 24 × 24
const LINE = {
  any: 'M4.500 8.500 12 4.500l7.500 4v7.500L12 20l-7.500-4zM4.500 8.500 12 12.500l7.500-4M12 12.500V20M8 8.600l.01 0M12 7.200v.01M15.900 8.600l.01 0',
  artifacts: 'M7 5h10l4 5.200L12 20 3 10.200zM3 10.200h18M9.500 10.200 12 19.500l2.500-9.300L12 5z',
  weapons: 'M19.500 4.500 9.300 14.700M19.500 4.500l-4 .8L7 13.800M19.500 4.500l-.8 4-8.500 8.500M5.800 12.600l5.600 5.600M7.600 16.400 4.500 19.500',
  armor: 'M8.500 4 5 5.500 3.500 10l2.800 1.200V19.500h11.400V11.200L20.500 10 19 5.500 15.500 4a3.600 3.600 0 0 1-7 0zM12 9.500v10M6.300 14.500h11.400',
  shield: 'M12 3.500 19.500 6v5.500c0 4.600-3 7.600-7.500 9-4.500-1.400-7.500-4.400-7.500-9V6zM12 7.500v9M8.300 11.500h7.400',
  ring: 'M12 8.500a6 6 0 1 0 .01 0zM9 4h6l1.500 2.200L12 9 7.500 6.200z',
  potions: 'M10 3.500h4M10.700 3.500v5.300L6 16a3 3 0 0 0 2.600 4.500h6.800A3 3 0 0 0 18 16l-4.700-7.200V3.500M7.500 14.200h9',
  pockets: 'M9 8.200 7.500 4.500c3 1.300 6 1.300 9 0L15 8.200M9 8.200h6M9 8.200C5.500 10.500 4 13.800 4 16.200 4 19 6 20.500 12 20.500s8-1.500 8-4.300c0-2.400-1.500-5.700-5-8M12 12v4.500M10.300 14.200h3.400',
  hoard: 'M4 17.500c0 1.400 2.200 2.500 5 2.500s5-1.100 5-2.500M4 17.500V14M14 17.500V14M9 16.500c-2.800 0-5-1.100-5-2.500s2.200-2.500 5-2.500 5 1.100 5 2.500-2.200 2.500-5 2.500zM10 9.500V6M20 13V6M15 8.500c-2.800 0-5-1.100-5-2.500s2.200-2.500 5-2.500 5 1.100 5 2.500-2.200 2.500-5 2.500zM16.500 15.400c2-.3 3.500-1.200 3.500-2.400M20 9.500c0 1.200-1.500 2.100-3.500 2.400',
}
export const LootIcon = ({ k }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={LINE[k]} />
  </svg>
)
const Chest = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3.500 11V9.500A4.500 4.500 0 0 1 8 5h8a4.500 4.500 0 0 1 4.500 4.500V11M3.500 11h17v8h-17zM7.200 5.100V19M16.800 5.100V19M10.400 10h3.200v4h-3.200z" />
  </svg>
)

// Кнопка в шапці
export function LootButton() {
  const l = useL()
  return (
    <button className="top-ico" onClick={() => openThing({ sec: 'loot' })} onPointerEnter={loadWindow} aria-label={LT[l].ico} title={LT[l].ico}>
      <Chest />
    </button>
  )
}

// Кнопка в розділі: одразу тягне річ; go — що саме тягнути, more — підпис вибраного фільтра
export function LootRoll({ go, more }) {
  const l = useL()
  return (
    <button className="s-more s-rand" onClick={() => openThing({ sec: 'loot', roll: true, ...go })} onPointerEnter={loadWindow} onFocus={loadWindow}>
      <Chest />
      <span>
        {LT[l].one[go.cat]}
        {more && <small>{more}</small>}
      </span>
    </button>
  )
}

const QUICK = ['artifacts', 'weapons', 'armor', 'shield', 'ring', 'potions', 'pockets', 'hoard']

export default function LootBanner() {
  const l = useL()
  const t = LT[l]
  const [ask, setAsk] = useState(null) // що просили відкрити
  const show = (x) => setAsk({ cat: 'any', sub: '', rar: [], roll: false, ...x, n: Date.now() })
  useOpener('loot', show)
  return (
    <div className="lt-wrap" id="loot">
      <div className="lt-banner">
        <img src={pic} alt="" loading="lazy" decoding="async" />
        <span className="lt-rays" aria-hidden="true" />
        <div className="lt-b-t">
          <h3>{t.title}</h3>
          <p>{t.sub}</p>
          <button className="k-go" aria-haspopup="dialog" onClick={() => show({ roll: true })} onPointerEnter={loadWindow} onFocus={loadWindow}>
            {t.one.any}
          </button>
          <div className="lt-quick">
            {QUICK.map((k) => (
              <button key={k} onClick={() => show({ cat: k, roll: true })} onPointerEnter={loadWindow} aria-label={t.one[k]}>
                <LootIcon k={k} />
                <span>{t.one[k]}</span>
                <b>{t.kind[k]}</b>
              </button>
            ))}
          </div>
          <button className="lt-all" onClick={() => show({ list: true })} onPointerEnter={loadWindow}>
            {t.list} →
          </button>
        </div>
      </div>
      {createPortal(
        <AnimatePresence>
          {ask && (
            <Suspense key="lt" fallback={null}>
              <LootWindow l={l} ask={ask} onClose={() => setAsk(null)} />
            </Suspense>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  )
}

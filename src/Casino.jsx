// Розділ «Казино»: гаманець і п’ять столів. Самі ігри (CasinoWindow.jsx) вантажаться, коли сідаєш за стіл.
import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { imageMap } from './assetMap'
import { useOpener } from './openThing'
import { changeGold, Coin, CT, GAMES, LOAN, money, snd, usePurse } from './casinoKit'
import './casino.css'

const loadWindow = () => import('./CasinoWindow')
const CasinoWindow = lazy(loadWindow)
const imgs = imageMap(import.meta.glob('./assets/casino/*', { eager: true, query: '?url', import: 'default' }))

export default function Casino() {
  const { i18n } = useTranslation()
  const l = i18n.language === 'ru' ? 'ru' : 'uk'
  const t = CT[l]
  const gold = usePurse()
  const [game, setGame] = useState(null)
  useOpener('casino', (x) => setGame(GAMES.includes(x.id) ? x.id : 'wheel'))

  return (
    <section className="about showcase casino" id="casino">
      <h2>{t.title}</h2>
      <div className="k-lobby">
        <p className="k-name">«{t.name}»</p>
        <p className="k-sub">{t.sub}</p>
        <div className="k-purse">
          <Coin />
          <span>
            {t.purse}: <b>{money(gold)}</b> {t.gp}
          </span>
          {gold < 50 && (
            <button
              className="k-btn"
              onClick={() => {
                snd.win()
                changeGold(LOAN)
              }}
            >
              {t.loan}
            </button>
          )}
        </div>
      </div>
      <motion.div className="k-tables" initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.7 }}>
        {GAMES.map((k) => (
          <button key={k} className={`s-card k-tile k-${k}`} onClick={() => setGame(k)} onPointerEnter={loadWindow} onFocus={loadWindow}>
            {imgs[k] && <img src={imgs[k]} alt="" loading="lazy" decoding="async" />}
            <span className="k-neon" aria-hidden="true" />
            <span className="g-name">
              <strong>{t[k].name}</strong>
              <span>{t[k].tag}</span>
              <em>{t.open} →</em>
            </span>
          </button>
        ))}
      </motion.div>
      {createPortal(
        <AnimatePresence>
          {game && (
            <Suspense key="k" fallback={null}>
              <CasinoWindow l={l} game={game} setGame={setGame} onClose={() => setGame(null)} />
            </Suspense>
          )}
        </AnimatePresence>,
        document.body
      )}
    </section>
  )
}

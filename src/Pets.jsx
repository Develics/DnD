import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { EGGS, PETS, UI } from './petsData'
import { buildPet } from './petsStats'
import { useDialog } from './useDialog'
import './pets.css'

// Картинки яєць: src/assets/eggs/<id>.* (white, runic, water, scaly, frozen, azure, crystal, cosmic, demonic, divine)
const eggFiles = import.meta.glob('./assets/eggs/*', { eager: true, query: '?url', import: 'default' })
const eggImgs = {}
for (const [path, url] of Object.entries(eggFiles)) eggImgs[path.split('/').pop().replace(/\.[^.]+$/, '').toLowerCase()] = url

const useLang = () => {
  const { i18n } = useTranslation()
  return i18n.language === 'ru' ? 'ru' : 'uk'
}

// Рідкість яйця залежить від кількості стадій; порядок: звичайне, незвичайне, рідкісне, епічне, легендарне, міфічне (найвище)
const tier = (n) => (n <= 3 ? 'common' : n === 4 ? 'uncommon' : n === 5 ? 'rare' : n <= 7 ? 'epic' : n <= 9 ? 'legendary' : 'mythic')

// Відкрита інформація про питомця: картка характеристик у стилі бестіарію + вибір стадії еволюції
function PetCard({ pet, l }) {
  const T = UI[l]
  const egg = EGGS[pet.egg]
  const [stage, setStage] = useState(1)
  const d = buildPet(pet, stage, l)

  return (
    <>
      <h3 className="p-pname">{pet.name[l]}</h3>
      <p className="g-role">{d.sub}</p>

      <div className="p-stages" role="group" aria-label={T.stage}>
        <span>{T.stage}</span>
        {Array.from({ length: egg.n }, (_, i) => (
          <button key={i} className={stage === i + 1 ? 'on' : ''} aria-pressed={stage === i + 1} onClick={() => setStage(i + 1)}>
            {i + 1}
          </button>
        ))}
      </div>

      <div className="p-scroll">
        <div className="p-stat">
          <p><b>{T.ac}</b> {d.ac}</p>
          <p><b>{T.hp}</b> {d.hp} <span className="p-blue">({d.hd})</span></p>
          <p><b>{T.speed}</b> {d.speed}</p>
          <div className="p-abil">
            {d.abil.map((a) => (
              <div key={a.k}>
                <div className="p-ah">{a.label}</div>
                <div className="p-av">{a.score} ({a.mod})</div>
              </div>
            ))}
          </div>
          <p><b>{T.skills}</b> <span className="p-blue">{d.skills.join(', ')}</span></p>
          <p><b>{T.senses}</b> {d.senses}</p>
          <p><b>{T.langs}</b> {d.langs}</p>
          <p><b>{T.cr}</b> —</p>
          <p><b>{T.prof}</b> {d.prof}</p>
        </div>

        <h4 className="p-sec">{T.attacks}</h4>
        <p className="p-trait">{d.attack}</p>

        <h4 className="p-sec">{T.actions}</h4>
        {d.traits.map((t) => (
          <p key={t.name} className="p-trait">
            <b>{t.name}.</b> {t.text}
            {t.fresh && <span className="p-new">{T.fresh}</span>}
          </p>
        ))}
      </div>
    </>
  )
}

// Вікно яйця: ліворуч список істот і кубик, у центрі відкрита інформація про вибраного питомця
function EggWindow({ egg, l, onClose }) {
  const T = UI[l]
  const list = PETS.filter((p) => EGGS[p.egg] === egg)
  const [pet, setPet] = useState(null)
  const [shown, setShown] = useState(list.length)
  const [rolling, setRolling] = useState(false)
  const timer = useRef(null)
  const ref = useRef(null)
  useDialog(ref, true)
  const src = eggImgs[egg.id]

  useEffect(() => () => clearInterval(timer.current), [])

  const roll = () => {
    if (rolling) return
    const len = list.length
    const final = Math.ceil(Math.random() * len)
    setRolling(true)
    let k = 0
    timer.current = setInterval(() => {
      if (++k > 10) {
        clearInterval(timer.current)
        setShown(final)
        setPet(list[final - 1])
        setRolling(false)
      } else {
        setShown(Math.ceil(Math.random() * len))
      }
    }, 80)
  }

  return (
    <motion.div className="g-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        ref={ref}
        tabIndex={-1}
        className="g-modal p-modal"
        role="dialog"
        aria-modal="true"
        aria-label={egg[l].name}
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="g-close" onClick={onClose} aria-label={T.close}>✕</button>

        <div className="p-layout">
          <aside className="p-side">
            <h3 style={{ color: egg.color }}>{egg[l].name}</h3>
            <p className="g-role">{egg[l].type} · {T.stagesOf(egg.n)}</p>

            <div className="p-roll">
              <motion.button className="p-die" onClick={roll} aria-label={T.roll(list.length)} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.94 }} animate={{ rotate: rolling ? 360 : 0 }} transition={{ duration: 0.8 }}>
                <svg viewBox="0 0 100 100">
                  <polygon points="50,4 94,36 77,90 23,90 6,36" fill="#1d1033" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
                  <polygon points="50,28 70,43 62,68 38,68 30,43" fill="none" stroke="currentColor" strokeWidth="2" />
                  <text x="50" y="62" textAnchor="middle" fontSize="28" fill="currentColor">{shown}</text>
                </svg>
              </motion.button>
              <span className="p-rollcap">{T.roll(list.length)}</span>
            </div>

            <h4 className="p-sec">{T.canHatch}</h4>
            <ol className="p-list">
              {list.map((p, i) => (
                <li key={p.id}>
                  <button className={pet && pet.id === p.id ? 'on' : ''} onClick={() => setPet(p)}>
                    <span className="p-num">{i + 1}</span>
                    {p.name[l]}
                  </button>
                </li>
              ))}
            </ol>
          </aside>

          <section className="p-main">
            {pet ? (
              <PetCard key={pet.id} pet={pet} l={l} />
            ) : (
              <div className="p-empty">
                <div className="p-egg-img big" style={{ '--egg': egg.color }}>
                  <span className="p-egg-sym">{egg.sym}</span>
                  {src && <img src={src} alt="" />}
                </div>
                <p className="p-edesc">{egg[l].desc}</p>
                <p className="p-hint">{T.pickHint}</p>
              </div>
            )}
          </section>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function Pets() {
  const l = useLang()
  const T = UI[l]
  const [egg, setEgg] = useState(null)

  useEffect(() => {
    if (egg === null) return
    const onKey = (e) => e.key === 'Escape' && setEgg(null)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [egg])

  return (
    <section className="about pets" id="pets">
      <h2>{T.pets}</h2>
      <p className="p-intro">{T.intro}</p>

      <div className="p-eggs">
        {EGGS.map((e, i) => {
          const src = eggImgs[e.id]
          const tr = tier(e.n)
          return (
            <motion.button
              key={e.id}
              className="p-egg"
              data-tier={tr}
              style={{ '--egg': e.color, '--i': i }}
              onClick={() => setEgg(i)}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.6, delay: (i % 5) * 0.08 }}
              whileHover={{ y: -6, transition: { duration: 0.2, delay: 0 } }}
              whileTap={{ scale: 0.98 }}
            >
              <span className="p-egg-sym">{e.sym}</span>
              {src && <img src={src} alt="" loading="lazy" />}
              <span className="p-egg-shade" />
              <span className="p-egg-tier">{T.tiers[tr]}</span>
              <span className="p-egg-plate">
                <span className="p-egg-name">{e[l].name}</span>
                <span className="p-egg-pips" aria-hidden="true">
                  {Array.from({ length: e.n }, (_, k) => (
                    <i key={k} style={{ '--k': k }} />
                  ))}
                </span>
                <span className="p-egg-more">
                  <span className="p-egg-inner">
                    <span className="p-egg-desc">{e[l].desc}</span>
                  </span>
                </span>
              </span>
            </motion.button>
          )
        })}
      </div>

      {createPortal(
        <AnimatePresence>
          {egg !== null && <EggWindow key={egg} egg={EGGS[egg]} l={l} onClose={() => setEgg(null)} />}
        </AnimatePresence>,
        document.body
      )}
    </section>
  )
}

// Поки що порожні вкладки: наповнимо, коли питомці будуть готові
function Soon({ id }) {
  const l = useLang()
  return (
    <section className="about" id={id}>
      <h2>{UI[l][id]}</h2>
      <p className="p-intro p-soon">{UI[l].soon}</p>
    </section>
  )
}
export const Classes = () => <Soon id="classes" />
export const Races = () => <Soon id="races" />

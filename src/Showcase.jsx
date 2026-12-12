import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { artifacts, aui } from './artifactsData'
import { weapons, wpui } from './weaponsData'
import { worlds, wui } from './worldsData'
import { ui } from './godsData'
import NineSuns from './NineSuns'
import { useDialog } from './useDialog'
import './showcase.css'

// Картинки: src/assets/artifacts/*, weapons/* і worlds/*. Регістр і розширення не важливі.
const norm = (s) => s.toLowerCase().replace(/[\s_]+/g, ' ').trim()
const load = (files) => {
  const out = {}
  for (const [path, url] of Object.entries(files)) out[norm(path.split('/').pop().replace(/\.[^.]+$/, ''))] = url
  return out
}
const artImgs = load(import.meta.glob('./assets/artifacts/*', { eager: true, query: '?url', import: 'default' }))
const weaponImgs = load(import.meta.glob('./assets/weapons/*', { eager: true, query: '?url', import: 'default' }))
const worldImgs = load(import.meta.glob('./assets/worlds/*', { eager: true, query: '?url', import: 'default' }))

const reveal = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.7 },
}

const useLang = () => {
  const { i18n } = useTranslation()
  return i18n.language === 'ru' ? 'ru' : 'uk'
}

// Картка показує лише картинку й назву (і шкоду, якщо вона є). Опис відкривається по кліку.
function Items({ items, imgs, id, title }) {
  const l = useLang()
  const [sel, setSel] = useState(null)
  const dialogRef = useRef(null)
  useDialog(dialogRef, !!sel)

  useEffect(() => {
    if (!sel) return
    const onKey = (e) => e.key === 'Escape' && setSel(null)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
    }
  }, [sel])

  const rar = (it) => (it.rarity ? ` s-rar rar-${it.rarity}` : '')

  return (
    <section className="about showcase" id={id}>
      <h2>{title}</h2>
      <motion.div className="s-grid s-items" {...reveal}>
        {items.map((it) => {
          const src = imgs[norm(it.image || '')]
          return (
            <button key={it.id} className={`s-card s-item${rar(it)}`} onClick={() => setSel(it)}>
              <span className="g-sym">{it.symbol}</span>
              {src && <img src={src} alt="" loading="lazy" />}
              <span className="g-name">
                <strong>{it[l].name}</strong>
                {it[l].damage && <span>{it[l].damage}</span>}
              </span>
            </button>
          )
        })}
      </motion.div>

      {createPortal(
        <AnimatePresence>
          {sel && (
            <motion.div
              className="g-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSel(null)}
            >
              <motion.div
                ref={dialogRef}
                tabIndex={-1}
                className={`g-modal s-modal${rar(sel)}`}
                role="dialog"
                aria-modal="true"
                aria-label={sel[l].name}
                initial={{ opacity: 0, y: 40, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.97 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                onClick={(e) => e.stopPropagation()}
              >
                <button className="g-close" onClick={() => setSel(null)} aria-label={ui[l].close}>✕</button>
                <div className="g-body">
                  <figure className="g-portrait">
                    <span className="g-sym">{sel.symbol}</span>
                    {imgs[norm(sel.image || '')] && <img src={imgs[norm(sel.image || '')]} alt={sel[l].name} />}
                  </figure>
                  <div className="g-text">
                    <div className="g-head">
                      <div>
                        <h3>{sel[l].name}</h3>
                        {sel[l].type && <p className="g-role">{sel[l].type}</p>}
                        {sel[l].damage && <p className="s-dmg">{sel[l].damage}</p>}
                      </div>
                    </div>
                    <div className="g-lore">
                      {sel[l].flavor && <p className="s-flavor">{sel[l].flavor}</p>}
                      {sel[l].desc && <p>{sel[l].desc}</p>}
                      {sel[l].props?.map(([name, text]) => (
                        <p key={name}>
                          <strong className="s-prop">{name}.</strong> {text}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </section>
  )
}

export function Artifacts() {
  const l = useLang()
  return <Items items={artifacts} imgs={artImgs} id="artifacts" title={aui[l].title} />
}

export function Weapons() {
  const l = useLang()
  return <Items items={weapons} imgs={weaponImgs} id="weapons" title={wpui[l].title} />
}

export function Worlds() {
  const l = useLang()
  const [mode, setMode] = useState(null)
  return (
    <section className="about showcase" id="worlds">
      <h2>{wui[l].title}</h2>
      <motion.div className="s-grid s-worlds" {...reveal}>
        {worlds.map((w) => {
          const src = worldImgs[norm(w.image || '')]
          const inner = (
            <>
              <span className="g-sym">{w.symbol}</span>
              {src && <img src={src} alt="" loading="lazy" />}
              <span className="g-name">
                <strong>{w[l].name}</strong>
                {w[l].tag && <span>{w[l].tag}</span>}
                {w.interactive && <span>{wui[l].open}</span>}
              </span>
            </>
          )
          return w.interactive ? (
            <button key={w.id} className="s-card s-world s-click" onClick={() => setMode('world')}>
              {inner}
            </button>
          ) : (
            <article key={w.id} className="s-card s-world">
              {inner}
            </article>
          )
        })}
      </motion.div>
      <NineSuns mode={mode} setMode={setMode} />
    </section>
  )
}

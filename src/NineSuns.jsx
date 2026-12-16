import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { characters, nsUi, story } from './nineSunsData'
import { useDialog } from './useDialog'
import { imageMap } from './assetMap'
import './world.css'

// Арена (бестіарій, музика) вантажиться окремо — лише коли її відкривають
const loadArena = () => import('./Arena')
const Arena = lazy(loadArena)

// Карта світу: src/assets/worlds/nine-suns-map.*  ·  портрети: src/assets/characters/<id>.*
const load = (files) => imageMap(files)
const worldImgs = load(import.meta.glob('./assets/worlds/*', { eager: true, query: '?url', import: 'default' }))
const charImgs = load(import.meta.glob('./assets/characters/*', { eager: true, query: '?url', import: 'default' }))
const mapSrc = worldImgs['nine-suns-map']

// mode: null | 'world' | 'arena'
export default function NineSuns({ mode, setMode }) {
  const { i18n } = useTranslation()
  const l = i18n.language === 'ru' ? 'ru' : 'uk'
  const t = nsUi[l]
  const [char, setChar] = useState(null)
  const [zoom, setZoom] = useState(false)
  const worldRef = useRef(null)
  const charRef = useRef(null)
  useDialog(worldRef, mode === 'world')
  // Поки гравець читає про світ, тихо підвантажуємо арену, щоб вона відкрилась миттєво
  useEffect(() => {
    if (mode === 'world') loadArena()
  }, [mode])
  useDialog(charRef, !!char)

  const close = () => {
    setChar(null)
    setZoom(false)
    setMode(null)
  }

  // Esc closes the character window first, then the whole menu; focus and page scroll are handled by useDialog
  useEffect(() => {
    if (!mode) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (char) setChar(null)
      else {
        setZoom(false)
        setMode(null)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
    }
  }, [mode, char, setMode])

  const c = char ? char[l] : null

  return createPortal(
    <>
      <AnimatePresence>
        {mode === 'world' && (
          <motion.div
            key="world"
            className="w-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          >
            <motion.div
              ref={worldRef}
              tabIndex={-1}
              className="w-modal"
              role="dialog"
              aria-modal="true"
              aria-label={t.title}
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
            >
              <button className="g-close" onClick={close} aria-label={t.close}>✕</button>
              <div className="w-scroll">
                <h3>{t.title}</h3>
                <p className="w-tag">{t.tagline}</p>

                {mapSrc && (
                  <div className={`w-map${zoom ? ' zoom' : ''}`} onClick={() => setZoom((z) => !z)} title={t.mapHint}>
                    <img src={mapSrc} alt={t.title} />
                  </div>
                )}

                <div className="w-story">
                  <h2 className="w-h">{t.story}</h2>
                  {story[l].map((p, i) =>
                    p.startsWith('## ') ? (
                      <h4 key={i} className="w-chap">{p.slice(3)}</h4>
                    ) : (
                      <p key={i}>{p}</p>
                    )
                  )}
                </div>

                <div className="w-cast">
                  <h2 className="w-h">{t.cast}</h2>
                  <p className="w-tag">{t.castHint}</p>
                  <div className="w-chars">
                    {characters.map((ch) => (
                      <button key={ch.id} className="w-char-btn" onClick={() => setChar(ch)}>
                        <span className="w-avatar">
                          <span>{ch.symbol}</span>
                          {charImgs[ch.image] && <img src={charImgs[ch.image]} alt="" loading="lazy" />}
                        </span>
                        <span className="w-char-name">{ch[l].name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>

            <button
              className="w-play"
              aria-label={t.play}
              onClick={(e) => {
                e.stopPropagation()
                setChar(null)
                setZoom(false)
                setMode('arena')
              }}
            >
              <span>▶</span>
              <small>{t.play}</small>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mode === 'arena' && (
          <Suspense key="arena" fallback={null}>
            <Arena l={l} onBack={() => setMode('world')} onClose={close} />
          </Suspense>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {char && (
          <motion.div
            key="char"
            className="w-backdrop top"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setChar(null)}
          >
            <motion.div
              ref={charRef}
              tabIndex={-1}
              className="w-char"
              role="dialog"
              aria-modal="true"
              aria-label={c.name}
              initial={{ opacity: 0, y: 30, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
            >
              <button className="g-close" onClick={() => setChar(null)} aria-label={t.close}>✕</button>
              <figure className="g-portrait">
                <span className="g-sym">{char.symbol}</span>
                {charImgs[char.image] && <img src={charImgs[char.image]} alt={c.name} />}
              </figure>
              <div className="w-char-text">
                <h3>{c.name}</h3>
                <p className="g-role">{c.kind}</p>
                <h5>{t.role}</h5>
                <p>{c.role}</p>
                {c.bio.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                <h5>{t.gods}</h5>
                <p className="w-gods">{c.gods}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body
  )
}

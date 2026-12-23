import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { sphereStory, sphereUi } from './sphereData'
import { useDialog } from './useDialog'
import { ModalTools } from './modalView'
import SceneCanvas from './SceneCanvas'
import { weave, WEAVE_LOOK } from './worldScenes'
import './world.css'
import './sphere.css'

// Галерея: усі картинки з src/assets/sphere/, за порядком назв (01, 02, 03 …). Слова після номера стають підписом.
const files = import.meta.glob('./assets/sphere/*', { eager: true, query: '?url', import: 'default' })
const slides = Object.entries(files)
  .filter(([path]) => /\.(webp|avif|png|jpe?g|gif)$/i.test(path))
  .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
  .map(([path, src]) => {
    const stem = path
      .split('/')
      .pop()
      .replace(/\.[^.]+$/, '')
    return {
      src,
      cap: stem
        .replace(/^\d+[\s._-]*/, '')
        .replace(/[-_]+/g, ' ')
        .trim(),
    }
  })

// Галерея, що гортається: стрілки, свайп пальцем чи мишкою, клавіші ← →, крапки внизу
function Gallery({ t }) {
  const n = slides.length
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)

  const go = useCallback(
    (d) => {
      setDir(d)
      setI((x) => (x + d + n) % n)
    },
    [n]
  )
  const jump = (k) => {
    setDir(k > i ? 1 : -1)
    setI(k)
  }

  // Підвантажуємо сусідні картинки наперед, щоб гортання було миттєвим
  useEffect(() => {
    if (n < 2) return
    for (const d of [1, -1]) new Image().src = slides[(i + d + n) % n].src
  }, [i, n])

  useEffect(() => {
    if (n < 2) return
    const onKey = (e) => {
      if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [go, n])

  if (!n) {
    return (
      <div className="sg sg-empty">
        <span>🌌</span>
        <p>{t.soon}</p>
      </div>
    )
  }

  const cur = slides[i]
  const swipe = (_, { offset, velocity }) => {
    if (offset.x < -70 || velocity.x < -500) go(1)
    else if (offset.x > 70 || velocity.x > 500) go(-1)
  }

  return (
    <section className="sg" aria-roledescription="carousel" aria-label={t.gallery}>
      <h2 className="w-h">{t.gallery}</h2>
      <div className="sg-stage">
        <img className="sg-bg" src={cur.src} alt="" aria-hidden="true" draggable={false} />
        <AnimatePresence initial={false} custom={dir}>
          <motion.img
            key={i}
            className="sg-img"
            src={cur.src}
            alt={cur.cap || `${t.gallery} ${i + 1}`}
            draggable={false}
            custom={dir}
            variants={{
              enter: (d) => ({ opacity: 0, x: d * 70 }),
              center: { opacity: 1, x: 0 },
              exit: (d) => ({ opacity: 0, x: d * -70 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.35, ease: 'easeOut' }}
            drag={n > 1 ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.3}
            onDragEnd={swipe}
          />
        </AnimatePresence>
        {n > 1 && (
          <>
            <button className="sg-nav prev" onClick={() => go(-1)} aria-label={t.prev}>
              ‹
            </button>
            <button className="sg-nav next" onClick={() => go(1)} aria-label={t.next}>
              ›
            </button>
          </>
        )}
      </div>
      <div className="sg-bar" aria-live="polite">
        <span className="sg-count">
          {i + 1} / {n}
        </span>
        {cur.cap && <span className="sg-cap">{cur.cap}</span>}
      </div>
      {n > 1 && (
        <div className="sg-dots">
          {slides.map((s, k) => (
            <button
              key={s.src}
              className={k === i ? 'on' : ''}
              onClick={() => jump(k)}
              aria-label={`${k + 1} / ${n}`}
              aria-current={k === i}
            />
          ))}
        </div>
      )}
    </section>
  )
}

// mode: null | 'world'
export default function SphereWeave({ mode, setMode }) {
  const { i18n } = useTranslation()
  const l = i18n.language === 'ru' ? 'ru' : 'uk'
  const t = sphereUi[l]
  const worldRef = useRef(null)
  useDialog(worldRef, mode === 'world')

  useEffect(() => {
    if (!mode) return
    const onKey = (e) => {
      if (e.key === 'Escape') setMode(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [mode, setMode])

  const close = () => setMode(null)

  return createPortal(
    <>
      <AnimatePresence>
        {mode === 'world' && (
          <motion.div
            key="sphere"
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
              <button className="g-close" onClick={close} aria-label={t.close}>
                ✕
              </button>
              <ModalTools />
              <div className="w-scroll">
                <h3>{t.title}</h3>
                <p className="w-tag">{t.tagline}</p>

                <Gallery t={t} />

                <div className="w-story">
                  <h2 className="w-h">{t.story}</h2>
                  {sphereStory[l].map((p, k) =>
                    p.startsWith('## ') ? (
                      <h4 key={k} className="w-chap">
                        {p.slice(3)}
                      </h4>
                    ) : (
                      <p key={k}>{p}</p>
                    )
                  )}
                </div>
              </div>
            </motion.div>
            <SceneCanvas make={weave} look={WEAVE_LOOK} />
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body
  )
}

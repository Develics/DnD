import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { gods, ui } from './godsData'
import { lore } from './lore'
import './gods.css'

// Картинки лежать у src/assets/gods. Регістр, пробіли, підкреслення й розширення (.jpg/.png) не важливі.
const norm = (s) => s.toLowerCase().replace(/[\s_]+/g, ' ').trim()
const imgFiles = import.meta.glob('./assets/gods/*', { eager: true, query: '?url', import: 'default' })
const imgs = {}
for (const [path, url] of Object.entries(imgFiles)) {
  imgs[norm(path.split('/').pop().replace(/\.[^.]+$/, ''))] = url
}
const pic = (name) => (name ? imgs[norm(name)] : undefined)

// Легенди лежать у src/lore.js (ключ — ім’я бога малими літерами).
const loreOf = (g, l) => {
  const key = g.name.toLowerCase()
  return lore[l]?.[key] || lore.uk[key] || []
}

const arrowLabels = { uk: ['Назад', 'Далі'], ru: ['Назад', 'Вперёд'] }

export default function Gods() {
  const { i18n } = useTranslation()
  const l = i18n.language === 'ru' ? 'ru' : 'uk'
  const [sel, setSel] = useState(null)
  const track = useRef(null)
  const [edge, setEdge] = useState({ start: true, end: false })

  // Disable the arrows when the row is scrolled to its first or last card
  const syncEdge = useCallback(() => {
    const el = track.current
    if (!el) return
    const start = el.scrollLeft < 4
    const end = el.scrollLeft + el.clientWidth > el.scrollWidth - 4
    setEdge((p) => (p.start === start && p.end === end ? p : { start, end }))
  }, [])

  useEffect(() => {
    syncEdge()
    window.addEventListener('resize', syncEdge)
    return () => window.removeEventListener('resize', syncEdge)
  }, [syncEdge])

  const page = (dir) => {
    const el = track.current
    if (!el) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: calm ? 'auto' : 'smooth' })
  }

  // Close on Esc and lock page scroll while the modal is open
  useEffect(() => {
    if (!sel) return
    const onKey = (e) => e.key === 'Escape' && setSel(null)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [sel])

  return (
    <section className="about gods" id="gods">
      <h2>{ui[l].title}</h2>

      <motion.div
        className="g-carousel"
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.7 }}
      >
        <button className="g-nav g-prev" onClick={() => page(-1)} disabled={edge.start} aria-label={arrowLabels[l][0]}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>

        <div className="g-track" ref={track} onScroll={syncEdge}>
          {gods.map((g) => (
            <button key={g.id} className="g-card" onClick={() => setSel(g)}>
              <span className="g-sym">{g.symbol}</span>
              {pic(g.image) && <img src={pic(g.image)} alt="" />}
              {pic(g.hover) && <img className="g-alt" src={pic(g.hover)} alt="" />}
              <span className="g-name">
                <strong>{g.name}</strong>
                <span>{g[l].role}</span>
              </span>
            </button>
          ))}
        </div>

        <button className="g-nav g-next" onClick={() => page(1)} disabled={edge.end} aria-label={arrowLabels[l][1]}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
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
                className="g-modal"
                role="dialog"
                aria-modal="true"
                aria-label={sel.name}
                initial={{ opacity: 0, y: 40, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.97 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                onClick={(e) => e.stopPropagation()}
              >
                <button className="g-close" onClick={() => setSel(null)} aria-label={ui[l].close}>✕</button>
                <h3>{sel.name}</h3>
                <p className="g-role">{sel[l].role}</p>
                <div className="g-lore">
                  {loreOf(sel, l).map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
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

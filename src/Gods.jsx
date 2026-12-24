import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { gods as defaultGods, ui } from './godsData'
import { perks, pick, pui } from './perks'
import { useDialog } from './useDialog'
import { ModalTools } from './modalView'
import { imageMap, videoMap } from './assetMap'
import GodIntro from './GodFx'
import { ready } from './sceneArt'
import { useOpener } from './openThing'
import Die3D from './Die3D'
import './gods.css'

// Картинки лежать у src/assets/gods. Регістр, пробіли, підкреслення й розширення (.jpg/.png) не важливі.
const norm = (s) => s.toLowerCase().replace(/[\s_]+/g, ' ').trim()
// Для кожного бога: Name.webp — легка картинка-постер, Name.mp4 / Name.webm — анімація (відео).
// Постер видно одразу, анімація підвантажується лише коли картка на екрані.
const imgFiles = import.meta.glob('./assets/gods/*', { eager: true, query: '?url', import: 'default' })
const imgs = imageMap(imgFiles, norm)
const vids = videoMap(imgFiles, norm)
const pic = (name) => (name ? imgs[norm(name)] : undefined)

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function GodPic({ name, alt = '', className = '', active = true, pos }) {
  const style = pos && { objectPosition: pos }
  const poster = pic(name)
  const srcs = name ? vids[norm(name)] : undefined
  const ref = useRef(null)
  const [on, setOn] = useState(false)

  useEffect(() => {
    const v = ref.current
    if (!v || !active || reduced()) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {})
        else v.pause()
      },
      { rootMargin: '160px' }
    )
    io.observe(v)
    return () => io.disconnect()
  }, [active])

  if (!poster && !srcs) return null
  return (
    <>
      {poster && <img className={className} style={style} src={poster} alt={alt} loading="lazy" decoding="async" />}
      {srcs && (
        <video
          ref={ref}
          className={`g-vid ${className}${on ? ' on' : ''}`}
          style={style}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          tabIndex={-1}
          disablePictureInPicture
          onPlaying={() => setOn(true)}
        >
          {srcs.map((s) => (
            <source key={s.type} src={s.src} type={s.type} />
          ))}
        </video>
      )}
    </>
  )
}

// Легенди лежать у src/lore.js (ключ — ім’я бога малими літерами). Файл великий, тому він
// вантажиться окремо, одразу після показу сторінки, і не гальмує перше відкриття сайту.
let loreCache = null
const useLore = () => {
  const [lore, setLore] = useState(loreCache)
  useEffect(() => {
    if (loreCache) return
    import('./lore').then((m) => {
      loreCache = m.lore
      setLore(m.lore)
    })
  }, [])
  return lore
}
const loreOf = (lore, g, l) => {
  const key = g.name.toLowerCase()
  return lore?.[l]?.[key] || lore?.uk?.[key] || []
}

// Chances on the d20: numbers from BUFF_FROM up are buffs (6–20 = 75%), the rest are debuffs (1–5 = 25%)
const BUFF_FROM = 6
const ROLL_MS = 1200

const arrowLabels = { uk: ['Назад', 'Далі'], ru: ['Назад', 'Вперёд'] }

export default function Gods({ list = defaultGods, anchor = 'gods', titleKey = 'title' }) {
  const { i18n } = useTranslation()
  const l = i18n.language === 'ru' ? 'ru' : 'uk'
  const [sel, setSel] = useState(null)
  const lore = useLore()
  const [warm, setWarm] = useState(null) // бог, над чиєю карткою вже наводили мишку (тоді вантажимо другу анімацію)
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

  const [die, setDie] = useState({ n: 20, id: 0, rolling: false })
  const [result, setResult] = useState(null)
  const timer = useRef(null)
  const dialogRef = useRef(null)
  useDialog(dialogRef, !!sel)
  useOpener(anchor, (t) => setSel(list.find((g) => g.id === t.id) || null))

  const stopRoll = () => {
    clearTimeout(timer.current)
    setDie((d) => ({ ...d, rolling: false }))
    setResult(null)
  }
  const close = () => {
    stopRoll()
    setSel(null)
  }
  const go = (dir) => {
    const i = list.findIndex((g) => g.id === sel.id)
    stopRoll()
    setSel(list[(i + dir + list.length) % list.length])
  }

  // d20: 6–20 = баф (15 з 20 = 75%), 1–5 = дебаф (5 з 20 = 25%); який саме з трьох, обирається навмання
  const roll = () => {
    if (die.rolling) return
    const n = Math.ceil(Math.random() * 20)
    const id = sel.id
    setResult(null)
    setDie((d) => ({ n, id: d.id + 1, rolling: true }))
    timer.current = setTimeout(() => {
      const type = n >= BUFF_FROM ? 'buff' : 'debuff'
      const pool = perks[id][type]
      setDie((d) => ({ ...d, rolling: false }))
      setResult({ type, n, perk: pick(pool[Math.floor(Math.random() * pool.length)], l) })
    }, ROLL_MS + 250)
  }

  useEffect(() => () => clearTimeout(timer.current), [])
  // об’ємні речі для вхідних сцен завантажуються заздалегідь, коли сторінка вже спокійна
  useEffect(() => {
    const id = setTimeout(ready, 2500)
    return () => clearTimeout(id)
  }, [])

  // Esc closes (first the result window), arrows switch gods; focus and page scroll are handled by useDialog
  useEffect(() => {
    if (!sel) return
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (result) setResult(null)
        else close()
      }
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'ArrowRight') go(1)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
    }
  }, [sel, result])

  return (
    <section className="about gods" id={anchor}>
      <h2>{ui[l][titleKey]}</h2>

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
          {list.map((g) => (
            <button key={g.id} className="g-card" onClick={() => setSel(g)} onPointerEnter={() => g.hover && setWarm(g.id)}>
              <span className="g-sym">{g.symbol}</span>
              <GodPic name={g.image} pos={g.pos} />
              {g.hover && <GodPic name={g.hover} className="g-alt" active={warm === g.id} />}
              <span className="g-name">
                <strong>{g.name}</strong>
                <span>{g[l].role}</span>
              </span>
              <i className="glare" aria-hidden="true" />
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
              onClick={close}
            >
              <motion.div
                ref={dialogRef}
                tabIndex={-1}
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
                <button className="g-close" onClick={close} aria-label={ui[l].close}>✕</button>
                <ModalTools />
                <button className="g-nav g-arrow g-arrow-prev" onClick={() => go(-1)} aria-label={pui[l].prev}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
                </button>
                <button className="g-nav g-arrow g-arrow-next" onClick={() => go(1)} aria-label={pui[l].next}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
                </button>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={sel.id}
                    className="g-body"
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -24 }}
                    transition={{ duration: 0.22 }}
                  >
                    <figure className="g-portrait">
                      <span className="g-sym">{sel.symbol}</span>
                      <GodPic name={sel.image} alt={sel.name} pos={sel.pos} />
                    </figure>
                    <div className="g-text">
                      <div className="g-head">
                        <div>
                          <h3>{sel.name}</h3>
                          <p className="g-role">{sel[l].role}</p>
                        </div>
                        {perks[sel.id] && (
                          <div className="g-dicebox">
                            <motion.button
                              className="g-die"
                              onClick={roll}
                              title={pui[l].rule}
                              aria-label={pui[l].roll}
                              whileHover={{ scale: 1.08 }}
                              whileTap={{ scale: 0.92 }}
                            >
                              <Die3D sides={20} value={die.n} rollId={die.id} idle dur={ROLL_MS} room={1.6} tone={result ? (die.n === 20 ? 'crit' : result.type === 'debuff' ? 'fail' : '') : ''} />
                            </motion.button>
                            <span className="g-die-cap">{pui[l].roll}</span>
                          </div>
                        )}
                      </div>
                      <div className="g-lore">
                        {loreOf(lore, sel, l).map((p, i) =>
                          p.startsWith('## ') ? (
                            <h4 key={i} className="g-sub">{p.slice(3)}</h4>
                          ) : (
                            <p key={i}>{p.includes('**') ? p.split(/\*\*(.+?)\*\*/g).map((s, j) => (j % 2 ? <strong key={j}>{s}</strong> : s)) : p}</p>
                          )
                        )}
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>

                <AnimatePresence>
                  {result && (
                    <motion.div
                      className="g-result-wrap"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => setResult(null)}
                    >
                      <motion.div
                        className={`g-result ${result.type}`}
                        initial={{ opacity: 0, scale: 0.9, y: 12 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.3, ease: 'easeOut' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <p className="g-kind">{pui[l][result.type]} · d20 = {result.n}</p>
                        <h4>{result.perk[0]}</h4>
                        <p className="g-desc">{result.perk[1]}</p>
                        <small>{pui[l].note}</small>
                        <button onClick={() => setResult(null)}>{pui[l].close}</button>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
              <GodIntro key={sel.id} id={sel.id} />
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </section>
  )
}

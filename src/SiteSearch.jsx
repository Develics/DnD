// Пошук по сайту: кнопка з лупою в шапці або Ctrl+K. Знаходить усе від артефакту до вміння класу й одразу відкриває.
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useDialog } from './useDialog'
import { openThing } from './openThing'
import './search.css'

const T = {
  uk: {
    open: 'Пошук по сайту', ph: 'Меч, богиня, Лялькар, вогонь, коваль…', close: 'Закрити', all: 'Усе', ideas: 'Зазирни сюди', loading: 'Гортаю книги…',
    none: 'Нічого не знайшлося', noneHint: 'Спробуй коротше слово або назву розділу', found: (n) => `Знайдено: ${n}`, keys: 'стрілки — вибрати, Enter — відкрити, Esc — закрити', more: 'Показати ще',
  },
  ru: {
    open: 'Поиск по сайту', ph: 'Меч, богиня, Кукловод, огонь, кузнец…', close: 'Закрыть', all: 'Всё', ideas: 'Загляни сюда', loading: 'Листаю книги…',
    none: 'Ничего не нашлось', noneHint: 'Попробуй слово покороче или название раздела', found: (n) => `Найдено: ${n}`, keys: 'стрелки — выбрать, Enter — открыть, Esc — закрыть', more: 'Показать ещё',
  },
}
const PAGE = 24

const Lens = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.4 15.4 21 21" />
  </svg>
)

// Підсвітити збіг у назві
function Hit({ text, q }) {
  const w = q.trim()
  const i = w.length > 1 ? text.toLowerCase().indexOf(w.toLowerCase()) : -1
  if (i < 0) return text
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + w.length)}</mark>
      {text.slice(i + w.length)}
    </>
  )
}

function Panel({ l, onClose }) {
  const t = T[l]
  const [lib, setLib] = useState(null)
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('all')
  const [cur, setCur] = useState(0)
  const [size, setSize] = useState(PAGE)
  const box = useRef(null)
  const input = useRef(null)
  const rows = useRef(null)
  useDialog(box, true)

  useEffect(() => {
    let live = true
    import('./searchIndex').then((m) => live && setLib({ search: m.search, groups: m.GROUPS, ideas: m.ideas(6) }))
    input.current?.focus({ preventScroll: true })
    return () => {
      live = false
    }
  }, [])

  const all = useMemo(() => (lib && q.trim() ? lib.search(q) : []), [lib, q])
  const counts = useMemo(() => all.reduce((c, e) => ({ ...c, [e.g]: (c[e.g] || 0) + 1 }), {}), [all])
  const g = counts[group] ? group : 'all'
  const hits = g === 'all' ? all : all.filter((e) => e.g === g)
  const shown = q.trim() ? hits.slice(0, size) : lib?.ideas || []
  const at = Math.min(cur, shown.length - 1)

  const choose = (e) => {
    if (!e) return
    onClose()
    // спершу закриваємо пошук, щоб сторінка знову гортала, а тоді відкриваємо знайдене
    setTimeout(() => openThing(e.go), 60)
  }
  const type = (v) => {
    setQ(v)
    setCur(0)
    setSize(PAGE)
  }
  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const n = shown.length
      if (!n) return
      const next = (at + (e.key === 'ArrowDown' ? 1 : -1) + n) % n
      setCur(next)
      rows.current?.children[next]?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter' && e.target === input.current) {
      e.preventDefault()
      choose(shown[at])
    }
  }

  return (
    <motion.div className="q-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose}>
      <motion.div
        ref={box}
        tabIndex={-1}
        className="q-box"
        role="dialog"
        aria-modal="true"
        aria-label={t.open}
        initial={{ opacity: 0, y: -26, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -16, scale: 0.98 }}
        transition={{ duration: 0.28, ease: [0.2, 0.7, 0.2, 1] }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKey}
      >
        <div className="q-line">
          <Lens />
          <input ref={input} value={q} onChange={(e) => type(e.target.value)} placeholder={t.ph} aria-label={t.open} aria-controls="q-list" autoComplete="off" spellCheck="false" enterKeyHint="search" />
          <button className="q-x" onClick={onClose} aria-label={t.close}>
            ✕
          </button>
        </div>

        {all.length > 0 && (
          <div className="q-groups" role="group">
            {['all', ...Object.keys(lib.groups).filter((k) => counts[k])].map((k) => (
              <button
                key={k}
                className={g === k ? 'on' : ''}
                aria-pressed={g === k}
                style={{ '--c': k === 'all' ? '#d9a441' : lib.groups[k].c }}
                onClick={() => {
                  setGroup(k)
                  setCur(0)
                  setSize(PAGE)
                }}
              >
                {k === 'all' ? t.all : lib.groups[k][l]} <small>{k === 'all' ? all.length : counts[k]}</small>
              </button>
            ))}
          </div>
        )}

        <div className="q-res">
          {!lib && <p className="q-empty">{t.loading}</p>}
          {lib && !q.trim() && <p className="q-cap">{t.ideas}</p>}
          {lib && q.trim() && !hits.length && (
            <p className="q-empty">
              <span aria-hidden="true">🕯️</span>
              {t.none}
              <small>{t.noneHint}</small>
            </p>
          )}
          <ul id="q-list" ref={rows}>
            {shown.map((e, i) => (
              <li key={e.i} style={{ '--i': Math.min(i, 12) }}>
                <button className={`q-row${i === at ? ' on' : ''}${e.rar ? ` rar-${e.rar}` : ''}`} style={{ '--c': lib.groups[e.g].c }} onClick={() => choose(e)} onPointerMove={() => setCur(i)}>
                  <span className={`q-pic q-${e.g}`}>
                    <i aria-hidden="true">{e.sym}</i>
                    {e.img && <img src={e.img} className={e.bust ? 'bust' : undefined} style={e.pos && { objectPosition: e.pos }} alt="" loading="lazy" decoding="async" />}
                  </span>
                  <span className="q-txt">
                    <b>
                      <Hit text={e.t[l]} q={q} />
                    </b>
                    <small>{e.s[l]}</small>
                  </span>
                  <em>{lib.groups[e.g][l]}</em>
                </button>
              </li>
            ))}
          </ul>
          {q.trim() && hits.length > size && (
            <button className="q-more" onClick={() => setSize((s) => s + PAGE)}>
              {t.more} ({hits.length - size})
            </button>
          )}
        </div>
        <p className="q-foot" aria-live="polite">
          <span>{q.trim() && lib ? t.found(hits.length) : ''}</span>
          <span className="q-keys">{t.keys}</span>
        </p>
      </motion.div>
    </motion.div>
  )
}

export default function SiteSearch() {
  const { i18n } = useTranslation()
  const l = i18n.language === 'ru' ? 'ru' : 'uk'
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        // поверх іншого відкритого вікна пошук не лізе
        if (!open && document.querySelector('[aria-modal="true"]')) return
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <button className="top-ico" onClick={() => setOpen(true)} aria-label={T[l].open} title={`${T[l].open} (Ctrl+K)`}>
        <Lens />
      </button>
      {createPortal(<AnimatePresence>{open && <Panel key="q" l={l} onClose={() => setOpen(false)} />}</AnimatePresence>, document.body)}
    </>
  )
}

// Розділ «Питомці»: ліворуч нашийник із жетонами (рід, уміння, порядок), праворуч картки. Сторінка питомця — у PetWindow.jsx, тексти й числа — у petsData.js.
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { hpOf, MARKS, PETS, UI } from './petsData'
import PetWindow, { PetIcon } from './PetWindow'
import { imageMap } from './assetMap'
import { useOpener } from './openThing'
import './pets.css'

// Картинки: src/assets/pets/<id>.webp (або .png, .jpg)
const pics = imageMap(import.meta.glob('./assets/pets/*', { eager: true, query: '?url', import: 'default' }))

// без картинки питомець у списку не з’являється
const LIST = PETS.filter((p) => pics[p.id])
const KINDS = Object.keys(MARKS).filter((k) => LIST.some((p) => p.mark === k))
const TRAITS = ['evo', 'fl', 'sw', 'cl']
const has = (p, t) => !t || !!(t === 'evo' ? p.uk.evo : p[t])
// число, за яким сортуємо: воно ж показується на картці
const NUM = { hp: hpOf, ac: (p) => p.ac, sp: (p) => Math.max(p.sp, p.fl || 0, p.sw || 0, p.cl || 0) }

// Скільки карток у ряду (так само, як у pets.css)
const colsFor = (w) => (w > 1240 ? 4 : w > 700 ? 3 : 2)
const useCols = () => {
  const [c, setC] = useState(() => colsFor(window.innerWidth))
  useEffect(() => {
    const on = () => setC(colsFor(window.innerWidth))
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return c
}

function Collar({ l, T, kind, trait, order, setKind, setTrait, setOrder }) {
  const count = (k, t) => LIST.filter((p) => (!k || p.mark === k) && has(p, t)).length
  const flip = (set, v, now) => () => set(now === v ? '' : v)
  return (
    <aside className="p-collar">
      <svg className="p-buckle" viewBox="0 0 120 46" aria-hidden="true">
        <rect x="8" y="6" width="104" height="34" rx="11" />
        <path d="M60 23V46" />
        <circle cx="60" cy="23" r="5" />
      </svg>

      <h3>{T.kinds}</h3>
      <div className="p-tags" role="group" aria-label={T.kinds}>
        {['', ...KINDS].map((k) => (
          <button key={k} className="p-tag" aria-pressed={kind === k} disabled={!count(k, trait)} onClick={() => setKind(k)}>
            <i aria-hidden="true"><PetIcon k={k || 'all'} /></i>
            <span>{k ? MARKS[k][l === 'ru' ? 1 : 0] : T.all}</span>
            <small>{count(k, trait)}</small>
          </button>
        ))}
      </div>

      <h3>{T.can}</h3>
      <div className="p-studs" role="group" aria-label={T.can}>
        {TRAITS.map((t) => (
          <button key={t} aria-pressed={trait === t} disabled={!count(kind, t)} onClick={flip(setTrait, t, trait)}>{T.traits[t]}</button>
        ))}
      </div>

      <h3>{T.order}</h3>
      <div className="p-studs" role="group" aria-label={T.order}>
        {Object.keys(T.sorts).map((o) => (
          <button key={o} aria-pressed={order === o} onClick={flip(setOrder, o, order)}>{T.sorts[o]}</button>
        ))}
      </div>
    </aside>
  )
}

export default function Pets() {
  const { i18n } = useTranslation()
  const l = i18n.language === 'ru' ? 'ru' : 'uk'
  const T = UI[l]
  const [kind, setKind] = useState('')
  const [trait, setTrait] = useState('')
  const [order, setOrder] = useState('')
  const [open, setOpen] = useState(false)
  const [id, setId] = useState(null) // відкритий питомець
  const box = useRef(null)
  const limit = useCols() * 2

  const shown = LIST.filter((p) => (!kind || p.mark === kind) && has(p, trait))
  if (order === 'name') shown.sort((a, b) => a[l].name.localeCompare(b[l].name, l))
  else if (order) shown.sort((a, b) => NUM[order](b) - NUM[order](a))
  const canFold = shown.length > limit
  const visible = open ? shown : shown.slice(0, limit)

  // стрілки у вікні гортають те, що зараз вибрано; відкритого через пошук — увесь список
  const ring = shown.some((p) => p.id === id) ? shown : LIST
  const at = ring.findIndex((p) => p.id === id)
  const pet = ring[at]
  const near = (d) => ring[(at + d + ring.length) % ring.length]?.id
  const [prev, next] = pet ? [near(-1), near(1)] : []
  useOpener('pets', (t) => setId(t.id))
  const close = useCallback(() => setId(null), [])
  const go = useCallback((d) => setId(d > 0 ? next : prev), [prev, next])

  // сусідні картинки вантажимо заздалегідь, щоб стрілки перемикали без паузи
  useEffect(() => {
    for (const n of [next, prev]) if (n) new Image().src = pics[n]
  }, [prev, next])

  const fold = () => {
    setOpen(!open)
    if (open) requestAnimationFrame(() => box.current?.scrollIntoView({ behavior: 'instant', block: 'start' }))
  }

  return (
    <section className="about pets" id="pets">
      <h2>{T.pets}</h2>
      <p className="p-intro">{T.intro}</p>

      <div className="p-shelf" ref={box}>
        <Collar {...{ l, T, kind, trait, order, setKind, setTrait, setOrder }} />

        <div className="p-main">
          <div className={`s-wrap${canFold && !open ? ' fold' : ''}`}>
            <ul className="p-grid">
              {visible.map((p) => (
                <li key={p.id}>
                  <button className="p-card" style={{ '--pet': p.c }} aria-haspopup="dialog" onClick={() => setId(p.id)}>
                    <img src={pics[p.id]} style={{ objectPosition: p.pos, scale: p.zoom, transformOrigin: p.pos }} alt="" loading="lazy" decoding="async" />
                    <span className="p-mark"><PetIcon k={p.mark} />{MARKS[p.mark][l === 'ru' ? 1 : 0]}</span>
                    {p[l].evo && <span className="p-mark star" title={T.evo}><PetIcon k="evo" /></span>}
                    <span className="p-name">
                      <strong>{p[l].name}</strong>
                      <span>{NUM[order] ? <>{T[{ hp: 'hp', ac: 'ac', sp: 'speed' }[order]]}: <b>{NUM[order](p)}{order === 'sp' && ` ${T.ft}`}</b></> : p[l].tag}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {canFold && (
            <button className="s-more" onClick={fold} aria-expanded={open}>
              <span>{open ? T.less : `${T.more} (${shown.length})`}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </button>
          )}
        </div>
      </div>

      {createPortal(<AnimatePresence>{pet && <PetWindow pet={pet} src={pics[pet.id]} l={l} onClose={close} onGo={go} />}</AnimatePresence>, document.body)}
    </section>
  )
}

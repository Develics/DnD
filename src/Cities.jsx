// Міста й села: список-закладки біля карти, мітки на карті, сторінка міста з жителями й вікно жителя.
// Дані — у citiesData.js і в папці lands, картинки — у src/assets/cities/<місто>/.
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { CITY_UI } from './citiesData'
import { cityImg, cityView } from './cityImgs'
import { useDialog } from './useDialog'
import { ModalTools } from './modalView'
import { MAP_W } from './mapSprites'
import { reduced } from './fxKit'
import mapImg from './assets/map/nine-suns-base.webp'
import './cities.css'

// Вимпели з гербами: золоте дерево (типовий) і сонце з дев’ятьма променями, один з яких погас
const RAYS = Array.from({ length: 9 }, (_, i) => i * 40)
function SunPennant({ className }) {
  return (
    <svg className={`c-pennant ${className}`} viewBox="0 0 120 190" aria-hidden="true">
      <path d="M6 4h108v140l-54 42L6 144z" fill="#5c121c" stroke="#c99a3c" strokeWidth="5" strokeLinejoin="round" />
      <path d="M14 12h92v128l-46 36-46-36z" fill="none" stroke="#c99a3c" strokeOpacity=".45" strokeWidth="1.5" />
      <g transform="translate(60 76)">
        {RAYS.map((a) => (
          <path key={a} d={a ? 'M-7.5 22 0 41 7.5 22z' : 'M-7.5 22 0 70 7.5 22z'} transform={`rotate(${a})`} fill={a === 240 ? '#1c0a10' : '#f0cd7c'} stroke={a === 240 ? '#c99a3c' : 'none'} strokeOpacity=".5" />
        ))}
        <circle r="19" fill="#5c121c" stroke="#f0cd7c" strokeWidth="4.5" />
        <circle r="10" fill="none" stroke="#e8c069" strokeWidth="1.6" />
        <path d="M0-14 3.4-3.4 14 0 3.4 3.4 0 14-3.4 3.4-14 0-3.4-3.4z" fill="#f0cd7c" />
      </g>
    </svg>
  )
}

// Герби земель: прості золоті знаки на вимпелі кольору землі. Ключ — російська назва землі (вона й на карті).
const RAY = Array.from({ length: 12 }, (_, i) => i * 30)
const EMBLEM = {
  Эльдран: <path fillRule="evenodd" d="M24 3C11 11 7 24 12 35c3 6 8 8 12 10 4-2 9-4 12-10C41 24 37 11 24 3zm-1 13h2v7l6-5v3l-6 5v5l5-4v3l-5 4v7h-2v-7l-5-4v-3l5 4v-5l-6-5v-3l6 5z" />,
  Истрен: <path d="M24 2l10 14h-6l9 11h-7l9 12H26v6h-4v-6H9l9-12h-7l9-11h-6z" />,
  Хальвик: <path fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" d="M24 4v40M6.7 14l34.6 20M41.3 14 6.7 34M24 12l-5-5M24 12l5-5M24 36l-5 5M24 36l5 5M13 18l-7 1M13 18l-1-7M35 30l7-1M35 30l1 7M35 18l7 1M35 18l1-7M13 30l-7-1M13 30l-1 7" />,
  Нордхейм: <path d="M8 6h25l8 7-8 7H8zM19 22h9v22l-4.5 3-4.5-3z" />,
  'Великий Талмор': <path d="M7 35 4 13l11 9 9-15 9 15 11-9-3 22zM7 38h34v6H7z" />,
  Бельвар: <path d="M22.5 46V22h3v24zM24 2c4 5 4 9 0 14-4-5-4-9 0-14zM12 10c6 1 9 4 10 10-6-1-9-4-10-10zm24 0c-6 1-9 4-10 10 6-1 9-4 10-10zM10 20c7 1 11 4 12 10-7-1-11-4-12-10zm28 0c-7 1-11 4-12 10 7-1 11-4 12-10zM11 31c6 1 10 3 11 9-6-1-10-3-11-9zm26 0c-6 1-10 3-11 9 6-1 10-3 11-9z" />,
  Тирвен: <path d="M22 3h3v23h-3zM27 6c8 4 11 11 11 19H27zM20 9c-7 4-10 9-10 16h10zM4 29h40c-2 8-7 13-13 13H17C11 42 6 37 4 29z" />,
  Равенмор: <path fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" d="M24 45V31c-8-1-13-8-13-22M12 18 5 13M15 25l-9-1M24 31c8-1 13-8 13-22M36 18l7-5M33 25l9-1" />,
  Норвейл: <path d="M24 4c6 8 7 16 0 25-7-9-6-17 0-25zM7 13c10 1 15 7 16 17C13 29 7 23 7 13zm34 0c-10 1-15 7-16 17 10-1 16-7 16-17zM3 34c10-3 32-3 42 0-7 7-35 7-42 0z" />,
  Эстран: <path fillRule="evenodd" d="M24 2a10 10 0 0 1 3 19.500V29h7v5h-7v3h7v5h-7v4h-6V21.500A10 10 0 0 1 24 2zm0 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10z" />,
  Дракенгард: <path fillRule="evenodd" d="M25 2c2 9 13 14 13 28a14 14 0 0 1-28 0c0-7 4-11 6-16 3 3 4 6 4 9 4-6 6-12 5-21zm-1 27c-3 4-5 6-5 10a5 5 0 0 0 10 0c0-4-3-6-5-10z" />,
  'Червонская земля': (
    <>
      <circle cx="24" cy="24" r="9.5" />
      {RAY.map((a) => (
        <path key={a} d={a % 60 ? 'M21.5 11h5L24 5z' : 'M21 11h6L24 1z'} transform={`rotate(${a} 24 24)`} />
      ))}
    </>
  ),
  Вестмар: <path fillRule="evenodd" d="M24 2a6 6 0 0 1 2 11.700V18h8v4h-8v18c6-1 11-5 12-11l-4 1 6-10 5 11-4-1c-1 9-8 15-17 16C15 45 8 39 7 30l-4 1 5-11 6 10-4-1c1 6 6 10 12 11V22h-8v-4h8v-4.300A6 6 0 0 1 24 2zm0 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />,
  'Орденские пределы': <path d="M24 1l5.5 17.500L47 24l-17.5 5.500L24 47l-5.5-17.500L1 24l17.5-5.500zM10 10l7 4-3 3zM38 10l-4 7-3-3zM10 38l4-7 3 3zM38 38l-7-4 3-3z" />,
  Арденор: <path d="M31 5a20 20 0 1 0 9 31A16.5 16.5 0 1 1 31 5zM36 15l2.3 5.7 6.2.400-4.7 4 1.5 6-5.3-3.3-5.3 3.3 1.5-6-4.7-4 6.2-.400z" />,
  Кадар: <path fillRule="evenodd" d="M17 7h14v8h6v9h6v9h4v11H1V33h4v-9h6v-9h6zm4 25v12h6V32z" />,
  Салмарра: (
    <>
      <circle cx="24" cy="24" r="12" fill="none" stroke="currentColor" strokeWidth="4" />
      <circle cx="24" cy="24" r="4" />
      <path stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" d="M24 3v42M3 24h42M9 9l30 30M39 9 9 39" />
    </>
  ),
}

// Вимпел: у Тінеліса й Равенграда свої герби, решта міст і самі країни мають прапор кольору своєї землі (land + tone)
export function Pennant({ crest, city, land = city?.dot ? city.ru.land : null, tone = city?.tone, className = '' }) {
  if (crest === 'sun') return <SunPennant className={className} />
  if (land)
    return (
      <svg className={`c-pennant ${className}`} viewBox="0 0 120 190" aria-hidden="true">
        <path d="M6 4h108v140l-54 42L6 144z" fill={`color-mix(in srgb, ${tone} 34%, #120c1c)`} stroke="#c99a3c" strokeWidth="5" strokeLinejoin="round" />
        <path d="M14 12h92v128l-46 36-46-36z" fill="none" stroke="#c99a3c" strokeOpacity=".45" strokeWidth="1.5" />
        <g transform="translate(22 42) scale(1.58)" fill="#f0cd7c" color="#f0cd7c">
          {EMBLEM[land]}
        </g>
      </svg>
    )
  return (
    <svg className={`c-pennant ${className}`} viewBox="0 0 120 190" aria-hidden="true">
      <path d="M6 4h108v140l-54 42L6 144z" fill="#131f3d" stroke="#c99a3c" strokeWidth="5" strokeLinejoin="round" />
      <path d="M14 12h92v128l-46 36-46-36z" fill="none" stroke="#c99a3c" strokeOpacity=".45" strokeWidth="1.5" />
      <g fill="none" stroke="#e8c069" strokeLinecap="round" strokeLinejoin="round">
        <path d="M60 140V78" strokeWidth="7" />
        <path d="M60 104C48 98 40 88 37 72M60 98c12-6 20-15 23-30M60 86c-6-10-8-22-6-36M60 84c6-9 9-20 8-32M37 72c-6-3-10-8-11-15M83 68c6-3 10-8 12-15M60 140c-8 2-14 6-18 11M60 140c8 2 14 6 18 11M60 140v14" strokeWidth="3.6" />
      </g>
      <g fill="#f0cd7c">
        {[[26, 54], [36, 60], [31, 44], [43, 48], [48, 38], [55, 46], [60, 32], [68, 44], [74, 37], [80, 50], [88, 44], [95, 52], [90, 60], [44, 62], [77, 62], [62, 56], [22, 64], [98, 63]].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx="5" ry="3.6" transform={`rotate(${(i * 47) % 180} ${x} ${y})`} />
        ))}
      </g>
    </svg>
  )
}

// Мітка міста на карті: x, y — у точках картинки карти (W × H).
// Самі міста вже намальовані на карті, тож мітка — це лише кільце навколо намальованої крапки й підпис при наведенні.
export function CityPin({ city, l, hot, lit, onOpen, onHot, W, H }) {
  const c = city[l]
  return (
    <button
      type="button"
      className={`c-dot${city.cap ? ' cap' : ''}${hot ? ' hot' : ''}${lit ? ' lit' : ''}${city.map.x > W * 0.86 ? ' left' : ''}${city.map.y < H * 0.12 ? ' low' : ''}`}
      style={{ left: `${(city.map.x / W) * 100}%`, top: `${(city.map.y / H) * 100}%`, '--tone': city.tone || '#d9a441', '--dl': `${-((city.map.x * 7 + city.map.y * 3) % 40) / 10}s` }}
      onClick={(e) => {
        e.stopPropagation()
        onOpen(city.id)
      }}
      onPointerEnter={() => onHot(city.id)}
      onPointerLeave={() => onHot(null)}
      onFocus={() => onHot(city.id)}
      onBlur={() => onHot(null)}
      aria-label={`${CITY_UI[l].open}: ${c.name}`}
    >
      <i aria-hidden="true" />
      <span className="c-dot-l">
        {c.name}
        <small>{c.kind}</small>
      </span>
    </button>
  )
}

// Меню «Міста й села»: країни — закладки з прапорами, у відкритій країні — її міста, столиця перша. Є пошук.
// land — відкрита країна (російська назва землі), onLand міняє її й веде карту до цієї землі.
const GLYPH = (c) => (c.cap ? '♛' : c.type === 'city' ? '🏰' : '🏘')
const low = (x) => x.toLowerCase()
export function CityRail({ cities, l, hot, land, onLand, onOpen, onHot }) {
  const T = CITY_UI[l]
  const [q, setQ] = useState('')
  const box = useRef(null)
  const lands = useMemo(() => {
    const m = new Map()
    for (const c of cities) m.set(c.ru.land, [...(m.get(c.ru.land) || []), c])
    return [...m.entries()]
      .map(([id, all]) => {
        const list = [...all].sort((a, b) => !!b.cap - !!a.cap)
        return { id, list, name: list[0][l].land, tone: list[0].tone || '#d9a441' }
      })
      .sort((a, b) => a.name.localeCompare(b.name, l))
  }, [cities, l])
  const w = low(q.trim())
  const found = w ? cities.map((c) => ({ c, who: c.people.filter((p) => low(`${p.uk.name} ${p.ru.name}`).includes(w)) })).filter(({ c, who }) => who.length || low(`${c.uk.name} ${c.ru.name} ${c[l].land}`).includes(w)) : null

  // відкрили країну: щоб її міста не лишилися за краєм меню
  useEffect(() => {
    const el = box.current
    const on = land && el?.querySelector('.c-land.on')
    if (!on || el.scrollHeight <= el.clientHeight + 1) return
    const k = el.getBoundingClientRect().height / el.offsetHeight || 1
    const a = on.getBoundingClientRect()
    const b = el.getBoundingClientRect()
    const dy = a.top < b.top || a.height > b.height ? a.top - b.top - 6 : Math.max(0, a.bottom - b.bottom + 10)
    if (dy) el.scrollBy({ top: dy / k, behavior: reduced() ? 'auto' : 'smooth' })
  }, [land])

  const row = (city, tone, who) => (
    <button
      key={city.id}
      className={`c-row${hot === city.id ? ' hot' : ''}${city.cap ? ' cap' : ''}`}
      style={{ '--tone': tone }}
      onClick={() => onOpen(city.id)}
      onPointerEnter={() => onHot(city.id)}
      onPointerLeave={() => onHot(null)}
      onFocus={() => onHot(city.id)}
      onBlur={() => onHot(null)}
    >
      {city.dot ? <i aria-hidden="true">{GLYPH(city)}</i> : <Pennant crest={city.crest} />}
      <span>
        {city[l].name}
        <small>{who?.length ? who.map((p) => p[l].name).slice(0, 2).join(', ') : city[l].kind}</small>
      </span>
    </button>
  )
  return (
    <nav className="c-rail" aria-label={T.title}>
      <h4>{T.title}</h4>
      <input className="c-find" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.find} aria-label={T.find} />
      <div className="c-railbox" ref={box}>
        {found ? (
          found.length ? <div className="c-rows">{found.map(({ c, who }) => row(c, c.tone || '#d9a441', who))}</div> : <p className="c-none">{T.none}</p>
        ) : (
          lands.map(({ id, list, name, tone }) => {
            const on = land === id
            return (
              <section key={id} className={`c-land${on ? ' on' : ''}`} style={{ '--tone': tone }}>
                <button className="c-tab" aria-expanded={on} onClick={() => onLand(on ? null : id)}>
                  <Pennant land={id} tone={tone} />
                  <span>
                    <b>{name}</b>
                    {list[0].cap && <small>♛ {list[0][l].name}</small>}
                    <small>{T.towns(list.length)}</small>
                  </span>
                </button>
                {on && <div className="c-rows">{list.map((c) => row(c, tone))}</div>}
              </section>
            )
          })
        )}
      </div>
      <p>{T.more}</p>
    </nav>
  )
}

// Обличчя жителя; поки картинки немає, показуємо першу літеру імені на кольорі землі
export function Who({ city, p, l, size, ...rest }) {
  const src = cityImg(city.id, p.id, size)
  if (src) return <img src={src} alt="" loading="lazy" {...rest} />
  return (
    <span className="c-noimg" style={{ '--tone': city.tone || '#d9a441' }} aria-hidden="true">
      {p[l].name.replace(/[«"]/g, '')[0]}
    </span>
  )
}

const ZOOM = 1.7 // краєвид міста без власної картинки: збільшений шматок карти
const LEAVES = Array.from({ length: 12 }, (_, i) => ({ '--x': `${(i * 37 + 9) % 100}%`, '--d': `${7 + ((i * 5) % 7)}s`, '--o': `${-((i * 13) % 12)}s`, '--s': `${8 + ((i * 7) % 8)}px`, '--w': `${40 + ((i * 23) % 70)}px` }))

// Сторінка міста
export function CityWindow({ city, l, onClose, onPerson }) {
  const ref = useRef(null)
  useDialog(ref, true)
  const T = CITY_UI[l]
  const c = city[l]
  const view = cityView(city.id)
  return (
    <motion.div className="w-backdrop top" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        ref={ref}
        tabIndex={-1}
        className="w-modal c-modal"
        role="dialog"
        aria-modal="true"
        aria-label={c.name}
        initial={{ opacity: 0, y: 40, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ duration: 0.38, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="g-close" onClick={onClose} aria-label={T.close}>✕</button>
        <ModalTools />
        <div className="w-scroll c-scroll">
          <header className="c-hero">
            {view ? (
              <img className="c-view" src={view} alt="" />
            ) : (
              <span className="c-view c-mapview" aria-hidden="true">
                <img src={mapImg} alt="" style={{ width: MAP_W * ZOOM, marginLeft: -city.map.x * ZOOM, marginTop: -city.map.y * ZOOM }} />
              </span>
            )}
            <span className={`c-leaves${city.type === 'city' ? ' sparks' : ''}`} aria-hidden="true">
              {LEAVES.map((s, i) => (
                <i key={i} style={s} />
              ))}
            </span>
            <Pennant crest={city.crest} city={city} className="big" />
            <div className="c-hero-t">
              <h3>{c.name}</h3>
              <p>{c.tag}</p>
              <span className="c-chips">
                <i>{c.kind}</i>
                <i>{c.land}</i>
                <i>{T.count(city.people.length)}</i>
              </span>
            </div>
          </header>

          <div className="c-about">
            <div className="c-text">
              {c.intro.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              {c.rumors?.length > 0 && (
                <>
                  <h5>{city.type === 'city' ? T.rumorsCity : T.rumors}</h5>
                  <ul className="c-rumors">
                    {c.rumors.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <dl className="c-facts">
              {c.facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <h2 className="w-h">{T.people}</h2>
          <p className="w-tag">{T.peopleHint}</p>
          <div className="c-people">
            {city.people.map((p, i) => (
              <motion.button
                key={p.id}
                className="c-card"
                onClick={() => onPerson(p.id)}
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '80px' }}
                transition={{ duration: 0.45, delay: (i % 4) * 0.07, ease: 'easeOut' }}
              >
                <Who city={city} p={p} l={l} size="m" />
                <span>
                  <b>{p[l].name}</b>
                  <small>{p[l].role}</small>
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

// Вікно жителя: великий портрет, історія, стрілки до сусідніх
export function PersonWindow({ city, id, l, onClose, onGo }) {
  const ref = useRef(null)
  useDialog(ref, true)
  const T = CITY_UI[l]
  const i = city.people.findIndex((p) => p.id === id)
  const n = city.people.length
  const p = city.people[i]
  const to = (d) => onGo(city.people[(i + d + n) % n].id)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') to(1)
      if (e.key === 'ArrowLeft') to(-1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })
  if (!p) return null
  const c = p[l]
  return (
    <motion.div className="w-backdrop top" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        ref={ref}
        tabIndex={-1}
        className="c-who"
        role="dialog"
        aria-modal="true"
        aria-label={c.name}
        initial={{ opacity: 0, y: 30, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.97 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="g-close" onClick={onClose} aria-label={T.close}>✕</button>
        <ModalTools />
        <figure className="c-who-pic">
          <motion.span key={p.id} className="c-who-in" initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
            <Who city={city} p={p} l={l} />
          </motion.span>
        </figure>
        <div className="c-who-t">
          <p className="c-who-city">{city[l].name}</p>
          <h3>{c.name}</h3>
          <p className="g-role">{c.role}</p>
          {p.race && (
            <p className="c-race">
              {T.race}: {p.race.url ? <a href={p.race.url} target="_blank" rel="noreferrer">{p.race[l]} ↗</a> : <b>{p.race[l]}</b>}
            </p>
          )}
          <blockquote>{c.quote}</blockquote>
          {c.bio.map((b, k) => (
            <p key={k}>{b}</p>
          ))}
          <h5>{T.help}</h5>
          <p>{c.help}</p>
          <div className="c-who-nav">
            <button onClick={() => to(-1)} aria-label={T.prev} title={T.prev}>‹</button>
            <span>{i + 1} / {n}</span>
            <button onClick={() => to(1)} aria-label={T.next} title={T.next}>›</button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

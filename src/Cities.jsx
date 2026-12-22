// Міста й села: список-закладки біля карти, мітки на карті, сторінка міста з жителями й вікно жителя.
// Дані — у citiesData.js, картинки — у src/assets/cities/<місто>/.
import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { CITY_UI } from './citiesData'
import { cityImg, cityView } from './cityImgs'
import { useDialog } from './useDialog'
import { ModalTools } from './modalView'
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

export function Pennant({ crest, className = '' }) {
  if (crest === 'sun') return <SunPennant className={className} />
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

const VILLAGE = (
  <>
    <g stroke="#3a2413" strokeWidth="2" strokeLinejoin="round">
      <path d="M9 40V26h14v14z" fill="#e9d9b4" />
      <path d="M5 27 16 15l11 12z" fill="#b5562f" />
      <path d="M42 40V28h13v12z" fill="#e9d9b4" />
      <path d="M38 29 48.5 18 59 29z" fill="#a84a28" />
      <path d="M24 40V20h17v20z" fill="#f3e6c6" />
      <path d="M20 21 32.5 5 45 21z" fill="#cd6a38" />
      <path d="M29.5 40v-9h6v9z" fill="#5a3820" />
    </g>
    <path d="M30 24h5v4h-5zM13 30h5v4h-5zM46 32h5v4h-5z" fill="#ffd877" />
  </>
)
const CASTLE = (
  <>
    <g stroke="#2c2220" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M24 30V12h16v18z" fill="#cfc5b4" />
      <path d="M22 13 32 0l10 13z" fill="#7d1f2a" />
      <path d="M12 42V27h40v15z" fill="#bdb2a1" />
      <path d="M12 27v-4h5v4h5v-4h5v4h10v-4h5v4h5v-4h5v4z" fill="#bdb2a1" />
      <path d="M4 42V21h12v21zM48 42V21h12v21z" fill="#d8cebd" />
      <path d="M2 22 10 9l8 13zM46 22l8-13 8 13z" fill="#942533" />
      <path d="M27 42v-7a5 5 0 0 1 10 0v7z" fill="#4a2f20" />
    </g>
    <path d="M30 17h4v6h-4zM8 27h4v5H8zM52 27h4v5h-4z" fill="#ffc766" />
  </>
)

// Мітка міста на карті: x, y — у точках картинки карти (W × H)
export function CityPin({ city, l, hot, onOpen, onHot, W, H }) {
  const c = city[l]
  return (
    <button
      type="button"
      className={`c-pin${hot ? ' hot' : ''}`}
      style={{ left: `${(city.map.x / W) * 100}%`, top: `${(city.map.y / H) * 100}%` }}
      onClick={(e) => {
        e.stopPropagation()
        onOpen(city.id)
      }}
      onPointerEnter={() => onHot(city.id)}
      onPointerLeave={() => onHot(null)}
      onFocus={() => onHot(city.id)}
      onBlur={() => onHot(null)}
      aria-label={`${CITY_UI[l].open}: ${c.name}`}
      title={`${c.name} · ${c.kind}`}
    >
      <i className="c-pin-ring" aria-hidden="true" />
      <svg className="c-pin-ico" viewBox="0 0 64 44" aria-hidden="true">
        {city.type === 'city' ? CASTLE : VILLAGE}
      </svg>
      <b className="c-pin-dot" aria-hidden="true" />
      <span className="c-pin-l">{c.name}</span>
    </button>
  )
}

// Закладки «Міста й села» збоку карти
export function CityRail({ cities, l, hot, onOpen, onHot }) {
  const T = CITY_UI[l]
  return (
    <nav className="c-rail" aria-label={T.title}>
      <h4>{T.title}</h4>
      <ul>
        {cities.map((city) => {
          const c = city[l]
          return (
            <li key={city.id}>
              <button className={`c-tab${city.crest === 'sun' ? ' crimson' : ''}${hot === city.id ? ' hot' : ''}`} onClick={() => onOpen(city.id)} onPointerEnter={() => onHot(city.id)} onPointerLeave={() => onHot(null)} onFocus={() => onHot(city.id)} onBlur={() => onHot(null)}>
                <Pennant crest={city.crest} />
                <span>
                  <b>{c.name}</b>
                  <small>{c.kind} · {c.land}</small>
                  <span className="c-faces" aria-hidden="true">
                    {city.people.slice(0, 4).map((p) => (
                      <img key={p.id} src={cityImg(city.id, p.id, 't')} alt="" loading="lazy" />
                    ))}
                    {city.people.length > 4 && <em>+{city.people.length - 4}</em>}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p>{T.more}</p>
    </nav>
  )
}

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
            {view && <img className="c-view" src={view} alt="" />}
            <span className={`c-leaves${city.type === 'city' ? ' sparks' : ''}`} aria-hidden="true">
              {LEAVES.map((s, i) => (
                <i key={i} style={s} />
              ))}
            </span>
            <Pennant crest={city.crest} className="big" />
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
                <img src={cityImg(city.id, p.id, 'm')} alt="" loading="lazy" />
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
          <motion.img key={p.id} src={cityImg(city.id, p.id)} alt={c.name} initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }} />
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

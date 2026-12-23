// Аукціон: завіса, постамент і молоток. Кнопок лише дві — «Старт» і «Наступний лот»; ставки гравці називають уголос.
// Шанси рідкості приховані й лежать в auctionLogic.js.
import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useDialog } from './useDialog'
import { ModalTools } from './modalView'
import { clamp, glowSprite, reduced } from './fxKit'
import { snd, money } from './casinoKit'
import { LOTS, makeAuction } from './auctionLogic'
import { ArmorStats, dmgLine, GODS, itemImg, SX, WeaponStats } from './Showcase'
import { wx } from './weaponsData'
import { Gavel } from './AuctionBanner'

const T = {
  uk: {
    title: 'Аукціон', hall: 'Зала «Останній молоток»', wait: 'Лоти під замком. Коли всі сіли — починай.', start: 'Старт', next: 'Наступний лот', end: 'Закрити аукціон', close: 'Закрити', lot: (n) => `Лот ${n} з ${LOTS}`, main: 'Головний лот', price: 'Стартова ціна', gp: 'зм', sold: 'Продано!', done: 'Аукціон закрито', doneSub: 'Усі лоти розійшлися. Нова партія вже їде.', kinds: { artifacts: 'Артефакт', weapons: 'Зброя', armor: 'Броня' }, back: 'До поточного лота', backEnd: 'Назад до зали', of: 'Річ божества', hush: 'Тихо в залі…',
  },
  ru: {
    title: 'Аукцион', hall: 'Зал «Последний молоток»', wait: 'Лоты под замком. Когда все сели — начинай.', start: 'Старт', next: 'Следующий лот', end: 'Закрыть аукцион', close: 'Закрыть', lot: (n) => `Лот ${n} из ${LOTS}`, main: 'Главный лот', price: 'Стартовая цена', gp: 'зм', sold: 'Продано!', done: 'Аукцион закрыт', doneSub: 'Все лоты разошлись. Новая партия уже едет.', kinds: { artifacts: 'Артефакт', weapons: 'Оружие', armor: 'Броня' }, back: 'К текущему лоту', backEnd: 'Назад в зал', of: 'Вещь божества', hush: 'Тише в зале…',
  },
}
const LADDER = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic']
const COLOR = { common: [174, 180, 188], uncommon: [79, 191, 106], rare: [74, 144, 255], epic: [166, 92, 240], legendary: [255, 190, 60], mythic: [255, 95, 168] }
const COUNT = { common: 14, uncommon: 26, rare: 44, epic: 70, legendary: 110, mythic: 170 }

// Аукціон живе, поки відкрита сторінка: вікно можна закрити й повернутися до того самого лота
let saved = { phase: 'idle', lots: [], i: 0 }

// Іскри, промені й золотий дощ за постаментом
function Fx({ rarity, burst }) {
  const ref = useRef(null)
  const st = useRef({ parts: [], t0: 0, kind: null })
  useEffect(() => {
    const el = ref.current
    const x = el.getContext('2d')
    const S = st.current
    let raf = 0
    let prev = performance.now()
    let w = 0
    let h = 0
    const sprites = {}
    const sprite = (k) => (sprites[k] ||= glowSprite([[0, 'rgba(255,255,255,1)'], [0.25, `rgba(${COLOR[k].join()},.9)`], [1, `rgba(${COLOR[k].join()},0)`]]))
    const frame = (now) => {
      const dt = Math.min(0.05, (now - prev) / 1000)
      prev = now
      if (el.clientWidth !== w || el.clientHeight !== h) {
        w = el.clientWidth
        h = el.clientHeight
        const d = Math.min(2, window.devicePixelRatio || 1)
        el.width = Math.round(w * d)
        el.height = Math.round(h * d)
        x.setTransform(d, 0, 0, d, 0, 0)
      }
      x.clearRect(0, 0, w, h)
      const cx = w / 2
      const cy = h * 0.46
      if (S.kind) {
        const t = (now - S.t0) / 1000
        const lv = LADDER.indexOf(S.kind)
        const c = COLOR[S.kind].join()
        x.globalCompositeOperation = 'lighter'
        // промені
        if (lv >= 2) {
          const n = 10 + lv * 2
          const R = Math.hypot(w, h) * 0.6
          const a = clamp(t * 1.6) * (0.05 + lv * 0.022) * (0.86 + 0.14 * Math.sin(t * 1.7))
          for (let i = 0; i < n; i++) {
            const an = (i / n) * Math.PI * 2 + t * (i % 2 ? 0.07 : 0.045)
            const wd = 0.05 + 0.045 * Math.sin(i * 2.3 + t * 0.6)
            const g = x.createRadialGradient(cx, cy, 20, cx, cy, R)
            g.addColorStop(0, `rgba(${S.kind === 'mythic' && i % 3 === 0 ? '255,214,120' : c},${a * 1.7})`)
            g.addColorStop(1, `rgba(${c},0)`)
            x.fillStyle = g
            x.beginPath()
            x.moveTo(cx, cy)
            x.lineTo(cx + Math.cos(an - wd) * R, cy + Math.sin(an - wd) * R)
            x.lineTo(cx + Math.cos(an + wd) * R, cy + Math.sin(an + wd) * R)
            x.fill()
          }
        }
        // ударна хвиля
        for (let i = 0; i <= (lv >= 4 ? 2 : lv >= 1 ? 1 : 0); i++) {
          const k = clamp((t - i * 0.16) / 0.9)
          if (k > 0 && k < 1) {
            x.strokeStyle = `rgba(${c},${(1 - k) ** 1.6 * 0.8})`
            x.lineWidth = (1 - k) * 14 + 1
            x.beginPath()
            x.arc(cx, cy, 40 + (1 - (1 - k) ** 3) * Math.max(w, h) * 0.55, 0, 7)
            x.stroke()
          }
        }
        // золотий дощ для найрідкісніших
        if (lv >= 4 && t < (lv === 5 ? 9 : 5) && Math.random() < (lv === 5 ? 0.6 : 0.3)) S.parts.push({ x: Math.random() * w, y: -10, vx: (Math.random() - 0.5) * 30, vy: 60 + Math.random() * 90, g: 14, t: 0, life: 4, s: 3 + Math.random() * 6, k: Math.random() < 0.6 ? 'legendary' : S.kind })
      }
      S.parts = S.parts.filter((p) => p.t < p.life && p.y < h + 20)
      for (const p of S.parts) {
        p.t += dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += p.g * dt
        p.vx *= 1 - dt * 0.9
        x.globalAlpha = clamp((1 - p.t / p.life) * 1.6) * (0.75 + 0.25 * Math.sin(p.t * 20 + p.s))
        x.drawImage(sprite(p.k), p.x - p.s, p.y - p.s, p.s * 2, p.s * 2)
      }
      x.globalAlpha = 1
      x.globalCompositeOperation = 'source-over'
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])
  useEffect(() => {
    const S = st.current
    S.kind = rarity
    S.t0 = performance.now()
    if (!rarity || reduced()) return
    const el = ref.current
    const [w, h] = [el.clientWidth, el.clientHeight]
    for (let i = 0; i < COUNT[rarity]; i++) {
      const a = Math.random() * Math.PI * 2
      const v = 60 + Math.random() * (180 + LADDER.indexOf(rarity) * 60)
      S.parts.push({ x: w / 2, y: h * 0.46, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 120, t: 0, life: 0.9 + Math.random() * 1.3, s: 3 + Math.random() * 9, k: rarity === 'mythic' && i % 3 === 0 ? 'legendary' : rarity })
    }
  }, [rarity, burst])
  return <canvas ref={ref} className="au-fx" aria-hidden="true" />
}

function Lot({ lot, l }) {
  const t = T[l]
  const { item: it, kind, rarity, price } = lot
  const d = it[l]
  return (
    <div className={`au-info s-rar rar-${rarity}`}>
      <p className="au-kind">
        {t.kinds[kind]} · {SX[l].rar[rarity].toLowerCase()}
      </p>
      <h3>{d.name}</h3>
      <p className="au-price">
        {t.price}: <b>{money(price)}</b> {t.gp}
      </p>
      {dmgLine(it, l) && <p className="s-dmg">{dmgLine(it, l)}</p>}
      <WeaponStats it={it} l={l} />
      <ArmorStats it={it} l={l} />
      {it.god && (
        <p className="au-god">
          {GODS[it.god].symbol} {t.of}: <b>{GODS[it.god].name}</b>
        </p>
      )}
      {d.flavor && <p className="s-flavor">{d.flavor}</p>}
      {d.desc && <p>{d.desc}</p>}
      {d.props?.map(([n, x]) => (
        <p key={n}>
          <strong className="s-prop">{n}.</strong> {x}
        </p>
      ))}
      {d.story && (
        <p>
          <strong className="s-prop">{wx[l].story}.</strong> {d.story}
        </p>
      )}
    </div>
  )
}

const Pic = ({ lot }) => {
  const src = itemImg(lot.kind, lot.item)
  return (
    <>
      <span className="g-sym">{lot.item.symbol}</span>
      {src && <img src={src} alt="" decoding="async" />}
    </>
  )
}

export default function AuctionWindow({ l, onClose }) {
  const t = T[l]
  const [st, setSt] = useState(saved)
  const [glow, setGlow] = useState(null) // колір покривала, поки річ ще не відкрита
  const [view, setView] = useState(null) // перегляд уже проданого лота
  const [bang, setBang] = useState(0) // удар молотка
  const [sold, setSold] = useState(false)
  const box = useRef(null)
  const info = useRef(null)
  const timers = useRef([])
  useDialog(box, true)

  const put = (v) => {
    saved = v
    setSt(v)
  }
  const later = (fn, ms) => timers.current.push(setTimeout(fn, reduced() ? Math.min(ms, 40) : ms))

  // Покривало розгоряється кольорами від звичайного до справжньої рідкості, тоді спадає
  const unveil = useCallback((lots, i) => {
    const top = LADDER.indexOf(lots[i].rarity)
    put({ phase: 'cover', lots, i })
    setGlow('common')
    for (let k = 0; k <= top; k++)
      later(() => {
        setGlow(LADDER[k])
        snd.shine()
      }, 520 + k * 330)
    later(() => {
      put({ phase: 'show', lots, i })
      setGlow(null)
      if (info.current) info.current.scrollTop = 0
      if (top >= 4) {
        snd.big()
        snd.boom()
      } else if (top >= 2) snd.win()
      else snd.chip()
    }, 520 + top * 330 + 620)
  }, [])

  // Вікно закрили посеред відкриття лота — після повернення він уже відкритий
  useEffect(() => {
    if (saved.phase === 'cover') put({ ...saved, phase: 'show' })
    const list = timers.current
    return () => list.forEach(clearTimeout)
  }, [])

  const hit = () => {
    setBang((n) => n + 1)
    later(snd.gavel, 170)
  }
  const start = () => {
    hit()
    setView(null)
    const lots = makeAuction()
    put({ phase: 'open', lots, i: 0 })
    later(() => unveil(lots, 0), 1250)
  }
  const next = () => {
    if (st.phase !== 'show' || sold) return
    hit()
    setView(null)
    setSold(true)
    later(() => {
      setSold(false)
      if (st.i + 1 < st.lots.length) unveil(st.lots, st.i + 1)
      else {
        put({ ...st, phase: 'closed' })
        snd.big()
      }
    }, 1050)
  }

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const { phase, lots, i } = st
  const over = phase === 'closed'
  const idle = phase === 'idle' || (over && view == null) // завіса опущена
  const cur = lots[view ?? i]
  const shown = !idle && (phase === 'show' || over) && cur
  const last = i === LOTS - 1
  const opened = over ? lots.length : phase === 'show' ? i + 1 : i
  const tint = shown ? cur.rarity : glow

  return (
    <motion.div className="g-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        ref={box}
        tabIndex={-1}
        className={`g-modal au-modal${tint ? ` rar-${tint}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={t.title}
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="g-close" onClick={onClose} aria-label={t.close}>
          ✕
        </button>
        <ModalTools />
        <div className="au-body">
          <div className={`au-stage${idle ? '' : ' live'}${shown ? ' lit' : ''}`}>
            <span className="au-spot l" aria-hidden="true" />
            <span className="au-spot r" aria-hidden="true" />
            <Fx rarity={shown ? cur.rarity : null} burst={shown ? cur.item.id : ''} />
            {!idle && (
              <p className="au-count">
                <b>{t.lot((view ?? i) + 1)}</b>
                {(view ?? i) === LOTS - 1 && <span>{t.main}</span>}
              </p>
            )}
            <div className="au-hold">
              <AnimatePresence mode="wait">
                {phase === 'cover' && (
                  <motion.div key={`c${i}`} className={`au-cover rar-${glow || 'common'}`} initial={{ opacity: 0, y: -60 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -140, rotate: 9, scale: 1.12, transition: { duration: 0.4, ease: 'easeIn' } }} transition={{ duration: 0.45, ease: 'easeOut' }}>
                    <svg viewBox="0 0 200 260" aria-hidden="true">
                      <defs>
                        <linearGradient id="au-cloth" x1="0" x2="1">
                          <stop offset="0" stopColor="#3a0a14" />
                          <stop offset=".22" stopColor="#8f1f33" />
                          <stop offset=".4" stopColor="#5a1020" />
                          <stop offset=".58" stopColor="#a02a40" />
                          <stop offset=".78" stopColor="#5a1020" />
                          <stop offset="1" stopColor="#30080f" />
                        </linearGradient>
                      </defs>
                      <path d="M100 14c34 0 52 20 58 58 7 50 12 110 30 168-14 10-24-4-36 4s-20 8-30-1-22-6-32 2-22 4-32-3-24 6-46-2c18-58 23-118 30-168 6-38 24-58 58-58z" fill="url(#au-cloth)" stroke="#e8bf62" strokeWidth="2.5" />
                      <path d="M74 40c-8 60-14 130-30 196M100 26c-2 70-2 140-2 214M128 42c8 62 14 128 28 194" fill="none" stroke="#1a0408" strokeOpacity=".5" strokeWidth="3" />
                      <text x="100" y="150" textAnchor="middle" className="au-q">?</text>
                    </svg>
                  </motion.div>
                )}
                {shown && (
                  <motion.figure
                    key={cur.item.id}
                    className={`au-card s-rar rar-${cur.rarity}${sold && view == null ? ' gone' : ''}`}
                    initial={{ opacity: 0, scale: 0.6, rotateY: -70 }}
                    animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                    exit={{ opacity: 0, y: 190, scale: 0.3, transition: { duration: 0.35, ease: 'easeIn' } }}
                    transition={{ type: 'spring', stiffness: 170, damping: 17 }}
                  >
                    <Pic lot={cur} />
                    <span className="au-gleam" aria-hidden="true" />
                    {sold && view == null && (
                      <motion.b className="au-sold" initial={{ opacity: 0, scale: 2.6, rotate: -26 }} animate={{ opacity: 1, scale: 1, rotate: -14 }} transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.18 }}>
                        {t.sold}
                      </motion.b>
                    )}
                  </motion.figure>
                )}
              </AnimatePresence>
            </div>
            <span className="au-stand" aria-hidden="true" />
            <span className="au-curt l" aria-hidden="true" />
            <span className="au-curt r" aria-hidden="true" />
            <span className="au-valance" aria-hidden="true" />
            <AnimatePresence>
              {idle && (
                <motion.div key={phase} className="au-title" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0, transition: { delay: over ? 0.7 : 0.1 } }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
                  <h3>{over ? t.done : t.title}</h3>
                  <p>{over ? t.doneSub : t.wait}</p>
                </motion.div>
              )}
            </AnimatePresence>
            <motion.span key={bang} className="au-gavel" aria-hidden="true" initial={{ rotate: 0 }} animate={bang ? { rotate: [0, 34, -46, -20, -46, 0] } : {}} transition={{ duration: 0.75, times: [0, 0.16, 0.26, 0.42, 0.54, 1] }}>
              <Gavel />
            </motion.span>
          </div>

          <aside className="au-side">
            <div className="au-scroll" ref={info}>
              {shown ? <Lot key={cur.item.id} lot={cur} l={l} /> : <p className="au-hush">{idle ? t.hall : t.hush}</p>}
            </div>
            <div className="au-go">
              {idle ? (
                <button className="k-go" onClick={start}>
                  {t.start}
                </button>
              ) : view != null ? (
                <button className="k-btn" onClick={() => setView(null)}>
                  {over ? t.backEnd : t.back}
                </button>
              ) : (
                <button className="k-go" disabled={phase !== 'show' || sold} onClick={next}>
                  {last ? t.end : t.next}
                </button>
              )}
            </div>
          </aside>

          <ol className="au-strip">
            {Array.from({ length: LOTS }, (_, k) => {
              const lot = k < opened ? lots[k] : null
              return (
                <li key={k} className={`${lot ? `rar-${lot.rarity} got` : ''}${!idle && k === (view ?? i) ? ' now' : ''}${k === LOTS - 1 ? ' main' : ''}`}>
                  {lot ? (
                    <button
                      onClick={() => setView(k === i && !over ? null : k)}
                      disabled={phase === 'cover' || phase === 'open'}
                      aria-label={`${t.lot(k + 1)}: ${lot.item[l].name}`}
                      title={lot.item[l].name}
                    >
                      <Pic lot={lot} />
                    </button>
                  ) : (
                    <span>{k + 1}</span>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
      </motion.div>
    </motion.div>
  )
}

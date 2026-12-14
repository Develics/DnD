import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useDialog } from './useDialog'
import './dicetray.css'

// Тексти цього вікна лежать тут, тому i18n.js міняти не треба
const TXT = {
  uk: {
    sub: 'Склади набір кубиків, додай модифікатор і кидай',
    set: 'Набір',
    setHint: 'Клікай на кубик, щоб додати ще один',
    clear: 'Скинути',
    clearAll: 'Скинути набір і модифікатор',
    mod: 'Модифікатор',
    modHint: 'додається до суми',
    less: 'Зменшити модифікатор',
    more: 'Збільшити модифікатор',
    roll: 'Кинути',
    again: 'Кинути ще раз',
    pick: 'Обери кубики',
    idle: 'Тут з’явиться результат кидка',
    total: 'Разом',
    add: 'Додати',
    del: 'Прибрати',
    max: 'Не більше 10 кубиків одного типу',
    load: 'Повернути цей набір',
    result: 'Результат',
  },
  ru: {
    sub: 'Собери набор кубиков, добавь модификатор и бросай',
    set: 'Набор',
    setHint: 'Кликай на кубик, чтобы добавить ещё один',
    clear: 'Сбросить',
    clearAll: 'Сбросить набор и модификатор',
    mod: 'Модификатор',
    modHint: 'прибавляется к сумме',
    less: 'Уменьшить модификатор',
    more: 'Увеличить модификатор',
    roll: 'Бросить',
    again: 'Бросить ещё раз',
    pick: 'Выбери кубики',
    idle: 'Здесь появится результат броска',
    total: 'Итого',
    add: 'Добавить',
    del: 'Убрать',
    max: 'Не больше 10 кубиков одного типа',
    load: 'Вернуть этот набор',
    result: 'Результат',
  },
}

const MAX_EACH = 10
const MOD_MIN = -20
const MOD_MAX = 30

// Усі кубики D&D. poly — контур у viewBox 100×100, lines — ребра, shade — світло й тінь на гранях,
// (cx, cy) — де стоїть число, plate — темна «пластинка» під числом там, де ребра сходяться.
const SHAPES = {
  4: {
    poly: '50,6 95,86 5,86',
    lines: 'M50 6V62M5 86L50 62L95 86',
    cx: 50,
    cy: 67,
    plate: 14,
    fs: 24,
    mcy: 66,
    shade: [
      ['50,6 5,86 50,62', '#fff', 0.12],
      ['50,6 95,86 50,62', '#000', 0.18],
      ['5,86 95,86 50,62', '#000', 0.08],
    ],
  },
  6: {
    poly: '50,6 90,28 90,72 50,94 10,72 10,28',
    lines: 'M10 28L50 50L90 28M50 50V94',
    cx: 50,
    cy: 50,
    plate: 17,
    fs: 28,
    shade: [
      ['50,6 90,28 50,50 10,28', '#fff', 0.14],
      ['50,50 90,28 90,72 50,94', '#000', 0.24],
      ['10,28 50,50 50,94 10,72', '#000', 0.06],
    ],
  },
  8: {
    poly: '50,4 92,50 50,96 8,50',
    lines: 'M50 27L71 50L50 73L29 50Z M50 4V27 M92 50H71 M50 96V73 M8 50H29',
    cx: 50,
    cy: 50,
    plate: 0,
    fs: 26,
    shade: [
      ['50,4 8,50 29,50 50,27', '#fff', 0.14],
      ['50,4 92,50 71,50 50,27', '#000', 0.1],
      ['50,96 92,50 71,50 50,73', '#000', 0.26],
      ['50,96 8,50 29,50 50,73', '#000', 0.08],
    ],
  },
  10: {
    poly: '50,4 92,42 50,96 8,42',
    lines: 'M8 42H92M50 4V42M8 42L50 62L92 42M50 62V96',
    cx: 50,
    cy: 52,
    plate: 15,
    fs: 24,
    shade: [
      ['50,4 8,42 50,42', '#fff', 0.14],
      ['50,4 92,42 50,42', '#000', 0.08],
      ['8,42 50,62 50,96', '#000', 0.06],
      ['92,42 50,62 50,96', '#000', 0.26],
    ],
  },
  12: {
    poly: '50,4 95,36 78,90 22,90 5,36',
    lines: 'M50 30L72 46L64 73L36 73L28 46Z M50 4V30 M95 36L72 46 M78 90L64 73 M22 90L36 73 M5 36L28 46',
    cx: 50,
    cy: 57,
    plate: 0,
    fs: 24,
    mcy: 54,
    shade: [
      ['50,4 5,36 28,46 50,30', '#fff', 0.14],
      ['50,4 95,36 72,46 50,30', '#000', 0.05],
      ['95,36 78,90 64,73 72,46', '#000', 0.2],
      ['78,90 22,90 36,73 64,73', '#000', 0.28],
      ['22,90 5,36 28,46 36,73', '#000', 0.04],
    ],
  },
  20: {
    poly: '50,4 90,27 90,73 50,96 10,73 10,27',
    lines: 'M50 24L77 68L23 68Z M50 4V24 M10 27L50 24L90 27 M90 27L77 68L90 73 M77 68L50 96L23 68 M23 68L10 73 M10 27L23 68',
    cx: 50,
    cy: 56,
    plate: 0,
    fs: 22,
    shade: [
      ['50,4 10,27 50,24', '#fff', 0.13],
      ['10,27 50,24 23,68', '#fff', 0.07],
      ['90,27 50,24 77,68', '#000', 0.12],
      ['90,27 77,68 90,73', '#000', 0.22],
      ['23,68 77,68 50,96', '#000', 0.16],
      ['77,68 90,73 50,96', '#000', 0.28],
    ],
  },
  100: { circle: true, ring: 33, cx: 50, cy: 50, plate: 0, fs: 22 },
}
const DICE = [4, 6, 8, 10, 12, 20, 100]

// Один кубик. mini — спрощений (для результату), tone — crit/fail підсвічує натуральні 20 і 1
function DieIcon({ sides, value, mini = false, tone = '' }) {
  const s = SHAPES[sides]
  const v = value ?? sides
  const big = String(v).length > 2
  const fs = mini ? (big ? 26 : 34) : big ? 20 : s.fs
  const y = (mini ? (s.mcy ?? 50) : s.cy) + fs * 0.35
  const face = tone === 'crit' ? 'url(#dt-hot)' : tone === 'fail' ? 'url(#dt-cold)' : 'url(#dt-face)'
  const edge = tone === 'fail' ? '#ff8a7a' : 'url(#dt-edge)'
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {s.circle ? (
        <circle cx="50" cy="50" r="44" fill={face} stroke={edge} strokeWidth="3" />
      ) : (
        <polygon points={s.poly} fill={face} stroke={edge} strokeWidth="3" strokeLinejoin="round" />
      )}
      {!mini && s.shade && (
        <g stroke="none">
          {s.shade.map(([p, c, o]) => (
            <polygon key={p} points={p} fill={c} fillOpacity={o} />
          ))}
        </g>
      )}
      {!mini && s.ring && <circle cx="50" cy="50" r={s.ring} fill="none" stroke="currentColor" strokeWidth="1.2" opacity=".55" />}
      {!mini && s.lines && <path d={s.lines} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" opacity=".6" />}
      {!mini && s.plate > 0 && <circle cx={s.cx} cy={s.cy} r={s.plate} fill="#150b27" />}
      <text x="50" y={y} textAnchor="middle" fontSize={fs} fill="currentColor">
        {v}
      </text>
    </svg>
  )
}

// Градієнти для всіх кубиків (малюються один раз)
function Defs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dt-face" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4a2a6e" />
          <stop offset="1" stopColor="#170c2a" />
        </linearGradient>
        <linearGradient id="dt-hot" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8a5f16" />
          <stop offset="1" stopColor="#3a2508" />
        </linearGradient>
        <linearGradient id="dt-cold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6e2630" />
          <stop offset="1" stopColor="#220b12" />
        </linearGradient>
        <linearGradient id="dt-edge" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6d58a" />
          <stop offset="1" stopColor="#a87a28" />
        </linearGradient>
      </defs>
    </svg>
  )
}

const rnd = (n) => Math.floor(Math.random() * n) + 1
const shuffle = (groups) => groups.map((g) => ({ sides: g.sides, vals: g.vals.map(() => rnd(g.sides)) }))
const sumOf = (groups) => groups.reduce((a, g) => a + g.vals.reduce((x, y) => x + y, 0), 0)
const clampMod = (n) => Math.min(MOD_MAX, Math.max(MOD_MIN, n))

// «2d6 + d20 + 3»
const fmt = (pool, mod) => {
  const parts = DICE.filter((s) => pool[s]).map((s) => `${pool[s] > 1 ? pool[s] : ''}d${s}`)
  let out = parts.join(' + ')
  if (mod) out += `${out ? ' ' : ''}${mod > 0 ? '+' : '−'} ${Math.abs(mod)}`
  return out
}

export default function DiceTray({ open, onClose }) {
  const { t, i18n } = useTranslation()
  const L = TXT[i18n.language === 'ru' ? 'ru' : 'uk']
  const [pool, setPool] = useState({}) // { 6: 2, 20: 1 } = 2d6 + d20
  const [mod, setMod] = useState(0)
  const [modTxt, setModTxt] = useState('0')
  const [view, setView] = useState(null) // { id, groups, mod, formula, rolling }
  const [hist, setHist] = useState([])
  const [shake, setShake] = useState(null)
  const timer = useRef(null)
  const dialogRef = useRef(null)
  const resultRef = useRef(null)
  useDialog(dialogRef, open)

  useEffect(() => () => clearInterval(timer.current), [])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  const count = DICE.reduce((a, s) => a + (pool[s] || 0), 0)
  const rolling = !!view?.rolling

  const add = (s) => {
    if ((pool[s] || 0) >= MAX_EACH) {
      setShake(`${s}-${Date.now()}`)
      return
    }
    setPool((p) => ({ ...p, [s]: (p[s] || 0) + 1 }))
  }
  const sub = (s) =>
    setPool((p) => {
      const q = { ...p }
      if (q[s] > 1) q[s] -= 1
      else delete q[s]
      return q
    })
  const setModNum = (n) => {
    const v = clampMod(n)
    setMod(v)
    setModTxt(String(v))
  }
  const clearAll = () => {
    setPool({})
    setModNum(0)
  }

  const roll = () => {
    if (rolling || !count) return
    const groups = DICE.filter((s) => pool[s]).map((s) => ({ sides: s, vals: Array.from({ length: pool[s] }, () => rnd(s)) }))
    const out = { id: Date.now(), groups, mod, formula: fmt(pool, mod), rolling: false }
    const snapshot = { pool: { ...pool }, mod }
    const finish = () => {
      setView(out)
      setHist((h) => [{ id: out.id, formula: out.formula, total: sumOf(groups) + mod, ...snapshot }, ...h].slice(0, 5))
    }
    // На телефоні результат лежить під кнопкою: підсуваємо його в поле зору
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (window.innerWidth <= 860)
      setTimeout(() => resultRef.current?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }), 80)
    if (calm) {
      finish()
      return
    }
    let i = 0
    setView({ ...out, groups: shuffle(groups), rolling: true })
    timer.current = setInterval(() => {
      if (++i >= 9) {
        clearInterval(timer.current)
        finish()
      } else {
        setView((v) => (v ? { ...v, groups: shuffle(groups) } : v))
      }
    }, 75)
  }

  const onModInput = (e) => {
    const s = e.target.value.replace(/[^\d-]/g, '')
    setModTxt(s)
    const n = parseInt(s, 10)
    setMod(Number.isNaN(n) ? 0 : clampMod(n))
  }

  // Enter кидає кубики, якщо фокус не на кнопці чи полі
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !/BUTTON|INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) roll()
  }

  const settled = view && !view.rolling
  const d20 = settled ? view.groups.filter((g) => g.sides === 20).flatMap((g) => g.vals) : []
  const verdict = d20.includes(20) ? 'crit' : d20.includes(1) ? 'fail' : ''
  const total = view ? sumOf(view.groups) + view.mod : 0

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="dt-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            className="dt-modal"
            role="dialog"
            aria-modal="true"
            aria-label={t('tray.title')}
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={onKeyDown}
          >
            <Defs />
            <button className="dt-close" onClick={onClose} aria-label={t('tray.close')}>
              ✕
            </button>
            <div className="dt-scroll">
              <h3>{t('tray.title')}</h3>
              <p className="dt-sub">{L.sub}</p>
              <div className="dt-orn" aria-hidden="true" />

              <div className="dt-grid">
                <div className="dt-col dt-left">
                  <section className="dt-box dt-shelfbox" aria-label={L.set}>
                    <div className="dt-sechead">
                      <h4>{L.set}</h4>
                      <span>{L.setHint}</span>
                    </div>
                    <div className="dt-shelf">
                      {DICE.map((s) => {
                        const n = pool[s] || 0
                        return (
                          <div
                            key={s}
                            className={`dt-slot${n ? ' on' : ''}${shake?.startsWith(`${s}-`) ? ' shake' : ''}`}
                            onAnimationEnd={() => setShake(null)}
                          >
                            <button
                              className="dt-die"
                              onClick={() => add(s)}
                              aria-label={`${L.add} d${s}${n ? `, ${n}` : ''}`}
                              title={n >= MAX_EACH ? L.max : undefined}
                            >
                              <DieIcon sides={s} />
                              <span className="dt-label">d{s}</span>
                            </button>
                            {n > 0 && (
                              <>
                                <motion.span
                                  key={n}
                                  className="dt-badge"
                                  aria-hidden="true"
                                  initial={{ scale: 0.4 }}
                                  animate={{ scale: 1 }}
                                  transition={{ type: 'spring', stiffness: 520, damping: 15 }}
                                >
                                  {n}
                                </motion.span>
                                <button className="dt-minus" onClick={() => sub(s)} aria-label={`${L.del} d${s}`}>
                                  −
                                </button>
                              </>
                            )}
                          </div>
                        )
                      })}
                      <button className="dt-clear" onClick={clearAll} disabled={!count && !mod} aria-label={L.clearAll}>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4 4.5v4h4" />
                        </svg>
                        <span>{L.clear}</span>
                      </button>
                    </div>
                  </section>

                  <section className="dt-box dt-modbox" aria-label={L.mod}>
                    <div className="dt-sechead">
                      <h4>{L.mod}</h4>
                      <span>{L.modHint}</span>
                    </div>
                    <div className="dt-modrow">
                      <div className="dt-step">
                        <button onClick={() => setModNum(mod - 1)} disabled={mod <= MOD_MIN} aria-label={L.less}>
                          −
                        </button>
                        <input
                          value={modTxt}
                          onChange={onModInput}
                          onBlur={() => setModTxt(String(mod))}
                          onFocus={(e) => e.target.select()}
                          inputMode="numeric"
                          autoComplete="off"
                          aria-label={L.mod}
                        />
                        <button onClick={() => setModNum(mod + 1)} disabled={mod >= MOD_MAX} aria-label={L.more}>
                          +
                        </button>
                      </div>
                      <div className="dt-quick" role="group" aria-label={L.mod}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            className={mod === n ? 'on' : ''}
                            aria-pressed={mod === n}
                            onClick={() => setModNum(mod === n ? 0 : n)}
                          >
                            +{n}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>

                  <div className="dt-rollbox">
                    <p className="dt-formula">
                      <span>{L.set}</span>
                      <strong>{fmt(pool, mod) || '—'}</strong>
                    </p>
                    <button className="dt-roll" onClick={roll} disabled={!count || rolling}>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 2.5l8.5 4.9v9.2L12 21.5l-8.5-4.9V7.4zM12 7l4.6 8h-9.2z" />
                      </svg>
                      {!count ? L.pick : view ? L.again : L.roll}
                    </button>
                  </div>
                </div>

                <div className="dt-col dt-right">
                  <section ref={resultRef} className={`dt-result${verdict ? ` ${verdict}` : ''}`} aria-label={L.result}>
                    {!view ? (
                      <div className="dt-idle">
                        <svg viewBox="0 0 100 100" aria-hidden="true">
                          <polygon points="50,4 90,27 90,73 50,96 10,73 10,27" />
                          <path d="M50 24L77 68L23 68Z M50 4V24 M10 27L50 24L90 27 M90 27L77 68L90 73 M77 68L50 96L23 68 M23 68L10 73 M10 27L23 68" />
                        </svg>
                        <p>{L.idle}</p>
                      </div>
                    ) : (
                      <>
                        <p className="dt-rformula">{view.formula}</p>
                        <ul className="dt-rows">
                          {view.groups.map((g) => (
                            <li key={g.sides} className="dt-row">
                              <span className="dt-rowlabel">
                                {g.vals.length > 1 ? g.vals.length : ''}d{g.sides}
                              </span>
                              <span className="dt-chips">
                                {g.vals.map((v, i) => {
                                  const tone = settled && g.sides === 20 ? (v === 20 ? 'crit' : v === 1 ? 'fail' : '') : ''
                                  return (
                                    <span
                                      key={i}
                                      className={`dt-chip${view.rolling ? ' rolling' : ' settle'}${tone ? ` ${tone}` : ''}`}
                                      style={{ '--i': i }}
                                    >
                                      <DieIcon sides={g.sides} value={v} mini tone={tone} />
                                    </span>
                                  )
                                })}
                              </span>
                              {g.vals.length > 1 && <span className="dt-sub-sum">= {g.vals.reduce((a, b) => a + b, 0)}</span>}
                            </li>
                          ))}
                          {view.mod !== 0 && (
                            <li className="dt-row">
                              <span className="dt-rowlabel">{L.mod}</span>
                              <span className="dt-chips">
                                <span className="dt-modchip">
                                  {view.mod > 0 ? '+' : '−'}
                                  {Math.abs(view.mod)}
                                </span>
                              </span>
                            </li>
                          )}
                        </ul>
                        <div className="dt-total">
                          <span>{L.total}</span>
                          <motion.strong
                            key={view.rolling ? 'rolling' : view.id}
                            initial={view.rolling ? false : { scale: 0.55, opacity: 0.2 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: 'spring', stiffness: 380, damping: 15 }}
                          >
                            {total}
                          </motion.strong>
                        </div>
                        {verdict && <p className="dt-verdict">{t(verdict === 'crit' ? 'crit' : 'fail')}</p>}
                      </>
                    )}
                    <p className="dt-sr" aria-live="polite">
                      {settled ? `${L.result}: ${total} (${view.formula})` : ''}
                    </p>
                  </section>

                  {hist.length > 0 && (
                    <section className="dt-box dt-histbox" aria-label={t('tray.history')}>
                      <div className="dt-sechead">
                        <h4>{t('tray.history')}</h4>
                      </div>
                      <ol className="dt-hist">
                        {hist.map((h) => (
                          <li key={h.id}>
                            <button
                              onClick={() => {
                                setPool(h.pool)
                                setModNum(h.mod)
                              }}
                              title={L.load}
                            >
                              <span>{h.formula}</span>
                              <b>{h.total}</b>
                            </button>
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}

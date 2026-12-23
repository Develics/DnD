import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useDialog } from './useDialog'
import Die3D from './Die3D'
import DiceTable from './DiceTable'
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

const DICE = [4, 6, 8, 10, 12, 20, 100]

const rnd = (n) => Math.floor(Math.random() * n) + 1
const sumOf = (groups) => groups.reduce((a, g) => a + g.vals.reduce((x, y) => x + y, 0), 0)
const clampMod = (n) => Math.min(MOD_MAX, Math.max(MOD_MIN, n))

// «2d6 + d20 + 3»
const fmt = (pool, mod) => {
  const parts = DICE.filter((s) => pool[s]).map((s) => `${pool[s] > 1 ? pool[s] : ''}d${s}`)
  let out = parts.join(' + ')
  if (mod) out += `${out ? ' ' : ''}${mod > 0 ? '+' : '−'} ${Math.abs(mod)}`
  return out
}

// Кубик на полиці: підскакує, коли його додають
function ShelfDie({ sides, n }) {
  const [hover, setHover] = useState(false)
  const was = useRef(n)
  const [hop, setHop] = useState(0)
  useEffect(() => {
    if (n > was.current) setHop((h) => h + 1)
    was.current = n
  }, [n])
  return (
    <span className="dt-solid" onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
      <Die3D sides={sides} value={sides} rollId={hop} idle={hover} dur={620} room={1.32} lift={0.4} />
    </span>
  )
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
  const [got, setGot] = useState(0) // сума кубиків, що вже лягли
  const dialogRef = useRef(null)
  const resultRef = useRef(null)
  useDialog(dialogRef, open)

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
    const out = { id: Date.now(), groups, mod, formula: fmt(pool, mod), rolling: true, snap: { pool: { ...pool }, mod } }
    // На телефоні результат лежить під кнопкою: підсуваємо його в поле зору
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (window.innerWidth <= 860)
      setTimeout(() => resultRef.current?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }), 80)
    setGot(0)
    setView(out)
  }
  // усі кубики лягли
  const finish = () => {
    setView((v) => (v ? { ...v, rolling: false } : v))
    setHist((h) => [{ id: view.id, formula: view.formula, total: sumOf(view.groups) + view.mod, ...view.snap }, ...h.filter((x) => x.id !== view.id)].slice(0, 5))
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
  const total = !view ? 0 : settled ? sumOf(view.groups) + view.mod : got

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
                              <ShelfDie sides={s} n={n} />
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
                        <span className="dt-idledie">
                          <Die3D sides={20} value={20} idle room={1.4} />
                        </span>
                        <p>{L.idle}</p>
                      </div>
                    ) : (
                      <>
                        <p className="dt-rformula">{view.formula}</p>
                        <DiceTable roll={view} onLand={setGot} onDone={finish} />
                        <div className="dt-total">
                          <span>{L.total}</span>
                          <motion.strong
                            key={view.rolling ? `r${got}` : view.id}
                            initial={view.rolling ? { scale: 1.18 } : { scale: 0.6, opacity: 0.3 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: 'spring', stiffness: 380, damping: 15 }}
                          >
                            {total}
                          </motion.strong>
                        </div>
                        {verdict && <p className="dt-verdict">{t(verdict === 'crit' ? 'crit' : 'fail')}</p>}
                        <ul className={`dt-rows${settled ? ' on' : ''}`}>
                          {view.groups.map((g) => (
                            <li key={g.sides} className="dt-row">
                              <span className="dt-rowlabel">
                                {g.vals.length > 1 ? g.vals.length : ''}d{g.sides}
                              </span>
                              <span className="dt-vals">
                                {g.vals.map((v, i) => (
                                  <span key={i}>
                                    {i > 0 && ' + '}
                                    <b className={g.sides === 20 && v === 20 ? 'crit' : g.sides === 20 && v === 1 ? 'fail' : v === g.sides ? 'max' : ''}>{v}</b>
                                  </span>
                                ))}
                              </span>
                              {g.vals.length > 1 && <span className="dt-sub-sum">= {g.vals.reduce((a, b) => a + b, 0)}</span>}
                            </li>
                          ))}
                          {view.mod !== 0 && (
                            <li className="dt-row">
                              <span className="dt-rowlabel">{L.mod}</span>
                              <span className="dt-vals">
                                <b>
                                  {view.mod > 0 ? '+' : '−'}
                                  {Math.abs(view.mod)}
                                </b>
                              </span>
                            </li>
                          )}
                        </ul>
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

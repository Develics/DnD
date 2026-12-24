// Вікно випадкової здобичі: ліворуч категорії, посередині скриня або список усього, що може випасти, праворуч опис.
// Шанси й склад скрині — у lootLogic.js, зілля й дрібнички — у lootData.js, тексти — у lootText.js.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useDialog } from './useDialog'
import { ModalTools } from './modalView'
import { openThing } from './openThing'
import { imageMap } from './assetMap'
import { reduced } from './fxKit'
import { money, setMute, snd, useMute } from './casinoKit'
import { CATS, draw, entry, LADDER, poolOf } from './lootLogic'
import { ArmorStats, dmgLine, GODS, itemImg, SX, WeaponStats } from './Showcase'
import { wx } from './weaponsData'
import { LT } from './lootText'
import { LootIcon } from './LootBanner'
import ChestStage, { CLOSE_MS, OPEN_MS, shakeMs } from './ChestStage'

const lootImgs = imageMap(import.meta.glob('./assets/loot/*', { eager: true, query: '?url', import: 'default' }))
const KEEP = 12 // скільки останніх знахідок пам’ятаємо
const KEY = 'dnd-loot'
const DOWN = [...LADDER].reverse()

const isBag = (d) => d.k === 'pockets' || d.k === 'hoard'
const picOf = (d) => {
  if (isBag(d)) return { src: lootImgs[d.k], sym: d.k === 'pockets' ? '👝' : '💰' }
  const { it } = entry(d.k, d.id)
  return { src: d.k === 'potions' ? lootImgs[it.image] : itemImg(d.k, it), sym: it.symbol || it.sym, pos: it.pos }
}
const nameOf = (d, l) => (isBag(d) ? LT[l][d.k === 'pockets' ? 'inPockets' : 'inHoard'] : entry(d.k, d.id).it[l].name)

const readLog = () => {
  try {
    const a = JSON.parse(localStorage.getItem(KEY))
    return (Array.isArray(a) ? a : []).filter((d) => d && LADDER.includes(d.rarity) && (isBag(d) ? Array.isArray(d.coins) && d.list?.every((id) => entry(d.k, id)) : entry(d.k, d.id))).slice(0, KEEP)
  } catch {
    return []
  }
}
const saveLog = (a) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(a))
  } catch {
    // без пам’яті теж працює
  }
}

const Pic = ({ d, lazy }) => {
  const { src, sym, pos } = picOf(d)
  return (
    <>
      <span className="g-sym">{sym}</span>
      {src && <img src={src} style={pos && { objectPosition: pos }} alt="" loading={lazy ? 'lazy' : undefined} decoding="async" />}
    </>
  )
}

const Coins = ({ coins, t }) => {
  const some = coins.map((n, i) => (n ? `${money(n)} ${t.coins[i]}` : null)).filter(Boolean)
  return <b>{some.length ? some.reverse().join(' · ') : t.empty}</b>
}

// Опис знахідки: d — запис зі скрині або річ зі списку
function About({ d, l, onLeave }) {
  const t = LT[l]
  if (d.k === 'pockets')
    return (
      <div className="lt-info">
        <p className="lt-kind">{t.kind.pockets}</p>
        <h3>{t.inPockets}</h3>
        <ul className="lt-things">
          {d.list.map((id) => {
            const { it } = entry('pockets', id)
            return (
              <li key={id}>
                <i aria-hidden="true">{it.sym}</i>
                <span>{it[l]}</span>
              </li>
            )
          })}
        </ul>
        <p className="lt-price">
          <Coins coins={d.coins} t={t} />
        </p>
      </div>
    )
  if (d.k === 'hoard') {
    const list = d.list.map((id) => entry('hoard', id).it)
    const sum = list.reduce((a, v) => a + v.price, 0) + d.coins[2] + d.coins[1] / 10 + d.coins[0] / 100
    return (
      <div className={`lt-info s-rar rar-${d.rarity}`}>
        <p className="lt-kind">
          {t.kind.hoard} · {t.is[d.rarity]}
        </p>
        <h3>{t.inHoard}</h3>
        <p className="lt-price">
          <Coins coins={d.coins} t={t} />
        </p>
        <ul className="lt-things">
          {list.map((v) => (
            <li key={v.id} className={`rar-${v.rarity}`}>
              <i aria-hidden="true">{v.sym}</i>
              <span>{v[l]}</span>
              <em>
                {money(v.price)} {t.coins[2]}
              </em>
            </li>
          ))}
        </ul>
        <p className="lt-sum">
          {t.total}: <b>≈ {money(Math.round(sum))}</b> {t.coins[2]}
        </p>
      </div>
    )
  }
  const { it, g } = entry(d.k, d.id)
  const x = it[l]
  return (
    <div className={`lt-info s-rar rar-${d.rarity}`}>
      <p className="lt-kind">
        {t.kind[g]} · {t.is[d.rarity]}
      </p>
      <h3>{x.name}</h3>
      {d.price > 0 && (
        <p className="lt-price">
          {t.price}: <b>{money(d.price)}</b> {t.coins[2]}
        </p>
      )}
      {d.k === 'potions' && <p className="lt-note">{t.drink}</p>}
      {dmgLine(it, l) && <p className="s-dmg">{dmgLine(it, l)}</p>}
      <WeaponStats it={it} l={l} />
      <ArmorStats it={it} l={l} />
      {it.god && (
        <button className="s-god" onClick={() => onLeave({ sec: GODS[it.god].at, id: it.god })}>
          <i aria-hidden="true">{GODS[it.god].symbol}</i>
          <span>
            {SX[l].of}: <b>{GODS[it.god].name}</b>
          </span>
        </button>
      )}
      {x.flavor && <p className="s-flavor">{x.flavor}</p>}
      {x.desc && <p>{x.desc}</p>}
      {x.props?.map(([n, y]) => (
        <p key={n}>
          <strong className="s-prop">{n}.</strong> {y}
        </p>
      ))}
      {x.story && (
        <p>
          <strong className="s-prop">{wx[l].story}.</strong> {x.story}
        </p>
      )}
    </div>
  )
}

// Усе, що може випасти: у «Будь-що» — за категоріями, в інших — за рідкістю
function List({ pool, cat, l, picked, onPick }) {
  const t = LT[l]
  const ref = useRef(null)
  // відкрили з пошуку: гортаємо до знайденої речі
  useEffect(() => {
    const box = ref.current
    const el = box.querySelector('.lt-tile.on')
    if (!el) return
    const r = box.getBoundingClientRect()
    box.scrollTop += (el.getBoundingClientRect().top - r.top) * (box.offsetHeight / r.height) - (box.offsetHeight - el.offsetHeight) / 2 // множник — на випадок збільшеного тексту
  }, [])
  const order = (a, b) => LADDER.indexOf(b.rarity) - LADDER.indexOf(a.rarity)
  const groups = cat === 'any' ? CATS.slice(1).map((c) => [t.many[c.id], '', pool.filter((e) => e.g === c.id).sort(order)]) : cat === 'pockets' ? [[t.many.pockets, '', pool]] : DOWN.map((r) => [t.rar[r], r, pool.filter((e) => e.rarity === r)])
  return (
    <div className="lt-list" ref={ref}>
      <p className="lt-tip">{t.pick}</p>
      {groups
        .filter(([, , a]) => a.length)
        .map(([name, r, a]) => (
          <section key={name} className={r ? `rar-${r}` : ''}>
            <h4>
              {name} <small>{a.length}</small>
            </h4>
            {a[0].k === 'pockets' || a[0].k === 'hoard' ? (
              <ul className="lt-things">
                {a.map((e) => (
                  <li key={e.key} className={e.k === 'hoard' ? `rar-${e.rarity}` : ''}>
                    <i aria-hidden="true">{e.it.sym}</i>
                    <span>{e.it[l]}</span>
                    {e.it.price && (
                      <em>
                        {money(e.it.price)} {t.coins[2]}
                      </em>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="lt-tiles">
                {a.map((e) => {
                  const d = { k: e.k, id: e.it.id, rarity: e.rarity }
                  return (
                    <button key={e.key} className={`lt-tile rar-${e.rarity}${picked?.id === d.id && picked.k === d.k ? ' on' : ''}`} onClick={() => onPick(d)}>
                      <span className="lt-thumb">
                        <Pic d={d} lazy />
                      </span>
                      <span>{e.it[l].name}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        ))}
    </div>
  )
}

export default function LootWindow({ l, ask, onClose }) {
  const t = LT[l]
  const [cat, setCat] = useState(ask.cat)
  const [sub, setSub] = useState(ask.sub)
  const [rar, setRar] = useState(ask.rar) // [] — будь-яка рідкість
  const [list, setList] = useState(!!ask.list)
  const [st, setSt] = useState({ phase: 'idle', drop: null, seq: 0 })
  const [log, setLog] = useState(readLog)
  const [picked, setPicked] = useState(ask.pick || null)
  const mute = useMute()
  const box = useRef(null)
  const info = useRef(null)
  const timers = useRef([])
  const now = useRef(st)
  useDialog(box, true)

  const put = useCallback((v) => {
    now.current = v
    setSt(v)
  }, [])
  const stop = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))

  // знахідка вже на сцені: звук, опис угорі, запис до останніх
  const reveal = useCallback(
    (drop, seq) => {
      stop()
      put({ phase: 'show', drop, seq })
      setLog((a) => {
        const b = [drop, ...a].slice(0, KEEP)
        saveLog(b)
        return b
      })
      if (info.current) info.current.scrollTop = 0
      const lv = LADDER.indexOf(drop.rarity)
      if (lv >= 4) {
        snd.big()
        snd.boom()
      } else if (lv >= 2) snd.win()
      else snd.chip()
    },
    [put]
  )

  const roll = useCallback(
    (c, s, r) => {
      const drop = draw(c, s, r)
      if (!drop) return
      stop()
      setList(false)
      setPicked(null)
      const was = now.current
      const seq = was.phase === 'shake' ? was.seq : was.seq + 1
      if (reduced()) return reveal(drop, seq)
      const shake = () => {
        put({ phase: 'shake', drop, seq })
        for (let i = 0; i <= LADDER.indexOf(drop.rarity); i++) later(() => snd.knock(0.5 + i * 0.12), 60 + i * 150)
        later(() => put({ phase: 'open', drop, seq }), shakeMs(drop.rarity))
        later(() => reveal(drop, seq), shakeMs(drop.rarity) + OPEN_MS * 0.72)
      }
      if (was.phase === 'show') {
        put({ ...was, phase: 'close' })
        later(shake, CLOSE_MS)
      } else shake()
    },
    [put, reveal]
  )

  // Відкрили з кнопки на сторінці: стаємо на потрібну категорію й, якщо просили, одразу тягнемо
  useEffect(() => {
    setCat(ask.cat)
    setSub(ask.sub)
    setRar(ask.rar)
    setList(!!ask.list)
    setPicked(ask.pick || null)
    if (ask.roll) roll(ask.cat, ask.sub, ask.rar)
    return stop
  }, [ask, roll])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const { phase, drop, seq } = st
  const busy = phase === 'shake' || phase === 'open' || phase === 'close'
  const shown = phase === 'show' && drop
  const fresh = phase === 'idle' || (busy && seq === 1) // ще нічого не діставали
  const subs = CATS.find((c) => c.id === cat).subs
  const wide = useMemo(() => poolOf(cat, sub), [cat, sub])
  const pool = useMemo(() => (rar.length ? wide.filter((e) => rar.includes(e.rarity)) : wide), [wide, rar])
  const plain = cat === 'pockets' // у дрібничок рідкості немає

  const choose = (c, s = '') => {
    setCat(c)
    setSub(s)
    setPicked(null)
    // рідкості, яких у новій категорії немає, знімаємо
    setRar((a) => a.filter((r) => c !== 'pockets' && poolOf(c, s).some((e) => e.rarity === r)))
  }
  const toggle = (r) => setRar((a) => (a.includes(r) ? a.filter((x) => x !== r) : [...a, r]))
  const go = () => {
    if (busy) {
      if (drop && phase !== 'close') reveal(drop, seq) // не чекати анімації
      return
    }
    roll(cat, sub, rar)
  }
  const leave = (to) => {
    onClose()
    openThing(to)
  }
  const about = list ? picked : shown ? drop : null
  const tone = list ? picked?.rarity : shown ? drop.rarity : null

  return (
    <motion.div className="g-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        ref={box}
        tabIndex={-1}
        className={`g-modal lt-modal${tone ? ` rar-${tone}` : ''}`}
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
        <div className="lt-body">
          <nav className="lt-cats" aria-label={t.cats}>
            {CATS.map((c) => (
              <button key={c.id} className={cat === c.id ? 'on' : ''} aria-pressed={cat === c.id} onClick={() => choose(c.id)}>
                <LootIcon k={c.id} />
                <span>{t.many[c.id]}</span>
                <small>{poolOf(c.id).length}</small>
              </button>
            ))}
          </nav>

          <div className="lt-main">
            <div className="lt-top">
              <div className="lt-seg" role="group" aria-label={t.title}>
                <button className={list ? '' : 'on'} aria-pressed={!list} onClick={() => setList(false)}>
                  {t.chest}
                </button>
                <button className={list ? 'on' : ''} aria-pressed={list} onClick={() => setList(true)}>
                  {t.list} <small>{pool.length}</small>
                </button>
              </div>
              {!plain && (
                <div className="lt-rars" role="group">
                  <button className={rar.length ? '' : 'on'} aria-pressed={!rar.length} onClick={() => setRar([])}>
                    {t.all}
                  </button>
                  {DOWN.map((r) => {
                    const n = wide.filter((e) => e.rarity === r).length
                    return (
                      <button key={r} className={`rar-${r}${rar.includes(r) ? ' on' : ''}`} aria-pressed={rar.includes(r)} disabled={!n} onClick={() => toggle(r)}>
                        <i aria-hidden="true" />
                        {t.rar[r]}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
            {subs && (
              <div className="lt-subs" role="group">
                {['', ...Object.keys(subs)].map((s) => (
                  <button key={s} className={sub === s ? 'on' : ''} aria-pressed={sub === s} onClick={() => choose(cat, s)}>
                    {s ? t.subs[s] : t.all}
                  </button>
                ))}
              </div>
            )}

            {list ? (
              <List key={`${cat}-${sub}-${rar.join()}`} pool={pool} cat={cat} l={l} picked={picked} onPick={setPicked} />
            ) : (
              <div className={`lt-stage${shown ? ' lit' : ''}`}>
                <ChestStage phase={phase} rarity={drop?.rarity || null} seq={seq} />
                <button className="lt-chest" onClick={go} aria-label={fresh ? t.open : t.again} tabIndex={-1} disabled={!pool.length} />
                <div className="lt-hold">
                  <AnimatePresence>
                    {shown && (
                      <motion.figure
                        key={seq}
                        className={`lt-card s-rar rar-${drop.rarity}`}
                        initial={reduced() ? { opacity: 0 } : { opacity: 0, y: '62%', scale: 0.16, rotate: -10 }}
                        animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                        exit={{ opacity: 0, y: '70%', scale: 0.14, transition: { duration: 0.2, ease: 'easeIn' } }}
                        transition={{ type: 'spring', stiffness: 170, damping: 18 }}
                      >
                        <Pic d={drop} />
                        <span className="lt-gleam" aria-hidden="true" />
                        <figcaption>{nameOf(drop, l)}</figcaption>
                      </motion.figure>
                    )}
                  </AnimatePresence>
                </div>
                <button className="k-mute" onClick={() => setMute(!mute)} aria-pressed={!mute} aria-label={t.sound} title={t.sound}>
                  {mute ? '🔇' : '🔊'}
                </button>
              </div>
            )}
          </div>

          <aside className="lt-side">
            <div className="lt-scroll" ref={info} aria-live="polite">
              {about ? <About key={list ? `${about.k}${about.id}` : seq} d={about} l={l} onLeave={leave} /> : <p className="lt-hush">{!pool.length ? t.none : list ? t.pick : busy ? t.wait : t.hush}</p>}
            </div>
            <button className="k-go" onClick={go} disabled={!pool.length || phase === 'close'}>
              {fresh ? t.open : t.again}
              <small>{t.one[cat]}</small>
            </button>
          </aside>

          {log.length > 0 && (
            <ol className="lt-log" aria-label={t.log}>
              {log.map((d, i) => (
                <li key={`${log.length - i}-${d.k}-${d.id || d.list.join()}`} className={`rar-${d.rarity}`}>
                  <button
                    onClick={() => {
                      stop()
                      setList(false)
                      setPicked(null)
                      put({ phase: 'show', drop: d, seq: now.current.seq + 1 })
                    }}
                    aria-label={nameOf(d, l)}
                    title={nameOf(d, l)}
                  >
                    <Pic d={d} />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

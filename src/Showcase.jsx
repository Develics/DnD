import { Fragment, lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { artifacts, aui } from './artifactsData'
import { weapons, wpui, wx } from './weaponsData'
import { armor, arui } from './armorData'
import { worlds, wui } from './worldsData'
import { gods, newGods, ui } from './godsData'
import GmLauncher from './GmLauncher'
import { useDialog } from './useDialog'
import { ModalTools } from './modalView'
import { imageMap } from './assetMap'
import { openThing, useOpener } from './openThing'
import LootBanner, { LootRoll } from './LootBanner'
import './showcase.css'

// Вікна світів важкі (карта, 51 місто, історії), тому вантажаться окремо: коли навели мишку на світ або відкрили його
const loadSuns = () => import('./NineSuns')
const loadSphere = () => import('./SphereWeave')
const NineSuns = lazy(loadSuns)
const SphereWeave = lazy(loadSphere)

// Картинки: src/assets/artifacts/*, weapons/*, armor/* і worlds/*. Регістр і розширення не важливі.
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/[\s_]+/g, ' ')
    .trim()
const load = (files) => imageMap(files, norm)
const artImgs = load(import.meta.glob('./assets/artifacts/*', { eager: true, query: '?url', import: 'default' }))
const weaponImgs = load(import.meta.glob('./assets/weapons/*', { eager: true, query: '?url', import: 'default' }))
const armorImgs = load(import.meta.glob('./assets/armor/*', { eager: true, query: '?url', import: 'default' }))
// картинка речі за її розділом (потрібна скрині здобичі)
export const itemImg = (kind, it) => ({ artifacts: artImgs, weapons: weaponImgs, armor: armorImgs })[kind][norm(it.image || '')]
const worldImgs = load(import.meta.glob('./assets/worlds/*', { eager: true, query: '?url', import: 'default' }))

const reveal = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.7 },
}

const useLang = () => {
  const { i18n } = useTranslation()
  return i18n.language === 'ru' ? 'ru' : 'uk'
}

// Скільки карток у ряду (так само, як у CSS): 4 на широкому екрані, 2 на середньому, 1 на вузькому
const colsFor = (w) => (w > 1150 ? 4 : w > 500 ? 2 : 1)
const useCols = () => {
  const [c, setC] = useState(() => colsFor(window.innerWidth))
  useEffect(() => {
    const on = () => setC(colsFor(window.innerWidth))
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return c
}

// Рідкість від найвищої до найнижчої
const RANK = { mythic: 6, legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 }
const CHIP = {
  all: '#d9a441',
  mythic: '#ff5fa8',
  legendary: '#f2b630',
  epic: '#a65cf0',
  rare: '#4a90ff',
  uncommon: '#4fbf6a',
  common: '#aeb4bc',
  unique: '#2fd6c3',
  grondar: '#ff8a3d',
  divine: '#ffd879',
  robe: '#a98bff',
  light: '#7fd08a',
  medium: '#5fb6d9',
  heavy: '#c3c9d4',
  shield: '#e2a04c',
  ring: '#ff9ec4',
}
export const SX = {
  uk: { more: 'Показати все', less: 'Згорнути', best: 'Рідкість: від вищої', worst: 'Рідкість: від нижчої', divine: 'Божественні', of: 'Річ божества', rar: { common: 'Звичайна річ', uncommon: 'Незвичайна річ', rare: 'Рідкісна річ', epic: 'Епічна річ', legendary: 'Легендарна річ', mythic: 'Міфічна річ' } },
  ru: { more: 'Показать всё', less: 'Свернуть', best: 'Редкость: от высшей', worst: 'Редкость: от низшей', divine: 'Божественные', of: 'Вещь божества', rar: { common: 'Обычная вещь', uncommon: 'Необычная вещь', rare: 'Редкая вещь', epic: 'Эпическая вещь', legendary: 'Легендарная вещь', mythic: 'Мифическая вещь' } },
}
const KINDS = ['robe', 'light', 'medium', 'heavy', 'shield', 'ring']
// підпис на чипі фільтра: рідкості спільні для всіх розділів, решта — своя
const chipLabel = (l, k) => (k === 'divine' ? SX[l].divine : KINDS.includes(k) ? arui[l][k] : wx[l].f[k])
export const GODS = Object.fromEntries([...gods.map((g) => [g.id, g, 'gods']), ...newGods.map((g) => [g.id, g, 'new-gods'])].map(([id, g, at]) => [id, { name: g.name, symbol: g.symbol, at }]))

// Рядок шкоди: або готовий текст зброї, або кубики з типом шкоди
export const dmgLine = (it, l) => it[l].damage || (it.dmg ? `${it.dmg[0]} ${wx[l].dt[it.dmg[1]]}` : '')

// Хват, шкода, властивості, володіння й прийом зброї
export function WeaponStats({ it, l }) {
  const T = wx[l]
  if (!it.grip) return null
  const m = it.mastery && T.mastery[it.mastery]
  // Порожні елементи в it.tags (трапляються в даних) відсіюємо, щоб не показувати пустий рядок «Властивості»
  const tags = (it.tags || []).filter((k) => T.tags[k])
  const rows = [
    [T.grip, T.grips[it.grip]],
    it.dmg && [T.dmg, `${it.dmg[0]} ${T.dt[it.dmg[1]]}${it.dmg[2] ? ` (${it.dmg[2]} ${T.twoHands})` : ''}`],
    tags.length > 0 && [T.tagsL, tags.map((k) => T.tags[k]).join(', ')],
    it.range && [T.range, `${it.range} ${T.ft}`],
    it.cat && [T.cat, T.cats[it.cat]],
    it.bonus && [T.bonus, `+${it.bonus} ${T.toHit}`],
  ].filter(Boolean)
  return (
    <ul className="s-stats">
      {rows.map(([k, v]) => (
        <li key={k}>
          <b>{k}</b> {v}
        </li>
      ))}
      {m && (
        <li>
          <b>{T.masteryL}</b> {m[0]}. <span>{m[1]}</span>
        </li>
      )}
      {tags.includes('firearm') && (
        <li>
          <b>{T.smokeL}</b> <span>{T.smoke}</span>
        </li>
      )}
    </ul>
  )
}

// Клас Броні одним рядком: «14 + Спритність (макс. +2)», «+1», «18»
export const acLine = (it, l) => {
  if (it.ac == null) return ''
  const T = arui[l]
  if (typeof it.ac === 'string') return it.ac
  return `${it.ac}${it.kind === 'robe' || it.kind === 'light' ? ` + ${T.dex}` : it.kind === 'medium' ? ` + ${T.dex} (${T.max})` : ''}`
}

export function ArmorStats({ it, l }) {
  const T = arui[l]
  if (!it.kind) return null
  const rows = [
    [T.kind, T.kinds[it.kind]],
    it.ac != null && [T.ac, acLine(it, l)],
    it.str && [T.str, it.str],
    (it.kind === 'medium' || it.kind === 'heavy') && [T.stealth, it.loud ? T.loud : T.quiet],
  ].filter(Boolean)
  return (
    <ul className="s-stats">
      {rows.map(([k, v]) => (
        <li key={k}>
          <b>{k}</b> {v}
        </li>
      ))}
    </ul>
  )
}

const has = (it, k) => {
  if (k === 'all') return true
  if (k === 'grondar') return it.series === 'grondar'
  if (k === 'unique') return !!it.unique
  if (k === 'divine') return !!it.god
  return KINDS.includes(k) ? it.kind === k : it.rarity === k
}
const subLine = (it, l) => dmgLine(it, l) || (it.kind && it.ac != null ? `${arui[l].ac}: ${it.ac}` : '')

// Що витягне зі скрині кнопка під списком: з урахуванням вибраного фільтра
const lootFor = (id, f) => {
  const cat = f === 'shield' || f === 'ring' ? f : id
  return { cat, sub: ['divine', 'unique', 'grondar'].includes(f) || (cat === 'armor' && KINDS.includes(f)) ? f : '', rar: RANK[f] ? [f] : [] }
}

// Картка показує лише картинку й назву (і шкоду чи захист, якщо вони є). Опис відкривається по кліку.
function Items({ items, imgs, id, title, filters }) {
  const l = useLang()
  const [sel, setSel] = useState(null)
  const [f, setF] = useState('all')
  const cols = useCols()
  const [open, setOpen] = useState(false)
  const [best, setBest] = useState(true)
  const hasRarity = items.some((it) => it.rarity)
  const filtered = items.filter((it) => has(it, f))
  // найвища рідкість першою (або навпаки); у межах однієї рідкості порядок зберігається
  const shown = hasRarity ? [...filtered].sort((a, b) => (best ? 1 : -1) * ((RANK[b.rarity] || 0) - (RANK[a.rarity] || 0))) : filtered
  const limit = cols * 2
  const visible = open ? shown : shown.slice(0, limit)
  const canFold = shown.length > limit
  const keys = filters ? ['all', ...filters.filter((k) => items.some((it) => has(it, k)))] : []
  const dialogRef = useRef(null)
  useDialog(dialogRef, !!sel)
  useOpener(id, (t) => setSel(items.find((it) => it.id === t.id) || null))

  useEffect(() => {
    if (!sel) return
    const onKey = (e) => e.key === 'Escape' && setSel(null)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
    }
  }, [sel])

  const rar = (it) => (it.rarity ? ` s-rar rar-${it.rarity}` : '')

  return (
    <section className="about showcase" id={id}>
      <h2>{title}</h2>
      {(filters || hasRarity) && (
        <div className="s-bar">
          <div className="s-filters" role="group">
            {filters &&
              keys.map((k) => (
                <Fragment key={k}>
                  {(k === 'unique' || k === 'divine') && <span className="s-sep" aria-hidden="true" />}
                  <button
                    className={`s-chip${f === k ? ' on' : ''}`}
                    style={{ '--c': CHIP[k] }}
                    aria-pressed={f === k}
                    onClick={() => setF(k)}
                  >
                    <i className="gem" aria-hidden="true" />
                    <span>{chipLabel(l, k)}</span>
                    <small>{items.filter((it) => has(it, k)).length}</small>
                  </button>
                </Fragment>
              ))}
            {filters && hasRarity && <span className="s-sep" aria-hidden="true" />}
            {hasRarity && (
              <button
                className={`s-sort${best ? '' : ' asc'}`}
                onClick={() => setBest((v) => !v)}
                aria-label={best ? SX[l].best : SX[l].worst}
              >
                <span className="ramp" aria-hidden="true" />
                <span>{best ? SX[l].best : SX[l].worst}</span>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 5v14M6 13l6 6 6-6" />
                </svg>
              </button>
            )}
          </div>
        </div>
      )}
      <div className={`s-wrap${canFold && !open ? ' fold' : ''}`}>
        <motion.div className="s-grid s-items" {...reveal}>
          {visible.map((it, i) => {
            const src = imgs[norm(it.image || '')]
            return (
              <motion.button
                key={it.id}
                className={`s-card s-item${rar(it)}`}
                style={{ '--n': i % 9 }}
                onClick={() => setSel(it)}
                {...(i >= limit
                  ? {
                      initial: { opacity: 0, y: 14 },
                      animate: { opacity: 1, y: 0 },
                      transition: { duration: 0.35, delay: ((i - limit) % 8) * 0.04 },
                    }
                  : {})}
              >
                <span className="g-sym">{it.symbol}</span>
                {src && <img src={src} style={it.pos && { objectPosition: it.pos }} alt="" loading="lazy" decoding="async" />}
                <span className="g-name">
                  <strong>{it[l].name}</strong>
                  {subLine(it, l) && <span>{subLine(it, l)}</span>}
                  {it.god && <span className="s-god-mark">{GODS[it.god].symbol} {GODS[it.god].name}</span>}
                </span>
                <i className="glare" aria-hidden="true" />
              </motion.button>
            )
          })}
        </motion.div>
      </div>
      <div className="s-acts">
        {canFold && (
          <button className="s-more" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            <span>{open ? SX[l].less : `${SX[l].more} (${shown.length})`}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        )}
        <LootRoll go={lootFor(id, f)} more={f !== 'all' && lootFor(id, f).cat === id ? chipLabel(l, f) : ''} />
      </div>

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
                ref={dialogRef}
                tabIndex={-1}
                className={`g-modal s-modal${sel.kind && sel.pos ? ' s-tall' : ''}${rar(sel)}`}
                role="dialog"
                aria-modal="true"
                aria-label={sel[l].name}
                initial={{ opacity: 0, y: 40, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.97 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                onClick={(e) => e.stopPropagation()}
              >
                <button className="g-close" onClick={() => setSel(null)} aria-label={ui[l].close}>
                  ✕
                </button>
                <ModalTools />
                <div className="g-body">
                  <figure className="g-portrait">
                    <span className="g-sym">{sel.symbol}</span>
                    {imgs[norm(sel.image || '')] && <img src={imgs[norm(sel.image || '')]} style={sel.pos && { objectPosition: sel.pos }} alt={sel[l].name} />}
                  </figure>
                  <div className="g-text">
                    <div className="g-head">
                      <div>
                        <h3>{sel[l].name}</h3>
                        {sel[l].type && <p className="g-role">{sel[l].type}</p>}
                        {sel.series && (
                          <p className="s-series">
                            {wx[l].series}: {wx[l].seriesName[sel.series]}
                          </p>
                        )}
                        {!sel[l].type && sel.rarity && <p className="g-role">{SX[l].rar[sel.rarity]}</p>}
                        {dmgLine(sel, l) && <p className="s-dmg">{dmgLine(sel, l)}</p>}
                        {sel.god && (
                          <button
                            className="s-god"
                            onClick={() => {
                              setSel(null)
                              openThing({ sec: GODS[sel.god].at, id: sel.god })
                            }}
                          >
                            <i aria-hidden="true">{GODS[sel.god].symbol}</i>
                            <span>
                              {SX[l].of}: <b>{GODS[sel.god].name}</b>
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="g-lore">
                      <WeaponStats it={sel} l={l} />
                      <ArmorStats it={sel} l={l} />
                      {sel[l].flavor && <p className="s-flavor">{sel[l].flavor}</p>}
                      {sel[l].desc && <p>{sel[l].desc}</p>}
                      {sel[l].props?.map(([name, text]) => (
                        <p key={name}>
                          <strong className="s-prop">{name}.</strong> {text}
                        </p>
                      ))}
                      {sel[l].story && (
                        <p>
                          <strong className="s-prop">{wx[l].story}.</strong> {sel[l].story}
                        </p>
                      )}
                    </div>
                  </div>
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

export function Artifacts() {
  const l = useLang()
  return <Items items={artifacts} imgs={artImgs} id="artifacts" title={aui[l].title} filters={['mythic', 'legendary', 'epic', 'rare', 'uncommon', 'common', 'divine']} />
}

export function Weapons() {
  const l = useLang()
  return (
    <Items
      items={weapons}
      imgs={weaponImgs}
      id="weapons"
      title={wpui[l].title}
      filters={['mythic', 'legendary', 'epic', 'rare', 'uncommon', 'common', 'unique', 'grondar']}
    />
  )
}

export function Armor() {
  const l = useLang()
  return (
    <>
      <Items items={armor} imgs={armorImgs} id="armor" title={arui[l].title} filters={KINDS} />
      <LootBanner />
    </>
  )
}

export function Worlds() {
  const l = useLang()
  const [mode, setMode] = useState(null) // Дев’ять сонць: null | 'world'
  const [smode, setSmode] = useState(null) // Велике сплетіння сфер
  const [go, setGo] = useState(null) // куди саме перейти всередині Дев’яти сонць: { city, who, char }
  const [used, setUsed] = useState({}) // які вікна вже відкривали
  const show = (id) => {
    setUsed((u) => ({ ...u, [id]: true }))
    ;(id === 'nine-suns' ? setMode : setSmode)('world')
  }
  useOpener('worlds', (t) => {
    setGo(t.city || t.char ? { city: t.city, who: t.who, char: t.char } : null)
    show(t.id)
  })
  return (
    <section className="about showcase" id="worlds">
      <h2>{wui[l].title}</h2>
      <motion.div className="s-grid s-worlds" {...reveal}>
        {worlds.map((w) => {
          const src = worldImgs[norm(w.image || '')]
          const inner = (
            <>
              <span className="g-sym">{w.symbol}</span>
              {src && <img src={src} alt="" loading="lazy" decoding="async" />}
              <span className="g-name">
                <strong>{w[l].name}</strong>
                {w[l].tag && <span>{w[l].tag}</span>}
              </span>
            </>
          )
          return (
            <div key={w.id} className="s-stack">
              {w.interactive ? (
                <button className="s-card s-world s-click" onClick={() => show(w.id)} onPointerEnter={w.id === 'nine-suns' ? loadSuns : loadSphere}>
                  {inner}
                </button>
              ) : (
                <article className="s-card s-world">{inner}</article>
              )}
            </div>
          )
        })}
      </motion.div>
      <GmLauncher l={l} />
      <Suspense fallback={null}>{used['nine-suns'] && <NineSuns mode={mode} setMode={setMode} go={go} setGo={setGo} />}</Suspense>
      <Suspense fallback={null}>{used['sphere-weave'] && <SphereWeave mode={smode} setMode={setSmode} />}</Suspense>
    </section>
  )
}

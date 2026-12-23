import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { imageMap } from './assetMap'
import { useDialog } from './useDialog'
import { ModalTools } from './modalView'
import { REALMS, STAGES, TRIALS, TRIAL_RULES, UI } from './cultivatorData'
import { CLASSES, RACES } from './classRegistry'
import { Ambient, ClassIntro } from './ClassFx'
import { useOpener } from './openThing'
import LivePic from './LivePic'
import './classes.css'

// Картинки: src/assets/classes/<id>.* (cultivator, puppeteer, gamer, sealed-soul, primal-beast) і src/assets/races/<id>.* (ancient-vampire).
// Поки своєї картинки немає, береться намальована заставка з src/assets/art/<id>.webp.
const art = import.meta.glob('./assets/art/*', { eager: true, query: '?url', import: 'default' })
const files = import.meta.glob(['./assets/classes/*', './assets/races/*'], { eager: true, query: '?url', import: 'default' })
const imgs = { ...imageMap(art), ...imageMap(files) }

const useLang = () => {
  const { i18n } = useTranslation()
  return i18n.language === 'ru' ? 'ru' : 'uk'
}

// **жирний** і абзаци через \n
function Rich({ text }) {
  return text.split('\n').map((para, i) => (
    <p key={i}>
      {para.split(/\*\*(.+?)\*\*/g).map((part, j) => (j % 2 ? <strong key={j} className="cl-b">{part}</strong> : part))}
    </p>
  ))
}

function Overview({ l, cfg }) {
  const pic = imgs[cfg.meta.image]
  return (
    <div className="cl-pane">
      {pic && (
        <figure className="cl-pic cl-portrait s-rar rar-legendary" data-fx={cfg.fx} style={{ '--focus': cfg.focus, aspectRatio: cfg.ratio, width: cfg.ratio ? 'min(330px, 100%)' : undefined }}>
          <img src={pic} alt={cfg.meta[l].name} style={{ objectPosition: cfg.focus }} />
          <LivePic id={cfg.meta.image} src={pic} focus={cfg.focus} />
          <Ambient kind={cfg.fx} />
        </figure>
      )}
      {cfg.intro[l].map((t, i) => (
        <Rich key={i} text={t} />
      ))}
      <dl className="cl-basics">
        {cfg.basics[l].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Table({ l, cfg }) {
  const T = UI[l]
  const tb = cfg.table
  const cell = (c, i) => (Array.isArray(c.values) ? c.values : c.values[l])[i]
  // Без комірок заклинань: лише власні колонки класу чи раси
  if (tb.cols)
    return (
      <div className="cl-pane">
        <p className="cl-note">{tb.note[l]}</p>
        <div className="cl-scroll" tabIndex={0}>
          <table className="cl-table cl-free">
            <thead>
              <tr>
                <th>{T.level}</th>
                <th>{T.pb}</th>
                {tb.cols.map((c) => (
                  <th key={c.uk}>{c[l]}</th>
                ))}
                <th className="cl-left">{T.feats}</th>
              </tr>
            </thead>
            <tbody>
              {cfg.levels.map((r, ri) => (
                <tr key={r.lv} className={tb.marks?.includes(r.lv) ? 'cl-new' : ''}>
                  <td>{r.lv}</td>
                  <td>+{r.pb}</td>
                  {tb.cols.map((c) => (
                    <td key={c.uk} className="cl-nw">{cell(c, ri)}</td>
                  ))}
                  <td className="cl-left cl-fe">{r.feats[l]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  return (
    <div className="cl-pane">
      <p className="cl-note">
        {tb.note[l]}
        {tb.marks && (
          <>
            {' '}
            <span className="cl-mark">✦</span> — {tb.mark[l]}
          </>
        )}
      </p>
      <div className="cl-scroll" tabIndex={0}>
        <table className="cl-table">
          <thead>
            <tr>
              <th rowSpan={2}>{T.level}</th>
              {tb.rank && (
                <th rowSpan={2} className="cl-left">
                  {T.rank}
                </th>
              )}
              <th rowSpan={2}>{T.pb}</th>
              {tb.extra && <th rowSpan={2}>{tb.extra[l]}</th>}
              <th rowSpan={2} className="cl-left">{T.feats}</th>
              <th rowSpan={2}>{T.cantrips}</th>
              <th rowSpan={2}>{tb.prepared[l]}</th>
              <th colSpan={9}>{T.slots}</th>
            </tr>
            <tr>
              {Array.from({ length: 9 }, (_, i) => (
                <th key={i} className="cl-s">{i + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cfg.levels.map((r, ri) => (
              <tr key={r.lv} className={r.stage === 1 && r.realm > 0 ? 'cl-new' : ''}>
                <td>{r.lv}</td>
                {tb.rank && (
                  <td className="cl-left">
                    {tb.marks?.has(r.lv) && <span className="cl-mark">✦ </span>}
                    {tb.rank(r.lv, l)}
                  </td>
                )}
                <td>+{r.pb}</td>
                {tb.extra && <td>{tb.extra.values[ri]}</td>}
                <td className="cl-left cl-fe">{r.feats[l]}</td>
                <td>{r.cantrips}</td>
                <td>{r.prepared}</td>
                {r.slots.map((n, i) => (
                  <td key={i} className="cl-s">{n || '—'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Features({ l, cfg }) {
  const T = UI[l]
  return (
    <div className="cl-pane">
      {cfg.features.map((f, i) => (
        <article className="cl-feat" key={i}>
          <header>
            <span className="cl-lv">{T.lvl(f.lv)}</span>
            <h4>{f[l][0]}</h4>
          </header>
          <Rich text={f[l][1]} />
        </article>
      ))}
    </div>
  )
}

function Ranks({ l }) {
  const T = UI[l]
  return (
    <div className="cl-pane">
      {REALMS.map((r, ri) => (
        <section className="cl-realm" key={ri}>
          <header>
            <span className="cl-lv">{T.realmLevels(r.levels[0], r.levels[1])}</span>
            <h4>
              {ri + 1}. {r[l][0]}
            </h4>
          </header>
          <p>{r[l][1]}</p>
          {ri === 0 && (
            <ol className="cl-stages">
              {STAGES.map((s, i) => (
                <li key={i}>
                  <b>{i + 1}</b>
                  <div>
                    <strong>{s[l][0]}</strong>
                    <span>{s[l][1]}</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      ))}
    </div>
  )
}

function Trials({ l }) {
  const T = UI[l]
  return (
    <div className="cl-pane">
      {TRIAL_RULES[l].map((t, i) => (
        <Rich key={i} text={t} />
      ))}
      <div className="cl-trials">
        {TRIALS.map((t) => {
          const [name, text, waves, gift] = t[l]
          const realm = REALMS.find((r) => t.lv >= r.levels[0] && t.lv <= r.levels[1])
          return (
            <article className="cl-trial" key={t.lv}>
              <header>
                <span className="cl-lv">{T.lvl(t.lv)} · {realm[l][0]}</span>
                <h4>{name}</h4>
                <span className="cl-dc">{T.trialDc} {t.dc}</span>
              </header>
              <p>{text}</p>
              <p className="cl-wh">{T.waves}</p>
              <ul>
                {waves.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
              <p>
                <strong className="cl-b">{T.gift}.</strong> {gift}
              </p>
            </article>
          )
        })}
      </div>
    </div>
  )
}

function Paths({ l, cfg, pick }) {
  const T = UI[l]
  const PATHS = cfg.paths
  const [id, setId] = useState(PATHS.some((x) => x.id === pick) ? pick : PATHS[0].id)
  const p = PATHS.find((x) => x.id === id)
  const d = p[l]
  return (
    <div className="cl-pane">
      <div className="cl-picks" role="tablist" aria-label={T.tabs.paths}>
        {PATHS.map((x) => (
          <button key={x.id} role="tab" aria-selected={x.id === id} className={x.id === id ? 'on' : ''} onClick={() => setId(x.id)}>
            <span className="cl-sym">{x.symbol}</span>
            <span>{x[l].name}</span>
          </button>
        ))}
      </div>
      <div className="cl-path" key={id}>
        <h3>{d.name}</h3>
        <p className="g-role">{d.tag}</p>
        <p>{d.intro}</p>
        {d.spells && (
          <>
            <p className="cl-wh">{cfg.pathSpells[l]}</p>
            <ul className="cl-spells">
              {d.spells.map(([lv, list]) => (
                <li key={lv}>
                  <b>{lv}</b> {list}
                </li>
              ))}
            </ul>
          </>
        )}
        {d.feats.map(([lv, name, text]) => (
          <article className="cl-feat" key={lv}>
            <header>
              <span className="cl-lv">{T.lvl(lv)}</span>
              <h4>{name}</h4>
            </header>
            <Rich text={text} />
          </article>
        ))}
        {d.trial && (
          <article className="cl-feat cl-sky">
            <header>
              <h4>{T.pathTrial}</h4>
            </header>
            <p>{d.trial}</p>
          </article>
        )}
      </div>
    </div>
  )
}

// Універсальні блоки для додаткових вкладок класу: text, cards, table
function Blocks({ l, cfg, tab }) {
  return (
    <div className="cl-pane">
      {(cfg.blocksBy?.[tab] || cfg.blocks)[l].map((b, i) => (
        <section className="cl-block" key={i}>
          <h4 className="cl-bt">{b.title}</h4>
          {b.type === 'text' && b.paras.map((t, j) => <Rich key={j} text={t} />)}
          {b.type === 'cards' && (
            <div className="cl-mini-cards">
              {b.items.map(([name, tag, text]) => (
                <article className="cl-feat" key={name}>
                  <header>
                    <span className="cl-lv">{tag}</span>
                    <h4>{name}</h4>
                  </header>
                  <Rich text={text} />
                </article>
              ))}
            </div>
          )}
          {b.type === 'table' && (
            <>
              <div className="cl-scroll" tabIndex={0}>
                <table className="cl-table cl-mini">
                  <thead>
                    <tr>
                      {b.head.map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, ri) => (
                      <tr key={ri}>
                        {row.map((c, ci) => (
                          <td key={ci} className={b.nw?.includes(ci) ? 'cl-nw' : undefined}>{c}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {b.note && <p className="cl-note">{b.note}</p>}
            </>
          )}
        </section>
      ))}
    </div>
  )
}

// Духи Первісного Звіра: вибір духа, його Дар і Подих, далі три етапи еволюції
function Spirits({ l, cfg, pick }) {
  const T = UI[l]
  const [id, setId] = useState(cfg.spirits.some((x) => x.id === pick) ? pick : cfg.spirits[0].id)
  const s = cfg.spirits.find((x) => x.id === id)
  const d = s[l]
  return (
    <div className="cl-pane">
      <div className="cl-picks" role="tablist" aria-label={cfg.meta[l].name}>
        {cfg.spirits.map((x) => (
          <button key={x.id} role="tab" aria-selected={x.id === id} className={x.id === id ? 'on' : ''} onClick={() => setId(x.id)}>
            <span className="cl-sym">{x.symbol}</span>
            <span>{x[l].name}</span>
          </button>
        ))}
      </div>
      <div className="cl-path sp" key={id} style={{ '--sp': s.color }}>
        <header className="sp-top">
          <span className="sp-glyph" aria-hidden="true">{s.symbol}</span>
          <div>
            <h3>{d.name}</h3>
            <p className="g-role">{d.tag}</p>
          </div>
        </header>
        <p>{d.intro}</p>
        <div className="sp-gifts">
          <Rich text={d.gift} />
          <Rich text={d.breath} />
        </div>
        <ol className="sp-stages">
          {s.stages.map((st, i) => {
            const e = st[l]
            return (
              <li key={i} className={`sp-stage sp-s${i + 1}`}>
                <header>
                  <span className="sp-seal" aria-hidden="true">{st.symbol}</span>
                  <div>
                    <span className="cl-lv">{cfg.stageLabel[l](i + 1)}</span>
                    <h4>{e.name}</h4>
                    <p className="g-role">{e.tag}</p>
                  </div>
                </header>
                <dl className="sp-form">
                  {e.form.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="sp-lead">{e.intro}</p>
                {e.feats.map(([lv, name, text]) => (
                  <article className="cl-feat" key={name}>
                    <header>
                      <span className="cl-lv">{T.lvl(lv)}</span>
                      <h4>{name}</h4>
                    </header>
                    <Rich text={text} />
                  </article>
                ))}
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}

const PANES = { spirits: Spirits, overview: Overview, table: Table, features: Features, ranks: Ranks, trials: Trials, paths: Paths, blocks: Blocks }

// Розділ сайту з картками й великим вікном: спільний для класів і рас
function Codex({ id, title, more, items }) {
  const l = useLang()
  const T = UI[l]
  const [openId, setOpenId] = useState(null)
  const [tab, setTab] = useState('overview')
  const [pick, setPick] = useState(null)
  const [mark, setMark] = useState(null)
  const dialogRef = useRef(null)
  const bodyRef = useRef(null)
  const open = openId !== null
  useDialog(dialogRef, open)
  // t.tab — вкладка, t.pick — школа чи дух, t.mark — номер уміння, до якого треба прогорнути
  useOpener(id, (t) => {
    setTab(t.tab || 'overview')
    setPick(t.pick || null)
    setMark(t.mark ?? null)
    setOpenId(t.id)
  })

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpenId(null)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    const b = bodyRef.current
    if (!b) return
    const el = mark != null && b.querySelectorAll('.cl-feat')[mark]
    b.scrollTop = el ? el.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop - 16 : 0
    if (el) el.classList.add('cl-found')
  }, [tab, openId, mark])

  const cfg = items.find((c) => c.meta.id === openId)
  const tabDef = cfg ? cfg.tabs.find(([k]) => k === tab) || cfg.tabs[0] : null
  const Pane = tabDef ? PANES[tabDef[1]] : null
  const img = cfg ? imgs[cfg.meta.image] : null

  return (
    <section className="about showcase" id={id}>
      <h2>{title[l]}</h2>

      <div className="s-grid cl-grid">
        {items.map((c) => (
          <button
            key={c.meta.id}
            className="s-card s-item s-rar rar-legendary cl-card cl-pic"
            data-fx={c.fx}
            onClick={() => {
              setTab('overview')
              setPick(null)
              setMark(null)
              setOpenId(c.meta.id)
            }}
            aria-label={`${T.open}: ${c.meta[l].name}`}
          >
            <span className="g-sym">{c.meta.symbol}</span>
            {imgs[c.meta.image] && <img src={imgs[c.meta.image]} alt={c.meta[l].name} loading="lazy" style={{ objectPosition: c.focus }} />}
            {imgs[c.meta.image] && <LivePic id={c.meta.image} src={imgs[c.meta.image]} focus={c.focus} />}
            <Ambient kind={c.fx} />
            <span className="g-name">
              <strong>{c.meta[l].name}</strong>
              <span>{c.meta[l].sub}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="cl-more">{more[l]}</p>

      {createPortal(
        <AnimatePresence>
          {cfg && (
            <motion.div className="g-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpenId(null)}>
              <motion.div
                ref={dialogRef}
                tabIndex={-1}
                className="g-modal s-modal s-rar rar-legendary cl-modal"
                role="dialog"
                aria-modal="true"
                aria-label={cfg.meta[l].name}
                initial={{ opacity: 0, y: 40, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.97 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                onClick={(e) => e.stopPropagation()}
              >
                <button className="g-close" onClick={() => setOpenId(null)} aria-label={T.close}>
                  ✕
                </button>
                <ModalTools />
                <header className="cl-head">
                  {img && <img className="cl-avatar" src={img} alt="" style={{ objectPosition: cfg.focus }} />}
                  <div>
                    <h3>{cfg.meta[l].name}</h3>
                    <p className="g-role">{cfg.meta[l].sub}</p>
                  </div>
                </header>
                <div className="cl-tabs" role="tablist">
                  {cfg.tabs.map(([k, , label]) => (
                    <button key={k} role="tab" aria-selected={tabDef[0] === k} className={tabDef[0] === k ? 'on' : ''} onClick={() => { setMark(null); setTab(k) }}>
                      {label[l]}
                    </button>
                  ))}
                </div>
                <div className="cl-body" ref={bodyRef}>
                  <Pane key={`${cfg.meta.id}-${tabDef[0]}-${pick}`} l={l} cfg={cfg} tab={tabDef[0]} pick={pick} />
                </div>
              </motion.div>
              <ClassIntro kind={cfg.fx} />
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </section>
  )
}

export default function Classes() {
  return <Codex id="classes" items={CLASSES} title={{ uk: UI.uk.title, ru: UI.ru.title }} more={{ uk: UI.uk.more, ru: UI.ru.more }} />
}

export function Races() {
  return <Codex id="races" items={RACES} title={{ uk: 'Раси', ru: 'Расы' }} more={{ uk: 'Інші раси з’являться пізніше.', ru: 'Другие расы появятся позже.' }} />
}

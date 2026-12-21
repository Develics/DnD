// Панелі «Майстра гри»: бібліотека (персонажі, бестіарій), автопідбір, навігатор, шари/історія/властивості, музика.
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { TYPES, TYPE_COLOR, TYPE_NAME, QUICK, suUrl } from './monstersData'
import { createMusic } from './music'
import { LOCATIONS, LOC_BY_ID, DIFFS, THRESH, MARK_ICONS, MARKS, COLS, ROWS, BOARD_W, BOARD_H, clamp, pickEncounter } from './gmData'
import { Face, norm, musicFiles, charImgs } from './gmShared'

const round2 = (v) => Math.round(v * 100) / 100

// ───────────── Загальне ─────────────
export function Panel({ title, open, onToggle, children, right, grow }) {
  const key = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onToggle()
    }
  }
  return (
    <section className={`gm-panel${open ? ' open' : ''}${grow ? ' grow' : ''}`}>
      <div className="gm-panel-h" onClick={onToggle} onKeyDown={key} role="button" tabIndex={0} aria-expanded={open}>
        <span className="gm-chev" aria-hidden="true">▸</span>
        <b>{title}</b>
        <span className="gm-panel-r" onClick={(e) => e.stopPropagation()}>{right}</span>
      </div>
      <div className="gm-panel-b">
        <div className="gm-panel-in" inert={!open}>
          {children}
        </div>
      </div>
    </section>
  )
}

export function NumField({ value, onCommit, min = 0, max = 99, step = 0.5, label, disabled }) {
  const [draft, setDraft] = useState(null)
  const shown = draft ?? String(round2(value))
  const commit = () => {
    if (draft === null) return
    const n = parseFloat(draft.replace(',', '.'))
    setDraft(null)
    if (Number.isFinite(n)) onCommit(clamp(n, min, max))
  }
  const key = (e) => {
    if (e.key === 'Enter') e.currentTarget.blur()
    else if (e.key === 'Escape') {
      e.stopPropagation()
      setDraft(null)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      onCommit(clamp(value + (e.key === 'ArrowUp' ? step : -step) * (e.shiftKey ? 5 : 1), min, max))
    }
  }
  return (
    <input
      className="gm-num"
      inputMode="decimal"
      aria-label={label}
      value={shown}
      disabled={disabled}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={key}
    />
  )
}

const Stepper = ({ value, min, max, onChange, label, disabled }) => (
  <span className={`gm-step${disabled ? ' off' : ''}`} role="group" aria-label={label}>
    <button type="button" onClick={() => onChange(clamp(value - 1, min, max))} disabled={disabled || value <= min} aria-label="−">
      −
    </button>
    <b aria-live="polite">{value}</b>
    <button type="button" onClick={() => onChange(clamp(value + 1, min, max))} disabled={disabled || value >= max} aria-label="+">
      +
    </button>
  </span>
)

// ───────────── Бібліотека: персонажі ─────────────
export const CharList = memo(function CharList({ l, t, chars, placed, lvlOf, onLvl, onToggle, onDrag, party, renaming, setRenaming, onPic, onReset, onRename, onDelete }) {
  if (!chars.length) return <p className="gm-empty">{t.lib.empty}</p>
  return (
    <>
      <p className="gm-hint">{t.lib.hint}</p>
      <div className="gm-party" aria-live="polite">
        <span>👥 {party.players}</span>
        <span>
          {t.status.party}: LVL {party.avg || '—'}
        </span>
      </div>
      <div className="gm-clist" role="list">
        {chars.map((c) => {
          const on = placed.has(c.id)
          return (
            <div key={c.id} className={`gm-char${on ? ' on' : ''}`} role="listitem">
              <div
                className="gm-char-main"
                role="button"
                tabIndex={0}
                draggable
                onDragStart={(e) => onDrag(e, c.id)}
                onClick={() => onToggle(c.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onToggle(c.id)
                  }
                }}
                title={c[l].name}
              >
                <span className="gm-face" style={{ '--tc': '#d9a441' }}>
                  <Face info={{ emoji: c.symbol, src: c.src || charImgs[c.image] }} />
                </span>
                <span className="gm-ctxt">
                  {renaming === c.id ? (
                    <input
                      className="gm-rename"
                      defaultValue={c[l].name}
                      placeholder={t.lib.namePh}
                      maxLength={40}
                      autoFocus
                      draggable={false}
                      onFocus={(e) => e.target.select()}
                      onClick={(e) => e.stopPropagation()}
                      onBlur={(e) => onRename(c.id, e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation()
                        if (e.key === 'Enter') e.currentTarget.blur()
                        if (e.key === 'Escape') setRenaming(null)
                      }}
                    />
                  ) : (
                    <b>{c[l].name}</b>
                  )}
                  <small>{c[l].kind}</small>
                </span>
                <span className="gm-eye" aria-hidden="true">{on ? '●' : '○'}</span>
              </div>
              <span className="gm-lvlbox">
                <i>LVL</i>
                <Stepper value={lvlOf(c)} min={1} max={20} onChange={(v) => onLvl(c.id, v)} label={`LVL ${c[l].name}`} />
                <span className="gm-cacts">
                <button onClick={() => onPic(c.id)} title={t.lib.pic} aria-label={`${t.lib.pic}: ${c[l].name}`}>📷</button>
                {c.custom && <button onClick={() => setRenaming(c.id)} title={t.lib.rename} aria-label={`${t.lib.rename}: ${c[l].name}`}>✎</button>}
                {c.swapped && <button onClick={() => onReset(c.id)} title={t.lib.reset} aria-label={`${t.lib.reset}: ${c[l].name}`}>↺</button>}
                {c.custom && <button className="del" onClick={() => onDelete(c.id)} title={t.lib.del} aria-label={`${t.lib.del}: ${c[l].name}`}>✕</button>}
                </span>
              </span>
            </div>
          )
        })}
      </div>
    </>
  )
})

// ───────────── Бібліотека: бестіарій ─────────────
const tint = (m) => ({ '--tc': m.custom ? '#d9a441' : TYPE_COLOR[m.type] })

const Row = memo(function Row({ m, l, t, net, onAdd, onDrag, onDelete, onResetPic }) {
  const name = m.name[l]
  const key = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onAdd(m.id)
    }
  }
  return (
    <div className="gm-row" role="listitem" style={tint(m)}>
      <div className="gm-row-add" role="button" tabIndex={0} draggable onClick={() => onAdd(m.id)} onKeyDown={key} onDragStart={(e) => onDrag(e, m.id)} title={m.custom ? name : `${name} · ${m.en}`}>
        <span className="gm-face">
          <Face info={{ src: m.src, emoji: m.emoji, img: net ? m.img : null }} />
        </span>
        <span className="gm-ctxt">
          <b>{name}</b>
          <small>
            {m.custom ? t.mineType : TYPE_NAME[l][m.type]}
            {!m.custom && <i> · CR {m.cr}</i>}
          </small>
        </span>
      </div>
      {m.custom && !m.file && (
        <button className="gm-mini x" onClick={() => onDelete(m.id)} title={t.delCustom} aria-label={t.delCustom}>×</button>
      )}
      {m.pic && (
        <button className="gm-mini" onClick={() => onResetPic(m.id)} title={t.resetPic} aria-label={t.resetPic}>↺</button>
      )}
      {!m.custom && (
        <a className="gm-mini" href={suUrl(m)} target="_blank" rel="noopener noreferrer" title={t.card} aria-label={`${t.card}: ${name}`}>📖</a>
      )}
    </div>
  )
})

export const Bestiary = memo(function Bestiary({ l, t, items, byId, recent, net, onNet, onAdd, onDrag, onDelete, onResetPic }) {
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [tier, setTier] = useState('')
  const [sort, setSort] = useState('name')

  const index = useMemo(
    () =>
      items.map((m) => ({
        m,
        hay: norm(`${m.en || ''} ${m.name.ru} ${m.name.uk} ${m.type ? `${TYPE_NAME.ru[m.type]} ${TYPE_NAME.uk[m.type]}` : ''}`).replace(/[^a-z0-9а-я]+/g, ' '),
      })),
    [items]
  )
  const shown = useMemo(() => {
    const words = norm(q).replace(/[^a-z0-9а-я]+/g, ' ').split(' ').filter(Boolean)
    const collator = new Intl.Collator(l)
    return index
      .filter(({ m, hay }) => {
        if (type === 'mine' ? !m.custom : type && m.type !== type) return false
        if (tier !== '' && (m.custom || m.tier !== Number(tier))) return false
        return words.every((w) => hay.includes(w))
      })
      .map(({ m }) => m)
      .sort((a, b) => {
        if (a.custom !== b.custom) return a.custom ? -1 : 1
        if (sort === 'cr' && !a.custom && a.crv !== b.crv) return a.crv - b.crv
        return collator.compare(a.name[l], b.name[l])
      })
  }, [index, q, type, tier, sort, l])
  const quick = useMemo(
    () => [...recent, ...QUICK.filter((id) => !recent.includes(id))].slice(0, 8).map((id) => byId.get(id)).filter(Boolean),
    [recent, byId]
  )
  const filtered = q || type || tier !== ''
  const hasMine = items.some((m) => m.custom)

  return (
    <div className="gm-bs">
      <p className="gm-hint">{t.lib.hint}</p>
      <div className="gm-quick" role="group" aria-label={t.recent}>
        {quick.map((m) => (
          <button key={m.id} className="gm-q" style={tint(m)} onClick={() => onAdd(m.id)} draggable onDragStart={(e) => onDrag(e, m.id)} title={m.name[l]}>
            <span className="gm-face">
              <Face info={{ src: m.src, emoji: m.emoji, img: net ? m.img : null }} />
            </span>
            <span>{m.name[l]}</span>
          </button>
        ))}
      </div>
      <div className="gm-search">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && q) {
              e.stopPropagation()
              setQ('')
            }
          }}
          placeholder={t.search}
          aria-label={t.search}
          autoComplete="off"
          spellCheck={false}
        />
        {q && (
          <button onClick={() => setQ('')} title={t.clearSearch} aria-label={t.clearSearch}>✕</button>
        )}
      </div>
      <div className="gm-filters">
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label={t.typeLabel}>
          <option value="">{t.allTypes}</option>
          {hasMine && <option value="mine">{t.mine}</option>}
          {TYPES.map((k) => (
            <option key={k} value={k}>{TYPE_NAME[l][k]}</option>
          ))}
        </select>
        <select value={tier} onChange={(e) => setTier(e.target.value)} aria-label={t.crLabel}>
          <option value="">{t.anyCr}</option>
          {t.tiers.map((label, i) => (
            <option key={label} value={i}>{label}</option>
          ))}
        </select>
      </div>
      <div className="gm-meta">
        <span aria-live="polite">{t.count(shown.length, items.length)}</span>
        {filtered && (
          <button
            className="gm-link"
            onClick={() => {
              setQ('')
              setType('')
              setTier('')
            }}
          >
            ↺ {t.reset}
          </button>
        )}
        <span className="gm-seg sm" role="group" aria-label={t.sortBy}>
          <button className={sort === 'name' ? 'on' : ''} onClick={() => setSort('name')} aria-pressed={sort === 'name'}>{t.sortName}</button>
          <button className={sort === 'cr' ? 'on' : ''} onClick={() => setSort('cr')} aria-pressed={sort === 'cr'}>{t.sortCr}</button>
        </span>
      </div>
      <div className="gm-list" role="list">
        {shown.map((m) => (
          <Row key={m.id} m={m} l={l} t={t} net={net} onAdd={onAdd} onDrag={onDrag} onDelete={onDelete} onResetPic={onResetPic} />
        ))}
        {!shown.length && (
          <div className="gm-empty">
            <b>{t.none}</b>
            <span>{t.noneHint}</span>
          </div>
        )}
      </div>
      <div className="gm-credit">
        <span>
          {t.credit}
          <a href="https://dnd.su/bestiary/" target="_blank" rel="noopener noreferrer" title={t.siteTitle}>{t.site}</a>
        </span>
        <button className={`gm-switch${net ? ' on' : ''}`} role="switch" aria-checked={net} onClick={onNet} title={t.netHint}>
          🖼 {t.net}
        </button>
      </div>
    </div>
  )
})

// ───────────── Автопідбір ─────────────
const DIFF_COLORS = ['#4fbf6a', '#f2c230', '#f08a2a', '#e5483a']

export function AutoPanel({ l, t, ui, setUi, loc, setLoc, party, byId, onPlace }) {
  const [enc, setEnc] = useState(null)
  const [replace, setReplace] = useState(true)
  const [spin, setSpin] = useState(0)
  const useMap = ui.autoSrc === 'map' && party.players > 0
  const lvl = useMap ? clamp(party.avg, 1, 20) : ui.lvl
  const players = useMap ? clamp(party.players, 1, 12) : ui.players
  const a = t.auto

  const roll = () => {
    const r = pickEncounter({ loc, lvl, players, diff: ui.diff })
    setEnc({ ...r, loc, lvl, players, diff: ui.diff })
    setSpin((x) => x + 1)
  }

  // межі шкали: легка | середня | складна | смертельна (+ запас)
  const th = THRESH[clamp(lvl, 1, 20)].map((x) => x * players)
  const top = th[3] * 1.5
  const gauge = (v) => `${clamp((v / top) * 100, 0, 100)}%`
  const grad = `linear-gradient(90deg, #6b6b6b 0 ${gauge(th[0])}, ${DIFF_COLORS.map((c, i) => `${c} ${gauge(th[i])} ${i < 3 ? gauge(th[i + 1]) : '100%'}`).join(', ')})`
  const stale = enc && (enc.loc !== loc || enc.lvl !== lvl || enc.players !== players || enc.diff !== ui.diff)
  const locInfo = LOC_BY_ID[loc]

  return (
    <div className="gm-auto">
      <div className="gm-lbl">{a.location}: <b>{locInfo[l]}</b></div>
      <div className="gm-locs" role="radiogroup" aria-label={a.location}>
        {LOCATIONS.map((x) => (
          <button
            key={x.id}
            role="radio"
            aria-checked={loc === x.id}
            className={`gm-loc${loc === x.id ? ' on' : ''}`}
            style={{ '--c': x.c }}
            onClick={() => setLoc(x.id)}
            title={x[l]}
          >
            <span>{x.icon}</span>
            <small>{x[l]}</small>
          </button>
        ))}
      </div>

      <div className="gm-row2">
        <span className="gm-lbl">LVL / {a.players.toLowerCase()}</span>
        <span className="gm-seg sm" role="group">
          <button className={useMap ? 'on' : ''} disabled={party.players === 0} onClick={() => setUi({ autoSrc: 'map' })} aria-pressed={useMap} title={t.auto.avgLvl}>{a.fromMap}</button>
          <button className={!useMap ? 'on' : ''} onClick={() => setUi({ autoSrc: 'manual' })} aria-pressed={!useMap}>✎</button>
        </span>
      </div>
      <div className="gm-grid2">
        <label className="gm-field">
          <span>{a.lvl}</span>
          <Stepper value={lvl} min={1} max={20} disabled={useMap} onChange={(v) => setUi({ lvl: v })} label={a.lvl} />
        </label>
        <label className="gm-field">
          <span>{a.players}</span>
          <Stepper value={players} min={1} max={12} disabled={useMap} onChange={(v) => setUi({ players: v })} label={a.players} />
        </label>
      </div>

      <div className="gm-lbl">{a.diff}</div>
      <div className="gm-seg full" role="group" aria-label={a.diff}>
        {DIFFS.map((d, i) => (
          <button key={d} className={ui.diff === d ? 'on' : ''} style={{ '--c': DIFF_COLORS[i] }} onClick={() => setUi({ diff: d })} aria-pressed={ui.diff === d}>
            {a.diffs[d]}
          </button>
        ))}
      </div>
      <p className="gm-hint">{a.info(lvl, players, a.diffs[ui.diff], th[DIFFS.indexOf(ui.diff)])}</p>

      <button className="gm-btn primary" onClick={roll}>
        <span className="gm-dice" key={spin} aria-hidden="true">🎲</span> {enc ? a.again : a.roll}
      </button>

      {enc && (
        <div className={`gm-enc${stale ? ' stale' : ''}`} aria-live="polite">
          {enc.list.length ? (
            <>
              <ul className="gm-enc-list">
                {enc.list.map((e) => {
                  const m = byId.get(e.id)
                  return (
                    <li key={e.id} style={m ? tint(m) : undefined}>
                      <span className="gm-face">
                        <Face info={{ src: m?.src, emoji: m?.emoji || '👾' }} />
                      </span>
                      <b>{m ? m.name[l] : e.id}</b>
                      <em>× {e.n}</em>
                      <small>CR {e.cr} · {e.xp} {a.xp}</small>
                    </li>
                  )
                })}
              </ul>
              <div className="gm-gauge" aria-hidden="true" style={{ '--w': `${100 - parseFloat(gauge(enc.adj))}%`, '--grad': grad }}>
                {th.map((v, i) => (
                  <i key={i} style={{ left: gauge(v), '--c': DIFF_COLORS[i] }} />
                ))}
                <span className="gm-gauge-mark" style={{ left: gauge(enc.adj) }} />
              </div>
              <div className="gm-enc-sum">
                <span>
                  <b>{a.levels[enc.level]}</b>
                </span>
                <span>
                  {Math.round(enc.base)} → <b>{Math.round(enc.adj)}</b> {a.xp}
                </span>
              </div>
              <label className="gm-check">
                <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> {a.replace}
              </label>
              <button className="gm-btn gold" onClick={() => onPlace(enc, replace)}>⚔ {a.place}</button>
            </>
          ) : (
            <p className="gm-empty">{a.none}</p>
          )}
        </div>
      )}
      <p className="gm-hint dim">{a.tip}</p>
    </div>
  )
}

// ───────────── Навігатор ─────────────
export const Navigator = memo(function Navigator({ scene, view, vp, setView, fit, t, infoColor }) {
  const ref = useRef(null)
  const dragging = useRef(false)
  const goto = (e) => {
    const r = ref.current.getBoundingClientRect()
    const bx = clamp((e.clientX - r.left) / r.width, 0, 1) * BOARD_W
    const by = clamp((e.clientY - r.top) / r.height, 0, 1) * BOARD_H
    setView((v) => ({ ...v, x: vp.w / 2 - bx * v.z, y: vp.h / 2 - by * v.z }), true)
  }
  const vx = clamp((-view.x / view.z) / BOARD_W, 0, 1)
  const vy = clamp((-view.y / view.z) / BOARD_H, 0, 1)
  const vw = clamp(vp.w / view.z / BOARD_W, 0, 1 - vx)
  const vh = clamp(vp.h / view.z / BOARD_H, 0, 1 - vy)
  const cur = LOC_BY_ID[scene.loc] || LOC_BY_ID.glade
  const pct = Math.round(view.z * 100)
  return (
    <div className="gm-nav">
      <div
        className="gm-nav-map"
        ref={ref}
        onPointerDown={(e) => {
          dragging.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          goto(e)
        }}
        onPointerMove={(e) => dragging.current && goto(e)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        role="img"
        aria-label={t.nav}
      >
        <i className="gm-nav-z" style={{ left: 0, right: 0, '--c': cur.c }} />
        {scene.layers.map((L) =>
          L.hidden ? null : (
            <i key={L.uid} className={`gm-nav-dot ${L.kind}`} style={{ left: `${(L.x / COLS) * 100}%`, top: `${(L.y / ROWS) * 100}%`, '--c': infoColor(L), '--s': Math.max(3, (L.size || 1) * 3.2) }} />
          )
        )}
        <b className="gm-nav-view" style={{ left: `${vx * 100}%`, top: `${vy * 100}%`, width: `${vw * 100}%`, height: `${vh * 100}%` }} />
      </div>
      <div className="gm-nav-zoom">
        <button onClick={() => setView((v) => zoomAt(v, vp, 1 / 1.25), true)} aria-label={t.m.zout}>▁</button>
        <input type="range" min="15" max="400" value={pct} onChange={(e) => setView((v) => zoomAt(v, vp, Number(e.target.value) / 100 / v.z), true)} aria-label="zoom" />
        <button onClick={() => setView((v) => zoomAt(v, vp, 1.25), true)} aria-label={t.m.zin}>▆</button>
        <output>{pct}%</output>
        <button onClick={fit} title={t.m.fit} aria-label={t.m.fit}>⤢</button>
      </div>
    </div>
  )
})

// Зміна масштабу навколо центру видимої ділянки
export function zoomAt(v, vp, k, cx = vp.w / 2, cy = vp.h / 2) {
  const z = clamp(v.z * k, 0.15, 4)
  const bx = (cx - v.x) / v.z
  const by = (cy - v.y) / v.z
  return { z, x: cx - bx * z, y: cy - by * z }
}

// ───────────── Шари / Історія / Властивості ─────────────
export function DockPanel({ t, tab, setTab, layers, sel, setSel, infoOf, hist, onJump, onProps, onOrder, onDup, onDel, byChar, lvlOf, onLvl }) {
  const selSet = new Set(sel)
  const selected = layers.filter((x) => selSet.has(x.uid))
  const one = selected.length === 1 ? selected[0] : null
  const click = (e, uid) => {
    if (e.shiftKey || e.ctrlKey || e.metaKey) setSel(selSet.has(uid) ? sel.filter((x) => x !== uid) : [...sel, uid])
    else setSel([uid])
  }
  const nameOf = (L) => {
    const info = infoOf(L)
    return L.name || `${info?.name || '?'}${L.kind === 'mon' && L.n > 1 ? ` ${L.n}` : ''}`
  }

  return (
    <div className="gm-dock-tabs">
      <div className="gm-tabs2" role="tablist">
        {['layers', 'history', 'props'].map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {t.dock[k]}
            {k === 'layers' && <em>{layers.length}</em>}
          </button>
        ))}
      </div>

      {tab === 'layers' && (
        <div className="gm-lyrpanel">
          <div className="gm-ll" role="listbox" aria-multiselectable="true" aria-label={t.dock.layers}>
            {[...layers].reverse().map((L) => {
              const info = infoOf(L)
              if (!info) return null
              const on = selSet.has(L.uid)
              return (
                <div key={L.uid} className={`gm-lrow${on ? ' on' : ''}${L.hidden ? ' hid' : ''}`} role="option" aria-selected={on} onClick={(e) => click(e, L.uid)}>
                  <button className="gm-eyebtn" onClick={(e) => { e.stopPropagation(); onProps([L.uid], { hidden: !L.hidden }, 'vis') }} aria-label={t.props.hide} aria-pressed={L.hidden}>
                    {L.hidden ? '' : '👁'}
                  </button>
                  <span className="gm-face sm" style={{ '--tc': info.tc }}>
                    <Face info={info} />
                  </span>
                  <span className="gm-lname">
                    <b>{nameOf(L)}</b>
                    <small>{t.layerKinds[L.kind]}{L.kind === 'char' ? ` · LVL ${lvlOf(byChar.get(L.ref))}` : ''}</small>
                  </span>
                  {L.locked && <span className="gm-lock" aria-label={t.props.lock}>🔒</span>}
                </div>
              )
            })}
            {!layers.length && <p className="gm-empty">{t.dock.noLayers}</p>}
          </div>
          <div className="gm-ltools">
            <button onClick={() => onOrder(1)} disabled={!sel.length} title={t.m.toFront} aria-label={t.m.toFront}>▲</button>
            <button onClick={() => onOrder(-1)} disabled={!sel.length} title={t.m.toBack} aria-label={t.m.toBack}>▼</button>
            <button onClick={() => onProps(sel, { locked: !(one ? one.locked : selected.every((x) => x.locked)) }, 'lock')} disabled={!sel.length} title={t.m.lock} aria-label={t.m.lock}>🔒</button>
            <button onClick={onDup} disabled={!sel.length} title={t.m.dup} aria-label={t.m.dup}>⧉</button>
            <button onClick={onDel} disabled={!sel.length} title={t.m.del} aria-label={t.m.del} className="del">🗑</button>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="gm-hist" role="listbox" aria-label={t.dock.history}>
          {hist.list.map((h, i) => (
            <button key={i} role="option" aria-selected={i === hist.pos} className={`gm-hrow${i === hist.pos ? ' on' : ''}${i > hist.pos ? ' future' : ''}`} onClick={() => onJump(i)}>
              <span aria-hidden="true">{i === 0 ? '▣' : '◧'}</span>
              {i === 0 ? t.dock.start : `${t.h[h.k] || h.k}${h.d ? ` · ${h.d}` : ''}`}
            </button>
          )).reverse()}
        </div>
      )}

      {tab === 'props' && (
        <div className="gm-props">
          {!selected.length && <p className="gm-empty">{t.dock.none}</p>}
          {selected.length > 0 && (
            <>
              {one && (
                <>
                  <label className="gm-pf">
                    <span>{t.props.name}</span>
                    <input className="gm-text" value={one.name || ''} placeholder={infoOf(one)?.name} onChange={(e) => onProps([one.uid], { name: e.target.value }, 'props', true)} />
                  </label>
                  <div className="gm-pf">
                    <span>{t.props.pos}</span>
                    <span className="gm-pair">
                      <NumField value={one.x} min={0} max={COLS} step={0.5} label="X" onCommit={(v) => onProps([one.uid], { x: v }, 'move')} />
                      <NumField value={one.y} min={0} max={ROWS} step={0.5} label="Y" onCommit={(v) => onProps([one.uid], { y: v }, 'move')} />
                    </span>
                  </div>
                  {one.kind !== 'mark' && (
                    <div className="gm-pf">
                      <span>{t.props.size}</span>
                      <NumField value={one.size || 1} min={0.5} max={10} step={0.5} label={t.props.size} onCommit={(v) => onProps([one.uid], { size: v }, 'props')} />
                    </div>
                  )}
                  {one.kind === 'char' && byChar.get(one.ref) && (
                    <div className="gm-pf">
                      <span>{t.props.lvl}</span>
                      <Stepper value={lvlOf(byChar.get(one.ref))} min={1} max={20} onChange={(v) => onLvl(one.ref, v)} label={t.props.lvl} />
                    </div>
                  )}
                  {one.kind === 'mark' && (
                    <div className="gm-pf">
                      <span>⚑</span>
                      <span className="gm-icons">
                        {MARK_ICONS.map((ic) => (
                          <button key={ic} className={one.icon === ic ? 'on' : ''} onClick={() => onProps([one.uid], { icon: ic }, 'mark')} aria-pressed={one.icon === ic}>{ic}</button>
                        ))}
                      </span>
                    </div>
                  )}
                </>
              )}
              <div className="gm-pf">
                <span>{t.props.opacity}</span>
                <input
                  type="range" min="0.2" max="1" step="0.05" value={one ? one.opacity ?? 1 : selected[0].opacity ?? 1}
                  onChange={(e) => onProps(sel, { opacity: Number(e.target.value) }, 'props', true)}
                  aria-label={t.props.opacity}
                />
              </div>
              <div className="gm-pf">
                <span>{t.props.ring}</span>
                <span className="gm-dots">
                  <button className={`none${!selected[0].color ? ' on' : ''}`} onClick={() => onProps(sel, { color: null }, 'recolor')} aria-label="—" />
                  {MARKS.map((c) => (
                    <button key={c} className={selected[0].color === c ? 'on' : ''} style={{ '--c': c }} onClick={() => onProps(sel, { color: c }, 'recolor')} aria-label={c} />
                  ))}
                </span>
              </div>
              <div className="gm-pchecks">
                <label className="gm-check">
                  <input type="checkbox" checked={selected.every((x) => x.hidden)} onChange={(e) => onProps(sel, { hidden: e.target.checked }, 'vis')} /> {t.props.hide}
                </label>
                <label className="gm-check">
                  <input type="checkbox" checked={selected.every((x) => x.locked)} onChange={(e) => onProps(sel, { locked: e.target.checked }, 'lock')} /> {t.props.lock}
                </label>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

// ───────────── Музика ─────────────
const TRACKS = [
  ['forest', '🌲'],
  ['battle', '⚔️'],
  ['tavern', '🍺'],
  ['city', '🏘️'],
]
export function MusicPanel({ t }) {
  const engine = useRef(null)
  const [now, setNow] = useState(null)
  const [vol, setVol] = useState(0.6)
  const eng = () => {
    if (!engine.current) {
      engine.current = createMusic(musicFiles)
      engine.current.setVolume(vol)
    }
    return engine.current
  }
  useEffect(() => () => engine.current?.stop(), [])
  const toggle = (kind) => {
    const e = eng()
    if (now === kind) {
      e.stop()
      setNow(null)
    } else {
      e.play(kind)
      setNow(kind)
    }
  }
  return (
    <div className="gm-music">
      <div className="gm-tracks">
        {TRACKS.map(([kind, emoji]) => (
          <button key={kind} className={now === kind ? 'on' : ''} onClick={() => toggle(kind)} aria-pressed={now === kind} title={t.tracks[kind]}>
            <span>{emoji}</span>
            <small>{t.tracks[kind]}</small>
            {now === kind && <i className="gm-eq" aria-hidden="true"><b /><b /><b /><b /></i>}
          </button>
        ))}
      </div>
      <div className="gm-vol">
        <button
          onClick={() => {
            engine.current?.stop()
            setNow(null)
          }}
          disabled={!now}
          aria-label={t.stop}
          title={t.stop}
        >
          ■
        </button>
        <input
          type="range" min="0" max="1" step="0.05" value={vol} aria-label={t.volume}
          onChange={(e) => {
            const v = Number(e.target.value)
            setVol(v)
            engine.current?.setVolume(v)
          }}
        />
      </div>
      <p className="gm-now" aria-live="polite">{now ? `${TRACKS.find(([k]) => k === now)[1]} ${t.tracks[now]}` : t.idle}</p>
    </div>
  )
}

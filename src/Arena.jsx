import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { motion } from 'framer-motion'
import { characters, nsUi } from './nineSunsData'
import { fighters, sphereArenaUi } from './sphereData'
import { ALIAS, MONSTERS, QUICK, TYPES, TYPE_COLOR, TYPE_NAME, monUi, suUrl } from './monstersData'
import { createMusic } from './music'
import { useDialog } from './useDialog'
import { imageMap } from './assetMap'
import './world.css'
import './bestiary.css'

// Арена: карта src/assets/worlds/arena-forest.*
// Портрети персонажів: src/assets/characters/<id>.*
// Монстри: список із монстерів dnd.su у src/monstersData.js. Свою картинку монстра можна покласти в
// src/assets/monsters/<id>.png (id — англійська назва через дефіс: goblin, adult-red-dragon …; підійде й назва
// українською чи російською). Файл з іншою назвою додасться як окремий монстр.
// Музика (необов’язково): src/assets/music/forest|battle|tavern|city.*
const load = (files) => imageMap(files)
const worldImgs = load(import.meta.glob('./assets/worlds/*', { eager: true, query: '?url', import: 'default' }))
const charImgs = load(import.meta.glob('./assets/characters/*', { eager: true, query: '?url', import: 'default' }))
const monsterImgs = load(import.meta.glob('./assets/monsters/*', { eager: true, query: '?url', import: 'default' }))
const musicFiles = load(import.meta.glob('./assets/music/*', { eager: true, query: '?url', import: 'default' }))
const arenaImg = worldImgs['arena-forest']

// Дві арени: «Дев’ять сонць» (герої «Дев’яти сонць» + монстри) і «Велике сплетіння сфер» (свої учасники + ті самі монстри).
// Кожна зберігає свої токени в браузері окремо.
const ARENAS = {
  'nine-suns': { store: 'dnd-arena-v1', roster: characters, map: arenaImg, ui: null },
  sphere: {
    store: 'dnd-arena-sphere-v1',
    roster: fighters,
    map: worldImgs['sphere-arena'] || worldImgs['sphere-weave'],
    ui: sphereArenaUi,
  },
}

// Для пошуку й для зіставлення назв файлів: малі літери, укр./рос. літери зведені докупи, без розділових знаків
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[іїє]/g, (c) => ({ і: 'и', ї: 'и', є: 'е' })[c])
    .replace(/ґ/g, 'г')
    .replace(/[’'`ʼ]/g, '')
const keyOf = (s) =>
  norm(s)
    .replace(/[^a-z0-9а-я]+/g, '-')
    .replace(/^-+|-+$/g, '')
const pretty = (s) => {
  const x = s.replace(/[-_]+/g, ' ').trim()
  return x.charAt(0).toUpperCase() + x.slice(1)
}

// назва → id монстра (англійська, українська, російська)
const BY_KEY = new Map()
for (const m of MONSTERS) for (const k of [m.id, keyOf(m.name.ru), keyOf(m.name.uk)]) if (!BY_KEY.has(k)) BY_KEY.set(k, m.id)
const idForName = (s) => ALIAS[keyOf(s)] || BY_KEY.get(keyOf(s)) || null

// Файли з assets/monsters: або замінюють іконку монстра зі списку, або стають окремими «своїми» монстрами
const ASSET = {}
const FILE_MONSTERS = []
for (const [key, src] of Object.entries(monsterImgs)) {
  const id = idForName(key)
  if (id) ASSET[id] = src
  else FILE_MONSTERS.push({ id: key, src, name: { uk: pretty(key), ru: pretty(key) }, custom: true, file: true })
}
const BASE = MONSTERS.map((m) => (ASSET[m.id] ? { ...m, src: ASSET[m.id] } : m))

const MARKS = ['#e5483a', '#f2c230', '#4fbf6a', '#4a90ff', '#a65cf0']
const TRACKS = [
  ['forest', '🌲'],
  ['battle', '⚔️'],
  ['tavern', '🍺'],
  ['city', '🏘️'],
]

const clamp = (v) => Math.min(1, Math.max(0, v))

// Стан арени (токени й завантажені монстри) зберігається в браузері
const readStore = (key) => {
  try {
    const d = JSON.parse(localStorage.getItem(key))
    // токени старих монстрів («dragon», «slime») переходять на нових
    const fix = (tk) => (tk.kind === 'mon' && ALIAS[tk.ref] ? { ...tk, ref: ALIAS[tk.ref] } : tk)
    return {
      tokens: Array.isArray(d?.tokens) ? d.tokens.map(fix) : [],
      uploaded: Array.isArray(d?.uploaded) ? d.uploaded : [],
      pics: d?.pics && typeof d.pics === 'object' && !Array.isArray(d.pics) ? d.pics : {},
      recent: Array.isArray(d?.recent) ? d.recent.map((id) => ALIAS[id] || id).slice(0, 12) : [],
      net: d?.net !== false, // картинки з dnd.su: увімкнені, доки користувач не вимкне
    }
  } catch {
    return { tokens: [], uploaded: [], pics: {}, recent: [], net: true }
  }
}

// Картинка з dnd.su лежить поверх емодзі: якщо вона не завантажилась (немає мережі, сайт закрив доступ), емодзі лишається видимим.
// Якщо перші 8 спроб поспіль провалились і жодна не вдалась, зовнішні картинки вимикаються до перезавантаження сторінки.
const suLoad = { ok: 0, bad: 0, failed: new Set(), subs: new Set() }
const suDown = () => suLoad.ok === 0 && suLoad.bad >= 8
const suWatch = (fn) => {
  suLoad.subs.add(fn)
  return () => suLoad.subs.delete(fn)
}

function Remote({ src }) {
  const down = useSyncExternalStore(suWatch, suDown)
  if (down || suLoad.failed.has(src)) return null
  return (
    <img
      className="su-img"
      src={src}
      alt=""
      draggable={false}
      loading="lazy"
      decoding="async"
      onLoad={() => {
        suLoad.ok += 1
      }}
      onError={(e) => {
        suLoad.bad += 1
        suLoad.failed.add(src)
        e.currentTarget.style.display = 'none'
        if (suDown()) suLoad.subs.forEach((fn) => fn())
      }}
    />
  )
}

// Зменшує завантажену картинку до 192×192 (WebP, а якщо браузер не вміє — PNG), щоб вона вміщалась у localStorage
const toThumb = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const s = 192
      const c = document.createElement('canvas')
      c.width = s
      c.height = s
      const r = Math.max(s / img.width, s / img.height)
      const w = img.width * r
      const h = img.height * r
      c.getContext('2d').drawImage(img, (s - w) / 2, (s - h) / 2, w, h)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/webp', 0.9))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('bad image'))
    }
    img.src = url
  })

function MusicBar({ t }) {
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
  const stop = () => {
    engine.current?.stop()
    setNow(null)
  }
  const onVol = (e) => {
    const v = Number(e.target.value)
    setVol(v)
    engine.current?.setVolume(v)
  }

  return (
    <div className="ar-music" aria-label={t.music}>
      <div className="ar-bar">
        {TRACKS.map(([kind, emoji]) => (
          <button
            key={kind}
            className={`ar-round${now === kind ? ' on' : ''}`}
            onClick={() => toggle(kind)}
            aria-pressed={now === kind}
            title={t.tracks[kind]}
            aria-label={t.tracks[kind]}
          >
            {emoji}
          </button>
        ))}
        <button className="ar-round stop" onClick={stop} disabled={!now} title={t.stop} aria-label={t.stop}>
          ■
        </button>
        <label className="ar-vol" title={t.volume}>
          🔊
          <input type="range" min="0" max="1" step="0.05" value={vol} onChange={onVol} aria-label={t.volume} />
        </label>
      </div>
      <p className="ar-now" aria-live="polite">
        {now ? `${TRACKS.find(([k]) => k === now)[1]} ${t.tracks[now]}` : t.idle}
      </p>
    </div>
  )
}

function Token({ tk, info, selected, boardRef, t, onSelect, onMove, onColor, onRemove }) {
  const grab = useRef(null)

  const down = (e) => {
    if (e.button !== undefined && e.button !== 0) return
    e.stopPropagation()
    const r = boardRef.current.getBoundingClientRect()
    grab.current = { ox: (e.clientX - r.left) / r.width - tk.x, oy: (e.clientY - r.top) / r.height - tk.y }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    onSelect(tk.uid)
  }
  const move = (e) => {
    if (!grab.current) return
    const r = boardRef.current.getBoundingClientRect()
    onMove(tk.uid, clamp((e.clientX - r.left) / r.width - grab.current.ox), clamp((e.clientY - r.top) / r.height - grab.current.oy))
  }
  const up = (e) => {
    grab.current = null
    e.currentTarget.releasePointerCapture?.(e.pointerId)
  }

  return (
    <div
      className={`ar-token ${tk.kind}${selected ? ' sel' : ''}`}
      style={{ left: `${tk.x * 100}%`, top: `${tk.y * 100}%`, zIndex: tk.z, '--ring': tk.color || undefined }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <span className="ar-tface">
        {info.src ? (
          <img src={info.src} alt="" draggable={false} />
        ) : (
          <>
            <span>{info.emoji}</span>
            {info.img && <Remote src={info.img} />}
          </>
        )}
      </span>
      {tk.kind === 'mon' && <span className="ar-tnum">{tk.n}</span>}
      <span className="ar-tlabel">{info.name}</span>
      {selected && (
        <div className={`ar-tools${tk.y < 0.2 ? ' below' : ''}`} onPointerDown={(e) => e.stopPropagation()}>
          <button className={`ar-dot none${tk.color ? '' : ' on'}`} onClick={() => onColor(tk.uid, null)} aria-label="—" />
          {MARKS.map((c) => (
            <button
              key={c}
              className={`ar-dot${tk.color === c ? ' on' : ''}`}
              style={{ '--c': c }}
              onClick={() => onColor(tk.uid, c)}
              aria-label={c}
            />
          ))}
          {info.url && (
            <a className="ar-doc" href={info.url} target="_blank" rel="noopener noreferrer" title={t.card} aria-label={t.card}>
              📖
            </a>
          )}
          <button className="ar-del" onClick={() => onRemove(tk.uid)} title={t.remove} aria-label={t.remove}>
            🗑
          </button>
        </div>
      )}
    </div>
  )
}

const faceOf = (m, net) =>
  m.src ? (
    <img src={m.src} alt="" draggable={false} loading="lazy" />
  ) : (
    <>
      <span>{m.emoji}</span>
      {net && m.img && <Remote src={m.img} />}
    </>
  )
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
    <div className="bs-row" role="listitem" style={tint(m)}>
      <div
        className="bs-add"
        role="button"
        tabIndex={0}
        draggable
        onClick={() => onAdd(m.id)}
        onKeyDown={key}
        onDragStart={(e) => onDrag(e, m.id)}
        title={m.custom ? name : `${name} · ${m.en}`}
      >
        <span className="bs-face">{faceOf(m, net)}</span>
        <span className="bs-txt">
          <b>{name}</b>
          <small>
            {m.custom ? t.mineType : TYPE_NAME[l][m.type]}
            {!m.custom && (
              <>
                {' · '}
                <i>CR {m.cr}</i>
              </>
            )}
          </small>
        </span>
      </div>
      {m.custom && !m.file && (
        <button className="bs-btn x" onClick={() => onDelete(m.id)} title={t.delCustom} aria-label={t.delCustom}>
          ×
        </button>
      )}
      {m.pic && (
        <button className="bs-btn" onClick={() => onResetPic(m.id)} title={t.resetPic} aria-label={t.resetPic}>
          ↺
        </button>
      )}
      {!m.custom && (
        <a className="bs-btn" href={suUrl(m)} target="_blank" rel="noopener noreferrer" title={t.card} aria-label={`${t.card}: ${name}`}>
          📖
        </a>
      )}
    </div>
  )
})

// Список монстрів: пошук, фільтри за типом і небезпекою, сортування. Стан фільтрів живе тут,
// тому набір тексту не перемальовує всю арену.
const Bestiary = memo(function Bestiary({ l, t, items, byId, recent, net, onNet, onAdd, onDrag, onDelete, onResetPic }) {
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [tier, setTier] = useState('')
  const [sort, setSort] = useState('name')

  const index = useMemo(
    () =>
      items.map((m) => ({
        m,
        hay: norm(`${m.en || ''} ${m.name.ru} ${m.name.uk} ${m.type ? `${TYPE_NAME.ru[m.type]} ${TYPE_NAME.uk[m.type]}` : ''}`).replace(
          /[^a-z0-9а-я]+/g,
          ' '
        ),
      })),
    [items]
  )

  const shown = useMemo(() => {
    const words = norm(q)
      .replace(/[^a-z0-9а-я]+/g, ' ')
      .split(' ')
      .filter(Boolean)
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
    () =>
      [...recent, ...QUICK.filter((id) => !recent.includes(id))]
        .slice(0, 8)
        .map((id) => byId.get(id))
        .filter(Boolean),
    [recent, byId]
  )

  const filtered = q || type || tier !== ''
  const reset = () => {
    setQ('')
    setType('')
    setTier('')
  }
  const hasMine = items.some((m) => m.custom)

  return (
    <>
      <p className="ar-hint">{t.monHint}</p>

      <div className="bs-quick" role="group" aria-label={t.recent}>
        {quick.map((m) => (
          <button
            key={m.id}
            className="bs-q"
            style={tint(m)}
            onClick={() => onAdd(m.id)}
            draggable
            onDragStart={(e) => onDrag(e, m.id)}
            title={m.name[l]}
          >
            <span className="bs-face">{faceOf(m, net)}</span>
            <span className="bs-qn">{m.name[l]}</span>
          </button>
        ))}
      </div>

      <div className="bs-search">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            // Esc спершу очищає пошук і лише потім закриває арену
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
          <button className="bs-clear" onClick={() => setQ('')} title={t.clearSearch} aria-label={t.clearSearch}>
            ✕
          </button>
        )}
      </div>

      <div className="bs-filters">
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label={t.typeLabel}>
          <option value="">{t.allTypes}</option>
          {hasMine && <option value="mine">{t.mine}</option>}
          {TYPES.map((k) => (
            <option key={k} value={k}>
              {TYPE_NAME[l][k]}
            </option>
          ))}
        </select>
        <select value={tier} onChange={(e) => setTier(e.target.value)} aria-label={t.crLabel}>
          <option value="">{t.anyCr}</option>
          {t.tiers.map((label, i) => (
            <option key={label} value={i}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="bs-meta">
        <span aria-live="polite">{t.count(shown.length, items.length)}</span>
        {filtered && (
          <button className="bs-reset" onClick={reset}>
            ↺ {t.reset}
          </button>
        )}
        <span className="bs-sort" role="group" aria-label={t.sortBy}>
          <button className={sort === 'name' ? 'on' : ''} onClick={() => setSort('name')} aria-pressed={sort === 'name'}>
            {t.sortName}
          </button>
          <button className={sort === 'cr' ? 'on' : ''} onClick={() => setSort('cr')} aria-pressed={sort === 'cr'}>
            {t.sortCr}
          </button>
        </span>
      </div>

      <div className="bs-list" role="list">
        {shown.map((m) => (
          <Row key={m.id} m={m} l={l} t={t} net={net} onAdd={onAdd} onDrag={onDrag} onDelete={onDelete} onResetPic={onResetPic} />
        ))}
        {!shown.length && (
          <div className="bs-empty">
            <b>{t.none}</b>
            <span>{t.noneHint}</span>
          </div>
        )}
      </div>

      <div className="bs-credit">
        <span>
          {t.credit}
          <a href="https://dnd.su/bestiary/" target="_blank" rel="noopener noreferrer" title={t.siteTitle}>
            {t.site}
          </a>
        </span>
        <button className={`bs-net${net ? ' on' : ''}`} role="switch" aria-checked={net} onClick={onNet} title={t.netHint}>
          🖼 {t.net}
        </button>
      </div>
    </>
  )
})

export default function Arena({ l, onBack, onClose, world = 'nine-suns' }) {
  const cfg = ARENAS[world] || ARENAS['nine-suns']
  const t = useMemo(() => ({ ...nsUi[l], ...monUi[l], ...cfg.ui?.[l] }), [l, cfg])
  // токени учасників, яких уже немає в списку цієї арени, не показуємо
  const [st, setSt] = useState(() => {
    const s = readStore(cfg.store)
    return { ...s, tokens: s.tokens.filter((tk) => tk.kind !== 'char' || cfg.roster.some((c) => c.id === tk.ref)) }
  })
  const [sel, setSel] = useState(null)
  const [tab, setTab] = useState(cfg.roster.length ? 'chars' : 'mon')
  const boardRef = useRef(null)
  const fileRef = useRef(null)
  const dialogRef = useRef(null)
  useDialog(dialogRef, true)

  // «Свої» (завантажені й файли з assets) стоять першими, далі весь бестіарій
  const items = useMemo(
    () => [
      ...st.uploaded.map((u) => ({ id: u.id, src: u.src, name: { uk: u.name, ru: u.name }, en: '', custom: true })),
      ...FILE_MONSTERS,
      ...BASE.map((m) => (st.pics[m.id] ? { ...m, src: st.pics[m.id], pic: true } : m)),
    ],
    [st.uploaded, st.pics]
  )
  const byId = useMemo(() => new Map(items.map((m) => [m.id, m])), [items])

  // Save with a small delay so dragging does not write to storage on every move
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        localStorage.setItem(cfg.store, JSON.stringify(st))
      } catch {
        // storage may be full or unavailable
      }
    }, 400)
    return () => clearTimeout(id)
  }, [st, cfg.store])

  useEffect(() => {
    if (!sel) return
    const onKey = (e) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) {
        setSt((s) => ({ ...s, tokens: s.tokens.filter((tk) => tk.uid !== sel) }))
        setSel(null)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [sel])

  const infoOf = (tk) => {
    if (tk.kind === 'char') {
      const c = cfg.roster.find((x) => x.id === tk.ref)
      return c ? { name: c[l].name, src: charImgs[c.image], emoji: c.symbol } : null
    }
    const m = byId.get(ALIAS[tk.ref] || tk.ref)
    return m ? { name: m.name[l], src: m.src, emoji: m.emoji || '👾', img: st.net ? m.img : null, url: m.custom ? null : suUrl(m) } : null
  }

  const addToken = useCallback(
    (kind, ref, x, y) =>
      setSt((s) => {
        const n = s.tokens.filter((tk) => tk.kind === kind && tk.ref === ref).length + 1
        const z = Math.max(0, ...s.tokens.map((tk) => tk.z)) + 1
        const uid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
        const px = x ?? 0.5 + (Math.random() - 0.5) * 0.25
        const py = y ?? 0.5 + (Math.random() - 0.5) * 0.25
        const recent = kind === 'mon' ? [ref, ...s.recent.filter((r) => r !== ref)].slice(0, 12) : s.recent
        return { ...s, recent, tokens: [...s.tokens, { uid, kind, ref, x: px, y: py, z, n, color: null }] }
      }),
    []
  )
  const addMonster = useCallback((id) => addToken('mon', id), [addToken])
  const toggleNet = useCallback(() => setSt((s) => ({ ...s, net: !s.net })), [])

  const placed = (id) => st.tokens.some((tk) => tk.kind === 'char' && tk.ref === id)

  const toggleChar = (id) => {
    if (placed(id)) setSt((s) => ({ ...s, tokens: s.tokens.filter((tk) => !(tk.kind === 'char' && tk.ref === id)) }))
    else addToken('char', id)
  }

  const moveToken = (uid, x, y) => setSt((s) => ({ ...s, tokens: s.tokens.map((tk) => (tk.uid === uid ? { ...tk, x, y } : tk)) }))
  const selectToken = (uid) => {
    setSel(uid)
    setSt((s) => {
      const z = Math.max(0, ...s.tokens.map((tk) => tk.z)) + 1
      return { ...s, tokens: s.tokens.map((tk) => (tk.uid === uid ? { ...tk, z } : tk)) }
    })
  }
  const colorToken = (uid, color) => setSt((s) => ({ ...s, tokens: s.tokens.map((tk) => (tk.uid === uid ? { ...tk, color } : tk)) }))
  const removeToken = (uid) => {
    setSt((s) => ({ ...s, tokens: s.tokens.filter((tk) => tk.uid !== uid) }))
    setSel(null)
  }
  const clearAll = () => {
    if (st.tokens.length && window.confirm(t.clearAsk)) {
      setSt((s) => ({ ...s, tokens: [] }))
      setSel(null)
    }
  }

  // Файл з назвою монстра зі списку (goblin.png, «Гоблін.png») міняє його іконку, інший — додає нового монстра
  const upload = async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    const added = []
    const pics = {}
    for (const f of files) {
      try {
        const base = f.name.replace(/\.[^.]+$/, '')
        const src = await toThumb(f)
        const id = idForName(base)
        if (id) pics[id] = src
        else added.push({ id: `u-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name: pretty(base), src })
      } catch {
        // not an image: skip
      }
    }
    if (added.length || Object.keys(pics).length) {
      setSt((s) => ({ ...s, uploaded: [...s.uploaded, ...added], pics: { ...s.pics, ...pics } }))
      if (added.length) setTab('mon')
    }
  }
  const deleteCustom = useCallback(
    (id) =>
      setSt((s) => ({
        ...s,
        uploaded: s.uploaded.filter((u) => u.id !== id),
        tokens: s.tokens.filter((tk) => !(tk.kind === 'mon' && tk.ref === id)),
        recent: s.recent.filter((r) => r !== id),
      })),
    []
  )
  const resetPic = useCallback(
    (id) =>
      setSt((s) => {
        const pics = { ...s.pics }
        delete pics[id]
        return { ...s, pics }
      }),
    []
  )

  const onDrop = (e) => {
    e.preventDefault()
    let d
    try {
      d = JSON.parse(e.dataTransfer.getData('text/plain'))
    } catch {
      return
    }
    if (!d?.kind || !d?.ref) return
    if (d.kind === 'char' && placed(d.ref)) return
    const r = boardRef.current.getBoundingClientRect()
    addToken(d.kind, d.ref, clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height))
  }
  const dragStart = (kind, ref) => (e) => e.dataTransfer.setData('text/plain', JSON.stringify({ kind, ref }))
  const dragMonster = useCallback((e, id) => e.dataTransfer.setData('text/plain', JSON.stringify({ kind: 'mon', ref: id })), [])

  return (
    <motion.div className="w-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        ref={dialogRef}
        tabIndex={-1}
        className="w-modal ar-modal"
        role="dialog"
        aria-modal="true"
        aria-label={t.arena}
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="g-close" onClick={onClose} aria-label={t.close}>
          ✕
        </button>
        <div className="w-scroll">
          <div className="ar-head">
            <button className="ar-back" onClick={onBack}>
              ◀ {t.back}
            </button>
            <div className="ar-title">
              <h3>{t.arena}</h3>
              <p className="w-tag">{t.arenaSub}</p>
            </div>
            <MusicBar t={t} />
          </div>

          <div className="ar-main">
            <div
              className="ar-board"
              ref={boardRef}
              onPointerDown={() => setSel(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
            >
              {cfg.map && <img src={cfg.map} alt={t.arenaSub} draggable={false} />}
              {st.tokens.map((tk) => {
                const info = infoOf(tk)
                return info ? (
                  <Token
                    key={tk.uid}
                    tk={tk}
                    info={info}
                    selected={sel === tk.uid}
                    boardRef={boardRef}
                    t={t}
                    onSelect={selectToken}
                    onMove={moveToken}
                    onColor={colorToken}
                    onRemove={removeToken}
                  />
                ) : null
              })}
            </div>

            <aside className="ar-tray bs-tray">
              <div className="ar-tabs" role="tablist">
                <button
                  role="tab"
                  aria-selected={tab === 'chars'}
                  className={`ar-tab${tab === 'chars' ? ' on' : ''}`}
                  onClick={() => setTab('chars')}
                >
                  {t.characters}
                  {cfg.roster.length > 0 && (
                    <>
                      {' '}
                      <em>{cfg.roster.length}</em>
                    </>
                  )}
                </button>
                <button
                  role="tab"
                  aria-selected={tab === 'mon'}
                  className={`ar-tab${tab === 'mon' ? ' on' : ''}`}
                  onClick={() => setTab('mon')}
                >
                  {t.monsters} <em>{items.length}</em>
                </button>
              </div>

              <div className="bs-panel" hidden={tab !== 'chars'} role="tabpanel">
                {cfg.roster.length ? <p className="ar-hint">{t.trayHint}</p> : <p className="ar-empty">{t.emptyRoster}</p>}
                <div className="ar-chips">
                  {cfg.roster.map((c) => (
                    <div key={c.id} className="ar-chipwrap">
                      <button
                        className={`ar-chip${placed(c.id) ? ' on' : ''}`}
                        onClick={() => toggleChar(c.id)}
                        draggable
                        onDragStart={dragStart('char', c.id)}
                        title={placed(c.id) ? t.remove : c[l].name}
                      >
                        <span className="ar-cface">
                          <span>{c.symbol}</span>
                          {charImgs[c.image] && <img src={charImgs[c.image]} alt="" draggable={false} loading="lazy" />}
                        </span>
                        <span className="ar-cname">{c[l].name}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bs-panel bs-mon" hidden={tab !== 'mon'} role="tabpanel">
                <Bestiary
                  l={l}
                  t={t}
                  items={items}
                  byId={byId}
                  recent={st.recent}
                  net={st.net}
                  onNet={toggleNet}
                  onAdd={addMonster}
                  onDrag={dragMonster}
                  onDelete={deleteCustom}
                  onResetPic={resetPic}
                />
              </div>

              <div className="bs-foot">
                <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={upload} />
                <button className="ar-action" onClick={() => fileRef.current?.click()} title={t.uploadHint}>
                  {t.upload}
                </button>
                <button className="ar-action danger" onClick={clearAll} disabled={!st.tokens.length}>
                  {t.clear}
                </button>
              </div>
            </aside>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

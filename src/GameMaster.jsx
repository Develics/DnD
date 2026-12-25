import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { characters, nsUi } from './nineSunsData'
import { ALIAS, TYPE_COLOR, monUi, suUrl } from './monstersData'
import { useDialog } from './useDialog'
import { LOCATIONS, LOC_BY_ID, gmUi, COLS, ROWS, BOARD_W, BOARD_H, MARKS, MARK_ICONS, FT, clamp } from './gmData'
import { BASE, FILE_MONSTERS, charImgs, idForName, keyOf, pretty, toThumb, sizeFor, uid, readStore, writeStore, sanitizeScene, splitLegacy, emptyScene, packGame, unpackGame, download, WORLDS } from './gmShared'
import { SunEmblem, WeaveEmblem } from './gmArt'
import Board, { Rulers, rulerText } from './gmBoard'
import { useRoomHost, NetModal } from './gmOnline'
import { CityList, NPC_COLOR, npcInfo } from './gmCities'
import { NPCS } from './worldCities'
import { MAX_PER_PLAYER, MAX_STROKES, PEN_COLORS, PEN_SIZES, PenOptions, cleanStroke, drawKey } from './gmDraw'
import { Panel, CharList, Bestiary, AutoPanel, Navigator, DockPanel, zoomAt } from './gmPanels'
import { MusicDock, MusicPanel, useGmMusic } from './gmMusic'
import './gamemaster.css'

// «Майстер гри»: повноекранне вікно поверх сайту в стилі Photoshop.
// Персонажі беруться з characters у src/nineSunsData.js: нові герої «Дев’яти великих сонць» з’являються тут самі.
// Рівень (LVL) героя: поле lvl у nineSunsData.js (необов’язкове) або число, яке задає Майстер у вікні.

const TOOLS = ['move', 'hand', 'zoom', 'mark', 'pen', 'ruler', 'erase']
const NO_STROKES = []
// Фігури лінійки: лінія міряє відстань, решта показують зону атаки
const SHAPES = ['line', 'cone', 'square', 'circle']
const KEYS = { KeyV: 'move', KeyH: 'hand', KeyZ: 'zoom', KeyM: 'mark', KeyB: 'pen', KeyU: 'ruler', KeyE: 'erase' }

const ICON = {
  move: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
  hand: 'M8 13V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7c0 4-2 7-6 7-3 0-4-1.5-6-4l-1.5-2.5a1.5 1.5 0 0 1 2.4-1.7L8 14',
  zoom: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21M8 10.5h5M10.5 8v5',
  mark: 'M12 21s-6-5.6-6-10a6 6 0 0 1 12 0c0 4.4-6 10-6 10zM12 8.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  pen: 'M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19zM14.5 6l3.5 3.5',
  ruler: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
  line: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
  cone: 'M3.5 12L20 4.5v15z',
  square: 'M5 5h14v14H5z',
  circle: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
  erase: 'M20 20H9M5 15l8-8a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3l-6 6H9z',
}
const Icon = ({ k }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICON[k]} />
  </svg>
)

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function Splash({ t, onDone }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const a = setInterval(() => setI((x) => Math.min(x + 1, t.loading.length - 1)), 300)
    const b = setTimeout(onDone, 1550)
    return () => {
      clearInterval(a)
      clearTimeout(b)
    }
  }, [t, onDone])
  return (
    <motion.div className="gm-splash" initial={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.05 }} transition={{ duration: 0.45 }} onClick={onDone} role="status">
      <div className="gm-splash-art" aria-hidden="true">
        <SunEmblem size={110} />
        <WeaveEmblem size={110} />
      </div>
      <h1>{t.title}</h1>
      <p>{t.loading[i]}</p>
      <div className="gm-splash-bar" aria-hidden="true"><i /></div>
      <small>{t.sunFull}</small>
    </motion.div>
  )
}

function MenuBar({ menus, open, setOpen }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(null)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open, setOpen])
  const run = (it) => {
    if (it.dis) return
    setOpen(null)
    it.act?.()
  }
  const Item = ({ it }) =>
    it.sep ? (
      <hr />
    ) : (
      <div className={`gm-mi-wrap${it.sub ? ' has-sub' : ''}`}>
        <button role="menuitem" className="gm-mitem" disabled={it.dis} onClick={() => !it.sub && run(it)} aria-haspopup={it.sub ? 'menu' : undefined}>
          <span className="gm-ck">{it.on ? '✓' : ''}</span>
          <span className="gm-ml">{it.label}</span>
          <span className="gm-sc">{it.sub ? '▸' : it.sc}</span>
        </button>
        {it.sub && (
          <div className="gm-dd sub" role="menu">
            {it.sub.map((s, i) => (
              <Item key={i} it={s} />
            ))}
          </div>
        )}
      </div>
    )
  return (
    <nav className="gm-menubar" ref={ref} role="menubar">
      {menus.map((m) => (
        <div key={m.id} className={`gm-mi${open === m.id ? ' on' : ''}`}>
          <button
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={open === m.id}
            onClick={() => setOpen(open === m.id ? null : m.id)}
            onPointerEnter={() => open && setOpen(m.id)}
          >
            {m.label}
          </button>
          {open === m.id && (
            <div className="gm-dd" role="menu">
              {m.items.map((it, i) => (
                <Item key={i} it={it} />
              ))}
            </div>
          )}
        </div>
      ))}
    </nav>
  )
}

// onReload — відкрити вікно заново з іншою грою (після «Відкрити гру з файлу»).
// app — лише в програмі: { name — назва гри, file — пункти меню «Файл», sites — адреси сайту для гравців }.
export default function GameMaster({ l, onClose, onReload, app }) {
  const t = useMemo(() => ({ ...nsUi[l], ...monUi[l], ...gmUi[l] }), [l])
  const rootRef = useRef(null)
  useDialog(rootRef, true)

  // ───── стан ─────
  const init = useRef(null)
  if (!init.current) {
    const s = readStore()
    const known = (id) => characters.some((c) => c.id === id) || s.lib.people.some((p) => p.id === id)
    for (const w of WORLDS) s.scenes[w] = { ...s.scenes[w], layers: s.scenes[w].layers.filter((x) => (x.kind !== 'char' || known(x.ref)) && (x.kind !== 'npc' || NPCS.has(x.ref))) }
    if (typeof window !== 'undefined' && window.innerWidth < 900) s.ui = { ...s.ui, dockLib: false, dockRight: false }
    init.current = s
  }
  // у кожної карти (Сонце, Велике сплетіння сфер) своя історія дій
  const [hists, setHists] = useState(() => Object.fromEntries(WORLDS.map((w) => [w, { list: [{ k: 'start', scene: init.current.scenes[w] }], pos: 0 }])))
  const [lib, setLib] = useState(init.current.lib)
  // Персонажі: герої з nineSunsData (з можливою новою картинкою) + «свої», яких додав Майстер
  const chars = useMemo(
    () => [
      ...characters.map((c) => ({ ...c, src: lib.cpics[c.id] || charImgs[c.image] || null, swapped: !!lib.cpics[c.id] })),
      ...lib.people.map((p) => ({ id: p.id, symbol: '🧙', src: p.src, custom: true, uk: { name: p.name, kind: t.lib.mine }, ru: { name: p.name, kind: t.lib.mine } })),
    ],
    [lib.cpics, lib.people, t]
  )
  const [lvls, setLvls] = useState(init.current.lvls)
  const [ui, setUiState] = useState(init.current.ui)
  const setUi = useCallback((p) => setUiState((u) => ({ ...u, ...(typeof p === 'function' ? p(u) : p) })), [])
  const [draws, setDraws] = useState(init.current.draws) // малюнки олівцем: { 'світ:локація': [лінії] }
  const [pen, setPen] = useState({ c: PEN_COLORS[0], w: PEN_SIZES[1] })
  const [sel, setSelRaw] = useState([])
  const [tool, setTool] = useState('move')
  const [panHeld, setPanHeld] = useState(false)
  const [markIcon, setMarkIcon] = useState('📍')
  const [markColor, setMarkColor] = useState(MARKS[0])
  const [ruler, setRuler] = useState(null)
  const [rulerShape, setRulerShape] = useState('line')
  const [fly, setFly] = useState(null) // меню фігур біля лінійки: null або { x, y } у координатах .gm-body
  const [renaming, setRenaming] = useState(null)
  const [menu, setMenu] = useState(null)
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState(null)
  const [ready, setReady] = useState(() => reduced())
  const [view, setViewRaw] = useState({ z: 0.6, x: 40, y: 30 })
  const [vp, setVp] = useState({ w: 800, h: 500 })
  const auto = useRef(true)
  const vpRef = useRef(null)
  const curRef = useRef(null)
  const fileRef = useRef(null)
  const picRef = useRef(null)
  const picFor = useRef(null)
  const bodyRef = useRef(null)
  const rulerBtn = useRef(null)
  const flyT = useRef(0)
  const openRef = useRef(null)
  const gameRef = useRef(null)
  const swap = useRef(null) // гра з файлу, на яку зараз міняємо поточну
  const toastT = useRef(0)

  const world = ui.world
  const worldRef = useRef(world)
  worldRef.current = world
  const hist = hists[world]
  const setHist = useCallback((fn) => {
    const w = worldRef.current
    setHists((hs) => ({ ...hs, [w]: fn(hs[w]) }))
  }, [])
  const scene = hist.list[hist.pos].scene
  const layers = scene.layers
  const dkey = drawKey(world, scene.loc)
  const strokes = draws[dkey] || NO_STROKES
  const S = useRef({})

  const items = useMemo(
    () => [
      ...lib.uploaded.map((u) => ({ id: u.id, src: u.src, name: { uk: u.name, ru: u.name }, en: '', custom: true })),
      ...FILE_MONSTERS,
      ...BASE.map((m) => (lib.pics[m.id] ? { ...m, src: lib.pics[m.id], pic: true } : m)),
    ],
    [lib.uploaded, lib.pics]
  )
  const byId = useMemo(() => new Map(items.map((m) => [m.id, m])), [items])
  const byChar = useMemo(() => new Map(chars.map((c) => [c.id, c])), [chars])
  const lvlOf = useCallback((c) => clamp(Math.round(Number(lvls[c.id] ?? c.lvl ?? c.level ?? 1)) || 1, 1, 20), [lvls])

  const selV = useMemo(() => sel.filter((id) => layers.some((x) => x.uid === id)), [sel, layers])
  const setSel = useCallback((v) => setSelRaw(v), [])

  const party = useMemo(() => {
    const cs = layers.filter((x) => x.kind === 'char' && !x.hidden && byChar.get(x.ref))
    const avg = cs.length ? Math.round(cs.reduce((a, x) => a + lvlOf(byChar.get(x.ref)), 0) / cs.length) : 0
    return { players: cs.length, avg }
  }, [layers, byChar, lvlOf])

  S.current = { scene, world, byId, ui, sel: selV, vp, view, markIcon, markColor, party, tool, chars: byChar, dkey, strokes }

  const showToast = useCallback((msg) => {
    setToast(msg)
    clearTimeout(toastT.current)
    toastT.current = setTimeout(() => setToast(null), 2400)
  }, [])
  useEffect(() => () => clearTimeout(toastT.current), [])

  // ───── історія: кожна дія — окремий запис, що його можна скасувати ─────
  const commit = useCallback((k, fn, d, co) => {
    setHist((h) => {
      const cur = h.list[h.pos].scene
      const next = fn(cur)
      if (!next || next === cur) return h
      const last = h.list[h.pos]
      if (co && last.co === co && h.pos > 0) {
        const list = [...h.list]
        list[h.pos] = { ...last, scene: next }
        return { ...h, list }
      }
      const list = [...h.list.slice(0, h.pos + 1), { k, d, co, scene: next }].slice(-80)
      return { list, pos: list.length - 1 }
    })
  }, [])
  const undo = useCallback(() => setHist((h) => (h.pos > 0 ? { ...h, pos: h.pos - 1 } : h)), [])
  const redo = useCallback(() => setHist((h) => (h.pos < h.list.length - 1 ? { ...h, pos: h.pos + 1 } : h)), [])
  const jump = useCallback((i) => setHist((h) => ({ ...h, pos: clamp(i, 0, h.list.length - 1) })), [])

  // ───── олівець: лінії Майстра й гравців на поточній карті (в історію дій не входять, мають своє «скасувати») ─────
  const addStroke = useCallback((key, s) => setDraws((d) => ({ ...d, [key]: [...(d[key] || []), s].slice(-MAX_STROKES) })), [])
  const cutStrokes = useCallback((key, drop) => setDraws((d) => {
    const cur = d[key] || []
    const left = cur.filter((s) => !drop(s))
    return left.length === cur.length ? d : { ...d, [key]: left }
  }), [])
  const onStroke = (p) => addStroke(dkey, { id: uid(), by: 'gm', ...pen, p })
  const onRub = (ids) => cutStrokes(dkey, (s) => ids.includes(s.id))
  const undoStroke = useCallback(() => {
    const last = S.current.strokes.findLast((s) => s.by === 'gm')
    if (last) cutStrokes(S.current.dkey, (s) => s.id === last.id)
    return !!last
  }, [cutStrokes])
  const wipeStrokes = useCallback(() => {
    cutStrokes(S.current.dkey, () => true)
    showToast(t.pen.cleared)
  }, [cutStrokes, showToast, t])
  const onNetDraw = useCallback((pl, d) => {
    const { dkey: key, strokes: list, ui: u } = S.current
    const s = u.pdraw && d.k === key ? cleanStroke(d.s, pl.pid) : null
    if (!s || list.some((q) => q.id === s.id) || list.filter((q) => q.by === pl.pid).length >= MAX_PER_PLAYER) return
    addStroke(key, s)
  }, [addStroke])
  // гравець стирає лише власні лінії
  const onNetUndraw = useCallback((pl, d) => {
    if (d.k !== S.current.dkey) return
    const ids = Array.isArray(d.ids) ? d.ids : []
    cutStrokes(d.k, (s) => s.by === pl.pid && (d.all === true || ids.includes(s.id)))
  }, [cutStrokes])

  // ───── онлайн-кімната: гравці рухають лише своїх персонажів ─────
  const netLib = useMemo(() => ({ people: lib.people, cpics: lib.cpics, uploaded: lib.uploaded, pics: lib.pics, net: lib.net }), [lib.people, lib.cpics, lib.uploaded, lib.pics, lib.net])
  const netCfg = useMemo(() => ({ grid: ui.grid, labels: ui.labels, fx: ui.fx, emblems: ui.emblems, draw: ui.pdraw }), [ui.grid, ui.labels, ui.fx, ui.emblems, ui.pdraw])
  const isChar = useCallback((ref) => S.current.chars.has(ref), [])
  const onNetMove = useCallback(
    (pl, m) => {
      const { world: w, scene: sc } = S.current
      const x = Number(m.x)
      const y = Number(m.y)
      if (m.world !== w || !pl.ref || m.ref !== pl.ref || !Number.isFinite(x) || !Number.isFinite(y)) return
      const L = sc.layers.find((q) => q.kind === 'char' && q.ref === pl.ref && !q.hidden && !q.locked)
      if (!L) return
      commit('move', (s) => ({ ...s, layers: s.layers.map((q) => (q.uid === L.uid ? { ...q, x: clamp(x, 0, COLS), y: clamp(y, 0, ROWS) } : q)) }), pl.name)
    },
    [commit]
  )
  const mu = useGmMusic()
  const net = useRoomHost({ scene, world, cfg: netCfg, netLib, isChar, onMove: onNetMove, strokes, dkey, onDraw: onNetDraw, onUndraw: onNetUndraw, music: mu.net })
  const [copied, setCopied] = useState('')
  const copyLink = useCallback((text) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(text)
      setTimeout(() => setCopied(''), 1800)
    }, () => {})
  }, [])

  // ───── збереження в браузері ─────
  const latest = useRef(null)
  latest.current = { v: 2, scenes: Object.fromEntries(WORLDS.map((w) => [w, hists[w].list[hists[w].pos].scene])), draws, lib, lvls, ui }
  useEffect(() => {
    const id = setTimeout(() => writeStore(latest.current), 400)
    return () => clearTimeout(id)
  }, [hists, draws, lib, lvls, ui])
  useEffect(() => () => writeStore(swap.current || latest.current), [])

  // ───── полотно ─────
  const setView = useCallback((v, user) => {
    if (user) auto.current = false
    setViewRaw((p) => (typeof v === 'function' ? v(p) : v))
  }, [])
  const fitView = useCallback((size) => {
    const s = size || S.current.vp
    const z = clamp(Math.min((s.w - 56) / BOARD_W, (s.h - 56) / BOARD_H), 0.15, 2)
    setViewRaw({ z, x: (s.w - BOARD_W * z) / 2, y: (s.h - BOARD_H * z) / 2 })
    auto.current = true
  }, [])
  const onSize = useCallback(
    (w, h) => {
      setVp((p) => (p.w === w && p.h === h ? p : { w, h }))
      if (auto.current) fitView({ w, h })
    },
    [fitView]
  )
  const zoomBy = useCallback((k) => setView((v) => zoomAt(v, S.current.vp, k), true), [setView])
  const zoom100 = useCallback(() => setView((v) => zoomAt(v, S.current.vp, 1 / v.z), true), [setView])

  // ───── шари ─────
  const snapP = (v, size) => (S.current.ui.snap ? Math.round(v - size / 2) + size / 2 : v)
  const base = (o) => ({ color: null, name: '', hidden: false, locked: false, opacity: 1, ...o })

  const addLayer = useCallback(
    (kind, ref, x, y) => {
      const { byId: bm } = S.current
      const m = kind === 'mon' ? bm.get(ref) : null
      if (kind === 'mon' && !m) return
      const size = kind === 'mon' ? sizeFor(m) : 1
      const px = x == null ? COLS / 2 + (Math.random() - 0.5) * 10 : x
      const py = y == null ? ROWS * 0.64 + (Math.random() - 0.5) * 5 : y
      const id = uid()
      const info = kind === 'mon' ? m.name[l] : kind === 'npc' ? NPCS.get(ref)?.[l].name : byChar.get(ref)?.[l].name
      commit('add', (s) => ({
        ...s,
        layers: [
          ...s.layers,
          base({ uid: id, kind, ref, x: clamp(snapP(px, size), 0, COLS), y: clamp(snapP(py, size), 0, ROWS), size, n: s.layers.filter((q) => q.kind === kind && q.ref === ref).length + 1 }),
        ],
      }), info)
      if (kind === 'mon') setLib((b) => ({ ...b, recent: [ref, ...b.recent.filter((r) => r !== ref)].slice(0, 12) }))
      setSelRaw([id])
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [commit, l, byChar]
  )
  const addMon = useCallback((id) => addLayer('mon', id), [addLayer])
  const toggleChar = useCallback(
    (id) => {
      if (S.current.scene.layers.some((x) => x.kind === 'char' && x.ref === id)) {
        commit('del', (s) => ({ ...s, layers: s.layers.filter((x) => !(x.kind === 'char' && x.ref === id)) }), byChar.get(id)?.[l].name)
      } else addLayer('char', id)
    },
    [addLayer, commit, byChar, l]
  )
  // жителі міст: кожен один на карті; повторне перетягування просто переставляє його
  const toggleNpc = useCallback(
    (ref) => {
      if (S.current.scene.layers.some((x) => x.kind === 'npc' && x.ref === ref)) commit('del', (s) => ({ ...s, layers: s.layers.filter((x) => !(x.kind === 'npc' && x.ref === ref)) }), NPCS.get(ref)?.[l].name)
      else addLayer('npc', ref)
    },
    [addLayer, commit, l]
  )
  const addMark = useCallback(
    (x, y) => {
      const id = uid()
      const { markIcon: icon, markColor: color } = S.current
      commit('mark', (s) => ({ ...s, layers: [...s.layers, base({ uid: id, kind: 'mark', ref: '', x: clamp(snapP(x, 1), 0, COLS), y: clamp(snapP(y, 1), 0, ROWS), size: 1, icon, color })] }), icon)
      setSelRaw([id])
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [commit]
  )
  const moveLayers = useCallback(
    (ups) => {
      const m = new Map(ups.map((u) => [u.uid, u]))
      commit('move', (s) => ({ ...s, layers: s.layers.map((L) => (m.has(L.uid) ? { ...L, x: m.get(L.uid).x, y: m.get(L.uid).y } : L)) }), ups.length > 1 ? String(ups.length) : '')
    },
    [commit]
  )
  const patchLayers = useCallback(
    (uids, patch, k = 'props', co = false) => {
      const set = new Set(uids)
      commit(k, (s) => ({ ...s, layers: s.layers.map((L) => (set.has(L.uid) ? { ...L, ...patch } : L)) }), '', co ? `${k}:${uids.join()}:${Object.keys(patch).join()}` : undefined)
    },
    [commit]
  )
  const removeLayers = useCallback(
    (uids) => {
      if (!uids.length) return
      const set = new Set(uids)
      commit('del', (s) => ({ ...s, layers: s.layers.filter((L) => !set.has(L.uid)) }), uids.length > 1 ? String(uids.length) : '')
      setSelRaw((p) => p.filter((x) => !set.has(x)))
    },
    [commit]
  )
  const delSel = useCallback(() => removeLayers(S.current.sel), [removeLayers])
  const dupSel = useCallback(() => {
    const { sel: ids, scene: sc } = S.current
    const src = sc.layers.filter((x) => ids.includes(x.uid))
    if (!src.length) return
    const made = src.map((L) => ({ ...L, uid: uid(), x: clamp(L.x + 1, 0, COLS), y: clamp(L.y + 1, 0, ROWS), auto: false, n: L.kind === 'mon' ? sc.layers.filter((q) => q.kind === 'mon' && q.ref === L.ref).length + 1 : L.n }))
    commit('dup', (s) => ({ ...s, layers: [...s.layers, ...made] }), made.length > 1 ? String(made.length) : '')
    setSelRaw(made.map((x) => x.uid))
  }, [commit])
  const reorder = useCallback(
    (dir) => {
      const set = new Set(S.current.sel)
      if (!set.size) return
      commit('order', (s) => {
        const a = s.layers.filter((x) => set.has(x.uid))
        const b = s.layers.filter((x) => !set.has(x.uid))
        return { ...s, layers: dir > 0 ? [...b, ...a] : [...a, ...b] }
      })
    },
    [commit]
  )
  const clearAll = useCallback(() => {
    if (!S.current.scene.layers.length) return
    if (window.confirm(t.confirm.clear)) {
      commit('clear', (s) => ({ ...s, layers: [] }))
      setSelRaw([])
      showToast(t.toast.cleared)
    }
  }, [commit, t, showToast])
  const setLoc = useCallback((id) => commit('loc', (s) => (s.loc === id ? s : { ...s, loc: id }), LOC_BY_ID[id]?.[l]), [commit, l])
  const setWorld = useCallback((w) => {
    setUi({ world: w })
    setSelRaw([])
    setRuler(null)
  }, [setUi])
  const resizeLayer = useCallback((id, size) => patchLayers([id], { size }, 'props'), [patchLayers])
  const dropItem = useCallback((kind, ref, x, y) => {
    if (kind === 'char' && S.current.scene.layers.some((q) => q.kind === 'char' && q.ref === ref)) return
    if (kind === 'npc') {
      if (!NPCS.has(ref)) return
      const at = S.current.scene.layers.find((q) => q.kind === 'npc' && q.ref === ref)
      if (at) {
        moveLayers([{ uid: at.uid, x: clamp(snapP(x, at.size), 0, COLS), y: clamp(snapP(y, at.size), 0, ROWS) }])
        setSelRaw([at.uid])
        return
      }
    }
    if (kind === 'char' || kind === 'mon' || kind === 'npc') addLayer(kind, ref, x, y)
  }, [addLayer, moveLayers])
  const selectKind = useCallback((kind) => {
    const ids = S.current.scene.layers.filter((x) => !x.hidden && (kind === 'all' || x.kind === kind)).map((x) => x.uid)
    if (!ids.length) showToast(t.toast.nothing)
    setSelRaw(ids)
  }, [showToast, t])
  const setLvl = useCallback((id, v) => setLvls((p) => ({ ...p, [id]: clamp(Math.round(v), 1, 20) })), [])

  // ───── автопідбір: розставляє монстрів на поточній карті ─────
  const placeEncounter = useCallback(
    (enc, replace) => {
      const { scene: sc, byId: bm, ui: u } = S.current
      const keep = replace ? sc.layers.filter((x) => !x.auto) : sc.layers
      const xmin = 0.5
      const xmax = COLS - 0.5
      const occ = keep.filter((x) => !x.hidden && x.kind !== 'mark').map((x) => ({ x: x.x, y: x.y, r: (x.size || 1) / 2 }))
      const todo = []
      for (const e of enc.list) for (let i = 0; i < e.n && todo.length < 28; i++) todo.push({ ref: e.id, size: sizeFor(bm.get(e.id)) })
      todo.sort((a, b) => b.size - a.size)
      const counts = {}
      const made = []
      for (const it of todo) {
        let best = null
        for (let tries = 0; tries < 120; tries++) {
          const span = xmax - xmin - it.size
          const x = span > 0 ? xmin + it.size / 2 + Math.random() * span : (xmin + xmax) / 2
          const y = 3.4 + it.size / 2 + Math.random() * Math.max(0, ROWS - 3.4 - it.size - 0.5)
          const px = u.snap ? Math.round(x - it.size / 2) + it.size / 2 : x
          const py = u.snap ? Math.round(y - it.size / 2) + it.size / 2 : y
          const c = { x: px, y: py }
          best = c
          if (!occ.some((o) => Math.hypot(o.x - px, o.y - py) < (o.r + it.size / 2) * 0.92)) break
        }
        occ.push({ x: best.x, y: best.y, r: it.size / 2 })
        counts[it.ref] = (counts[it.ref] || 0) + 1
        const n = keep.filter((q) => q.kind === 'mon' && q.ref === it.ref).length + counts[it.ref]
        made.push(base({ uid: uid(), kind: 'mon', ref: it.ref, x: best.x, y: best.y, size: it.size, n, auto: true }))
      }
      commit('auto', (s) => ({ ...s, layers: [...(replace ? s.layers.filter((x) => !x.auto) : s.layers), ...made] }), LOC_BY_ID[enc.loc]?.[l])
      setSelRaw(made.map((x) => x.uid))
      setLib((b) => ({ ...b, recent: [...new Set([...made.map((x) => x.ref), ...b.recent])].slice(0, 12) }))
      showToast(t.auto.placed(made.length))
    },
    [commit, l, t, showToast]
  )

  // ───── бібліотека ─────
  const dragMon = useCallback((e, id) => e.dataTransfer.setData('text/plain', JSON.stringify({ kind: 'mon', ref: id })), [])
  const dragChar = useCallback((e, id) => e.dataTransfer.setData('text/plain', JSON.stringify({ kind: 'char', ref: id })), [])
  const dragNpc = useCallback((e, ref) => e.dataTransfer.setData('text/plain', JSON.stringify({ kind: 'npc', ref })), [])
  const toggleNet = useCallback(() => setLib((b) => ({ ...b, net: !b.net })), [])
  const deleteCustom = useCallback((id) => {
    setLib((b) => ({ ...b, uploaded: b.uploaded.filter((u) => u.id !== id), recent: b.recent.filter((r) => r !== id) }))
    commit('del', (s) => ({ ...s, layers: s.layers.filter((x) => !(x.kind === 'mon' && x.ref === id)) }))
  }, [commit])
  const resetPic = useCallback((id) => setLib((b) => {
    const pics = { ...b.pics }
    delete pics[id]
    return { ...b, pics }
  }), [])
  // Файл з назвою монстра зі списку (goblin.png, «Гоблін.png») міняє його іконку, інший — додає нового монстра
  const upload = async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (ui.libTab === 'chars') {
      uploadChars(files)
      return
    }
    const added = []
    const pics = {}
    for (const f of files) {
      try {
        const name = f.name.replace(/\.[^.]+$/, '')
        const src = await toThumb(f)
        const id = idForName(name)
        if (id) pics[id] = src
        else added.push({ id: `u-${uid()}`, name: pretty(name), src })
      } catch {
        // це не картинка
      }
    }
    if (added.length || Object.keys(pics).length) {
      setLib((b) => ({ ...b, uploaded: [...b.uploaded, ...added], pics: { ...b.pics, ...pics } }))
      if (added.length) setUi({ libTab: 'mons' })
    }
  }

  // Вкладка «Персонажі»: файл з ім’ям героя міняє його картинку, будь-який інший додає нового персонажа
  const uploadChars = async (files) => {
    const keys = (c) => [keyOf(c.id), keyOf(c.uk.name), keyOf(c.ru.name)]
    const people = []
    const cpics = {}
    for (const f of files) {
      try {
        const name = f.name.replace(/\.[^.]+$/, '')
        const src = await toThumb(f, 0.15)
        const hero = characters.find((c) => keys(c).includes(keyOf(name)))
        if (hero) cpics[hero.id] = src
        else people.push({ id: `p-${uid()}`, name: pretty(name).slice(0, 40), src })
      } catch {
        // це не картинка
      }
    }
    if (people.length || Object.keys(cpics).length) setLib((b) => ({ ...b, people: [...b.people, ...people], cpics: { ...b.cpics, ...cpics } }))
  }
  // Кнопка 📷 біля персонажа: нова картинка саме для нього
  const askPic = useCallback((id) => {
    picFor.current = id
    picRef.current?.click()
  }, [])
  const onPic = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    const id = picFor.current
    picFor.current = null
    if (!f || !id) return
    try {
      const src = await toThumb(f, 0.15)
      setLib((b) => (b.people.some((p) => p.id === id) ? { ...b, people: b.people.map((p) => (p.id === id ? { ...p, src } : p)) } : { ...b, cpics: { ...b.cpics, [id]: src } }))
    } catch {
      // це не картинка
    }
  }
  const resetChar = useCallback((id) => setLib((b) => {
    const cpics = { ...b.cpics }
    delete cpics[id]
    return { ...b, cpics }
  }), [])
  const renamePerson = useCallback((id, name) => {
    const v = name.trim().slice(0, 40)
    if (v) setLib((b) => ({ ...b, people: b.people.map((p) => (p.id === id ? { ...p, name: v } : p)) }))
    setRenaming(null)
  }, [])
  const deletePerson = useCallback((id) => {
    const gone = (x) => x.kind === 'char' && x.ref === id
    setLib((b) => ({ ...b, people: b.people.filter((p) => p.id !== id) }))
    setLvls((p) => {
      const n = { ...p }
      delete n[id]
      return n
    })
    commit('del', (s) => (s.layers.some(gone) ? { ...s, layers: s.layers.filter((x) => !gone(x)) } : s))
    // з іншої карти токен прибираємо без запису в історію
    setHists((hs) => Object.fromEntries(Object.entries(hs).map(([w, h]) => (w === worldRef.current ? [w, h] : [w, { ...h, list: h.list.map((e, i) => (i === h.pos ? { ...e, scene: { ...e.scene, layers: e.scene.layers.filter((x) => !gone(x)) } } : e)) }]))))
  }, [commit])

  // Меню фігур біля лінійки: виїжджає при наведенні (на телефоні — після тапу по лінійці)
  const openFly = useCallback(() => {
    clearTimeout(flyT.current)
    const b = rulerBtn.current
    const body = bodyRef.current
    if (!b || !body) return
    const r = b.getBoundingClientRect()
    const o = body.getBoundingClientRect()
    setFly({ x: r.right - o.left, y: r.top - o.top })
  }, [])
  const closeFlySoon = useCallback(() => {
    clearTimeout(flyT.current)
    flyT.current = setTimeout(() => setFly(null), 220)
  }, [])
  useEffect(() => () => clearTimeout(flyT.current), [])
  useEffect(() => {
    if (!fly) return
    const onDown = (e) => {
      if (!e.target.closest?.('.gm-fly, .gm-tool.ruler')) setFly(null)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [fly])
  const pickShape = useCallback((s) => {
    setRulerShape(s)
    setRuler(null)
    setTool('ruler')
    setFly(null)
  }, [])

  const infoOf = useCallback(
    (L) => {
      if (L.kind === 'char') {
        const c = byChar.get(L.ref)
        return c ? { name: c[l].name, src: c.src, emoji: c.symbol, ring: '#d9a441', tc: '#d9a441' } : null
      }
      if (L.kind === 'npc') return npcInfo(L.ref, l)
      if (L.kind === 'mark') return { name: L.name || t.layerKinds.mark, emoji: L.icon || '📍', ring: L.color || '#e5483a', tc: L.color || '#e5483a' }
      const m = byId.get(ALIAS[L.ref] || L.ref)
      return m ? { name: m.name[l], src: m.src, emoji: m.emoji || '👾', img: lib.net ? m.img : null, url: m.custom ? null : suUrl(m), ring: '#c4473a', tc: m.custom ? '#d9a441' : TYPE_COLOR[m.type] } : null
    },
    [byChar, byId, l, lib.net, t]
  )
  const infoColor = useCallback((L) => L.color || (L.kind === 'char' ? '#d9a441' : L.kind === 'mark' ? '#e5483a' : L.kind === 'npc' ? NPC_COLOR : '#c4473a'), [])

  // ───── файл сцени ─────
  const newScene = useCallback(() => {
    if (window.confirm(S.current.strokes.length ? `${t.confirm.fresh} ${t.pen.fresh}` : t.confirm.fresh)) {
      const fresh = emptyScene(S.current.world)
      commit('fresh', () => fresh)
      cutStrokes(S.current.dkey, () => true)
      cutStrokes(drawKey(S.current.world, fresh.loc), () => true)
      setSelRaw([])
    }
  }, [commit, t, cutStrokes])
  const saveScene = useCallback(() => {
    const blob = new Blob([JSON.stringify({ app: 'dnd-gm', v: 2, world: S.current.world, scene: S.current.scene, draws: S.current.strokes }, null, 1)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'arena.gm.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    showToast(t.toast.saved)
  }, [showToast, t])
  const openScene = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    f.text()
      .then((txt) => {
        const d = JSON.parse(txt)
        const raw = d.scene || d
        const w = d.world === 'sphere' ? 'sphere' : S.current.world
        // файл першої версії (одна арена з двома половинами): беремо половину поточного світу
        const sc = sanitizeScene(raw.locs ? splitLegacy(raw)[w] : raw, w)
        sc.layers = sc.layers.filter((x) => (x.kind !== 'char' || chars.some((c) => c.id === x.ref)) && (x.kind !== 'npc' || NPCS.has(x.ref)))
        worldRef.current = w
        setUi({ world: w })
        commit('open', () => sc)
        if (Array.isArray(d.draws)) setDraws((all) => ({ ...all, [drawKey(w, sc.loc)]: d.draws.map((s) => cleanStroke(s)).filter(Boolean).slice(-MAX_STROKES) }))
        setSelRaw([])
      })
      .catch(() => showToast(t.toast.badFile))
  }

  // ───── уся гра одним файлом ─────
  const saveGame = () => {
    download(JSON.stringify(packGame(latest.current, app?.name || t.game.file)), `${t.game.file}.tavern`)
    showToast(t.game.saved)
  }
  const openGame = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    f.text()
      .then((txt) => {
        const g = unpackGame(txt)
        if (!window.confirm(t.game.ask)) return
        if (!writeStore(g.data)) return showToast(t.game.big)
        swap.current = g.data
        onReload()
      })
      .catch(() => showToast(t.game.bad))
  }

  // ───── клавіатура ─────
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName || ''
      const typing = /INPUT|TEXTAREA|SELECT/.test(tag) && !['checkbox', 'range', 'radio'].includes(e.target.type)
      if (e.key === 'Escape') {
        if (typing) {
          e.target.blur()
          return
        }
        if (menu) setMenu(null)
        else if (modal) setModal(null)
        else if (S.current.sel.length) setSelRaw([])
        else if (!app) onClose()
        e.preventDefault()
        return
      }
      if (typing) return
      const mod = e.ctrlKey || e.metaKey
      if (e.code === 'Space' && !/BUTTON|A|SUMMARY/.test(tag)) {
        e.preventDefault()
        setPanHeld(true)
        return
      }
      if (mod && e.code === 'KeyZ') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else if (S.current.tool !== 'pen' || !undoStroke()) undo()
      } else if (mod && e.code === 'KeyY') {
        e.preventDefault()
        redo()
      } else if (mod && e.code === 'KeyJ') {
        e.preventDefault()
        dupSel()
      } else if (mod && e.code === 'KeyA') {
        e.preventDefault()
        selectKind('all')
      } else if (mod && e.code === 'Digit0') {
        e.preventDefault()
        fitView()
      } else if (mod && e.code === 'Digit1') {
        e.preventDefault()
        zoom100()
      } else if (mod && (e.code === 'Equal' || e.code === 'NumpadAdd')) {
        e.preventDefault()
        zoomBy(1.25)
      } else if (mod && (e.code === 'Minus' || e.code === 'NumpadSubtract')) {
        e.preventDefault()
        zoomBy(0.8)
      } else if (!mod && (e.code === 'Delete' || e.code === 'Backspace')) {
        e.preventDefault()
        delSel()
      } else if (!mod && e.code === 'KeyG') {
        setUi((u) => ({ grid: !u.grid }))
      } else if (!mod && KEYS[e.code]) {
        // U: лінійка; повторне U міняє фігуру (лінія → конус → квадрат → коло)
        if (KEYS[e.code] === 'ruler' && S.current.tool === 'ruler') {
          setRulerShape((s) => SHAPES[(SHAPES.indexOf(s) + 1) % SHAPES.length])
          setRuler(null)
        } else setTool(KEYS[e.code])
      }
    }
    const onUp = (e) => {
      if (e.code === 'Space') setPanHeld(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onUp)
    }
  }, [menu, modal, onClose, app, undo, redo, undoStroke, dupSel, delSel, selectKind, fitView, zoom100, zoomBy, setUi])

  // ───── меню ─────
  const has = selV.length > 0
  const tog = (k) => () => setUi((u) => ({ [k]: !u[k] }))
  const pan = (k) => () => setUi((u) => ({ panels: { ...u.panels, [k]: !u.panels[k] } }))
  const locSub = () => LOCATIONS.map((x) => ({ label: `${x.icon}  ${x[l]}`, on: scene.loc === x.id, act: () => setLoc(x.id) }))
  const m = t.m
  const menus = [
    { id: 'file', label: t.menus.file, items: [
      ...(app ? [...app.file, { sep: true }] : [
        { label: t.game.open, act: () => gameRef.current?.click() },
        { label: t.game.save, act: saveGame },
        { sep: true },
      ]),
      { label: m.new, sc: '', act: newScene },
      { label: m.open, act: () => openRef.current?.click() },
      { label: m.save, act: saveScene },
      { sep: true },
      { label: `🌐  ${t.online.menu}`, on: !!net.room, act: () => setModal('net') },
      { sep: true },
      ...(app ? app.exit : [{ label: m.exit, sc: 'Esc', act: onClose }]),
    ] },
    { id: 'edit', label: t.menus.edit, items: [
      { label: m.undo, sc: 'Ctrl+Z', dis: hist.pos === 0, act: undo },
      { label: m.redo, sc: 'Ctrl+Shift+Z', dis: hist.pos >= hist.list.length - 1, act: redo },
      { sep: true },
      { label: m.dup, sc: 'Ctrl+J', dis: !has, act: dupSel },
      { label: m.del, sc: 'Del', dis: !has, act: delSel },
      { sep: true },
      { label: m.clearAll, dis: !layers.length, act: clearAll },
    ] },
    { id: 'image', label: t.menus.image, items: [
      { label: `☀  ${m.mapSun}`, on: world === 'sun', act: () => setWorld('sun') },
      { label: `🌌  ${m.mapSphere}`, on: world === 'sphere', act: () => setWorld('sphere') },
      { sep: true },
      { label: m.loc, sub: locSub() },
      { label: m.emblems, on: ui.emblems, act: tog('emblems') },
    ] },
    { id: 'layer', label: t.menus.layer, items: [
      { label: m.toFront, dis: !has, act: () => reorder(1) },
      { label: m.toBack, dis: !has, act: () => reorder(-1) },
      { sep: true },
      { label: m.hide, dis: !has, act: () => patchLayers(selV, { hidden: !layers.filter((x) => selV.includes(x.uid)).every((x) => x.hidden) }, 'vis') },
      { label: m.lock, dis: !has, act: () => patchLayers(selV, { locked: !layers.filter((x) => selV.includes(x.uid)).every((x) => x.locked) }, 'lock') },
      { label: m.dup, sc: 'Ctrl+J', dis: !has, act: dupSel },
      { label: m.del, sc: 'Del', dis: !has, act: delSel },
    ] },
    { id: 'select', label: t.menus.select, items: [
      { label: m.selAll, sc: 'Ctrl+A', act: () => selectKind('all') },
      { label: m.selNone, dis: !has, sc: 'Esc', act: () => setSelRaw([]) },
      { sep: true },
      { label: m.selChar, act: () => selectKind('char') },
      { label: m.selMon, act: () => selectKind('mon') },
      { label: m.selNpc, act: () => selectKind('npc') },
      { label: m.selMark, act: () => selectKind('mark') },
    ] },
    { id: 'filter', label: t.menus.filter, items: [
      { label: m.fx, on: ui.fx, act: tog('fx') },
      { label: m.labels, on: ui.labels, act: tog('labels') },
      { label: m.snap, on: ui.snap, act: tog('snap') },
    ] },
    { id: 'view', label: t.menus.view, items: [
      { label: m.zin, sc: 'Ctrl +', act: () => zoomBy(1.25) },
      { label: m.zout, sc: 'Ctrl −', act: () => zoomBy(0.8) },
      { label: m.fit, sc: 'Ctrl 0', act: () => fitView() },
      { label: m.z100, sc: 'Ctrl 1', act: zoom100 },
      { sep: true },
      { label: m.grid, sc: 'G', on: ui.grid, act: tog('grid') },
      { label: m.rulers, on: ui.rulers, act: tog('rulers') },
    ] },
    { id: 'window', label: t.menus.window, items: [
      { label: m.pLib, on: ui.dockLib, act: tog('dockLib') },
      { label: m.pNav, on: ui.panels.nav, act: pan('nav') },
      { label: m.pAuto, on: ui.panels.auto, act: pan('auto') },
      { label: m.pDock, on: ui.panels.dock, act: pan('dock') },
      { label: m.pMusic, on: ui.panels.music, act: pan('music') },
      { sep: true },
      { label: m.dockR, on: ui.dockRight, act: tog('dockRight') },
    ] },
    { id: 'help', label: t.menus.help, items: [
      { label: m.keys, act: () => setModal('keys') },
      { label: m.about, act: () => setModal('about') },
    ] },
  ]

  const markDot = (c) => (
    <button key={c} className={`gm-dot${markColor === c ? ' on' : ''}`} style={{ '--c': c }} onClick={() => setMarkColor(c)} aria-label={c} aria-pressed={markColor === c} />
  )
  const curLoc = LOC_BY_ID[scene.loc] || LOC_BY_ID.glade
  const worldName = world === 'sun' ? t.sun : t.sphere
  const locOf = (w) => LOC_BY_ID[w === world ? scene.loc : hists[w].list[hists[w].pos].scene.loc] || LOC_BY_ID.glade
  const done = useCallback(() => setReady(true), [])
  const dockR = ui.dockRight
  const slide = (x, delay) => ({ initial: ready && reduced() ? false : { opacity: 0, x }, animate: ready ? { opacity: 1, x: 0 } : { opacity: 0, x }, transition: { duration: 0.45, delay, ease: 'easeOut' } })

  return (
    <motion.div
      ref={rootRef}
      tabIndex={-1}
      className={`gm-root${ready ? ' ready' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
      initial={{ opacity: 0, scale: 1.03 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <AnimatePresence>{!ready && <Splash key="splash" t={t} onDone={done} />}</AnimatePresence>

      <header className="gm-title">
        <span className="gm-logo" aria-hidden="true"><i />Мг</span>
        {app && <button className="gm-home" onClick={onClose}>⌂ {app.home}</button>}
        <MenuBar menus={menus} open={menu} setOpen={setMenu} />
        <span className="gm-docname">{app?.name || t.title} — {worldName} @ {Math.round(view.z * 100)}%</span>
        {!app && <button className="gm-x" onClick={onClose} aria-label={t.close} title={`${t.close} (Esc)`}>✕</button>}
      </header>

      <div className="gm-options">
        <span className="gm-opt-tool"><Icon k={tool} /> {t.tools[tool]}</span>
        <i className="gm-vsep" />
        {tool === 'move' && (
          <>
            <label className="gm-check"><input type="checkbox" checked={ui.snap} onChange={tog('snap')} /> {t.m.snap}</label>
            <label className="gm-check"><input type="checkbox" checked={ui.labels} onChange={tog('labels')} /> {t.m.labels}</label>
            <span className="gm-opt-hint">{t.opt.move}</span>
          </>
        )}
        {tool === 'hand' && <span className="gm-opt-hint">{t.opt.hand}</span>}
        {tool === 'zoom' && (
          <>
            <button className="gm-obtn" onClick={() => fitView()}>{t.opt.fit}</button>
            <button className="gm-obtn" onClick={zoom100}>{t.opt.z100}</button>
            <span className="gm-opt-hint">{t.opt.zoom}</span>
          </>
        )}
        {tool === 'mark' && (
          <>
            <span className="gm-opt-lbl">{t.opt.mark}</span>
            <span className="gm-icons">
              {MARK_ICONS.map((ic) => (
                <button key={ic} className={markIcon === ic ? 'on' : ''} onClick={() => setMarkIcon(ic)} aria-pressed={markIcon === ic}>{ic}</button>
              ))}
            </span>
            <span className="gm-dots">{MARKS.map(markDot)}</span>
            <span className="gm-opt-hint">{t.opt.markHint}</span>
          </>
        )}
        {tool === 'ruler' && (
          <>
            <span className="gm-shapes" role="group" aria-label={t.opt.shapeTip}>
              {SHAPES.map((s) => (
                <button key={s} className={rulerShape === s ? 'on' : ''} onClick={() => pickShape(s)} aria-pressed={rulerShape === s} title={t.opt.shapes[s]} aria-label={t.opt.shapes[s]}>
                  <Icon k={s} />
                </button>
              ))}
            </span>
            <span className="gm-opt-lbl">
              {rulerShape === 'line' && `${t.opt.dist}: `}
              <b>{ruler ? rulerText(ruler, t) : '—'}</b>
            </span>
            <button className="gm-obtn" onClick={() => setRuler(null)} disabled={!ruler}>{t.opt.clearRuler}</button>
            <span className="gm-opt-hint">{t.opt.ruler}</span>
          </>
        )}
        {tool === 'pen' && (
          <>
            <PenOptions t={t} pen={pen} setPen={setPen} />
            <button className="gm-obtn" onClick={undoStroke} disabled={!strokes.some((s) => s.by === 'gm')} title={`${t.pen.undo} (Ctrl+Z)`} aria-label={t.pen.undo}>↶</button>
            <button className="gm-obtn" onClick={wipeStrokes} disabled={!strokes.length}>🗑 {t.pen.all}</button>
            <label className="gm-check"><input type="checkbox" checked={ui.pdraw} onChange={tog('pdraw')} /> {t.pen.allow}</label>
            <span className="gm-opt-hint">{t.pen.hint}</span>
          </>
        )}
        {tool === 'erase' && (
          <>
            <button className="gm-obtn" onClick={wipeStrokes} disabled={!strokes.length}>🗑 {t.pen.all}</button>
            <span className="gm-opt-hint">{t.opt.erase}</span>
          </>
        )}
        <span className="gm-opt-right">
          <button className="gm-obtn" onClick={undo} disabled={hist.pos === 0} title={`${m.undo} (Ctrl+Z)`} aria-label={m.undo}>↶</button>
          <button className="gm-obtn" onClick={redo} disabled={hist.pos >= hist.list.length - 1} title={`${m.redo} (Ctrl+Shift+Z)`} aria-label={m.redo}>↷</button>
          <i className="gm-vsep" />
          <button className={`gm-obtn gm-net-btn${net.room?.status === 'open' ? ' live' : ''}`} onClick={() => setModal('net')} aria-pressed={net.room?.status === 'open'} title={t.online.title}>
            🌐<span className="gm-net-btn-t"> {t.online.btn}</span>
            {net.room?.status === 'open' && <em>{net.online}</em>}
          </button>
          <button className="gm-obtn" onClick={tog('dockLib')} aria-pressed={ui.dockLib} title={m.pLib}>📚</button>
          <button className="gm-obtn" onClick={tog('dockRight')} aria-pressed={ui.dockRight} title={m.dockR}>▥</button>
        </span>
      </div>

      <div className="gm-body" ref={bodyRef}>
        <motion.aside className="gm-tools" aria-label={t.tools.move} {...slide(-30, 0.15)}>
          {TOOLS.map((k) =>
            k === 'ruler' ? (
              <button
                key={k}
                ref={rulerBtn}
                className={`gm-tool ruler${tool === k ? ' on' : ''}`}
                onClick={() => {
                  setTool(k)
                  openFly()
                }}
                onPointerEnter={(e) => e.pointerType === 'mouse' && openFly()}
                onPointerLeave={(e) => e.pointerType === 'mouse' && closeFlySoon()}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && openFly()}
                aria-pressed={tool === k}
                aria-haspopup="true"
                aria-expanded={!!fly}
                title={`${t.tools[k]} (U) · ${t.opt.shapes[rulerShape]}`}
                aria-label={t.tools[k]}
              >
                <Icon k={tool === k ? rulerShape : k} />
                <i className="gm-tool-tri" aria-hidden="true" />
              </button>
            ) : (
              <button key={k} className={`gm-tool${tool === k ? ' on' : ''}`} onClick={() => { setTool(k); setFly(null) }} aria-pressed={tool === k} title={`${t.tools[k]} (${Object.keys(KEYS).find((c) => KEYS[c] === k).slice(3)})`} aria-label={t.tools[k]}>
                <Icon k={k} />
              </button>
            )
          )}
          <i className="gm-hsep" />
          <div className="gm-swatch" role="group" aria-label={t.m.mapSun}>
            <button className={`sph${world === 'sphere' ? ' top' : ''}`} style={{ '--c': locOf('sphere').c }} onClick={() => setWorld('sphere')} title={`🌌 ${t.sphere}`} aria-label={t.sphere} aria-pressed={world === 'sphere'} />
            <button className={`sun${world === 'sun' ? ' top' : ''}`} style={{ '--c': locOf('sun').c }} onClick={() => setWorld('sun')} title={`☀ ${t.sun}`} aria-label={t.sun} aria-pressed={world === 'sun'} />
          </div>
        </motion.aside>

        {fly && (
          <div className="gm-fly" style={{ left: fly.x, top: fly.y }} role="group" aria-label={t.opt.shapeTip} onPointerEnter={(e) => e.pointerType === 'mouse' && openFly()} onPointerLeave={(e) => e.pointerType === 'mouse' && closeFlySoon()}>
            {SHAPES.map((s) => (
              <button key={s} className={`gm-tool${tool === 'ruler' && rulerShape === s ? ' on' : ''}`} onClick={() => pickShape(s)} aria-pressed={tool === 'ruler' && rulerShape === s} title={t.opt.shapes[s]} aria-label={t.opt.shapes[s]}>
                <Icon k={s} />
                <span>{t.opt.shapes[s]}</span>
              </button>
            ))}
          </div>
        )}

        {ui.dockLib && (
          <motion.aside className="gm-dock gm-dock-l" aria-label={t.lib.title} {...slide(-40, 0.2)}>
            <section className="gm-panel open grow">
              <div className="gm-panel-h static">
                <b>{t.lib.title}</b>
              </div>
              <div className="gm-panel-b">
                <div className="gm-panel-in">
                  <div className="gm-tabs2" role="tablist">
                    <button role="tab" aria-selected={ui.libTab === 'chars'} className={ui.libTab === 'chars' ? 'on' : ''} onClick={() => setUi({ libTab: 'chars' })}>
                      {t.lib.chars}
                      <em>{chars.length}</em>
                    </button>
                    <button role="tab" aria-selected={ui.libTab === 'mons'} className={ui.libTab === 'mons' ? 'on' : ''} onClick={() => setUi({ libTab: 'mons' })}>
                      {t.lib.mons}
                      <em>{items.length}</em>
                    </button>
                    <button role="tab" aria-selected={ui.libTab === 'towns'} className={ui.libTab === 'towns' ? 'on' : ''} onClick={() => setUi({ libTab: 'towns' })}>
                      {t.towns.tab}
                      <em>{NPCS.size}</em>
                    </button>
                  </div>
                  <div className="gm-lib-body" hidden={ui.libTab !== 'chars'}>
                    <CharList
                      l={l}
                      t={t}
                      chars={chars}
                      placed={new Set(layers.filter((x) => x.kind === 'char').map((x) => x.ref))}
                      lvlOf={lvlOf}
                      onLvl={setLvl}
                      onToggle={toggleChar}
                      onDrag={dragChar}
                      party={party}
                      renaming={renaming}
                      setRenaming={setRenaming}
                      onPic={askPic}
                      onReset={resetChar}
                      onRename={renamePerson}
                      onDelete={deletePerson}
                    />
                  </div>
                  <div className="gm-lib-body bs" hidden={ui.libTab !== 'mons'}>
                    <Bestiary l={l} t={t} items={items} byId={byId} recent={lib.recent} net={lib.net} onNet={toggleNet} onAdd={addMon} onDrag={dragMon} onDelete={deleteCustom} onResetPic={resetPic} />
                  </div>
                  <div className="gm-lib-body" hidden={ui.libTab !== 'towns'}>
                    <CityList l={l} t={t} placed={new Set(layers.filter((x) => x.kind === 'npc').map((x) => x.ref))} onToggle={toggleNpc} onDrag={dragNpc} />
                  </div>
                  <div className={`gm-lib-foot${ui.libTab === 'towns' ? ' one' : ''}`}>
                    <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={upload} />
                    <input ref={picRef} type="file" accept="image/*" hidden onChange={onPic} />
                    <button className="gm-btn" hidden={ui.libTab === 'towns'} onClick={() => fileRef.current?.click()} title={ui.libTab === 'chars' ? t.lib.uploadCharHint : t.uploadHint}>{ui.libTab === 'chars' ? t.lib.uploadChar : t.lib.upload}</button>
                    <button className="gm-btn danger" onClick={clearAll} disabled={!layers.length}>{t.lib.clear}</button>
                  </div>
                </div>
              </div>
            </section>
          </motion.aside>
        )}

        <main className="gm-center">
          <div className="gm-doctabs" role="tablist" aria-label={t.m.loc}>
            {WORLDS.map((w) => (
              <button key={w} role="tab" aria-selected={world === w} className={`gm-doctab ${w === 'sun' ? 'sun' : 'sph'}${world === w ? ' on' : ''}`} onClick={() => setWorld(w)}>
                <i>{w === 'sun' ? '☀' : '🌌'}</i> {w === 'sun' ? t.sun : t.sphere}
                {world === w && <small>@ {Math.round(view.z * 100)}%</small>}
              </button>
            ))}
          </div>
          <div className={`gm-canvas${ui.rulers ? ' with-rulers' : ''}`}>
            {ui.rulers && (
              <>
                <i className="gm-corner" />
                <Rulers view={view} vp={vp} />
              </>
            )}
            <Board
              scene={scene}
              world={world}
              view={view}
              setView={setView}
              vp={vp}
              onSize={onSize}
              vpRef={vpRef}
              tool={tool}
              panHeld={panHeld}
              sel={selV}
              setSel={setSel}
              ui={ui}
              infoOf={infoOf}
              t={t}
              ready={ready}
              onMoveLayers={moveLayers}
              onResize={resizeLayer}
              onAddMark={addMark}
              onErase={(id) => removeLayers([id])}
              onDropItem={dropItem}
              ruler={ruler}
              setRuler={setRuler}
              rulerShape={rulerShape}
              curRef={curRef}
              strokes={strokes}
              pen={pen}
              onStroke={onStroke}
              onRub={onRub}
            />
            <MusicDock hostRef={mu.host} tr={mu.cur} l={l} label={mu.cur?.now || mu.cur?.n || ''} />
          </div>
        </main>

        {dockR && (
          <motion.aside className="gm-dock gm-dock-r" aria-label={m.dockR} {...slide(40, 0.2)}>
            <Panel title={t.nav} open={ui.panels.nav} onToggle={pan('nav')}>
              <Navigator scene={scene} view={view} vp={vp} setView={setView} fit={() => fitView()} t={t} infoColor={infoColor} />
            </Panel>
            <Panel title={t.auto.title} open={ui.panels.auto} onToggle={pan('auto')}>
              <AutoPanel l={l} t={t} ui={ui} setUi={setUi} loc={scene.loc} setLoc={setLoc} party={party} byId={byId} onPlace={placeEncounter} />
            </Panel>
            <Panel title={`${t.dock.layers} · ${t.dock.history}`} open={ui.panels.dock} onToggle={pan('dock')} grow>
              <DockPanel
                t={t}
                tab={ui.dockTab}
                setTab={(k) => setUi({ dockTab: k })}
                layers={layers}
                sel={selV}
                setSel={setSel}
                infoOf={infoOf}
                hist={hist}
                onJump={jump}
                onProps={patchLayers}
                onOrder={reorder}
                onDup={dupSel}
                onDel={delSel}
                byChar={byChar}
                lvlOf={lvlOf}
                onLvl={setLvl}
              />
            </Panel>
            <Panel title={m.pMusic} open={ui.panels.music} onToggle={pan('music')}>
              <MusicPanel mu={mu} l={l} t={t} room={net.room?.status === 'open'} online={net.online} onRoom={() => setModal('net')} />
            </Panel>
          </motion.aside>
        )}
      </div>

      <footer className="gm-status">
        <button className="gm-st-zoom" onClick={() => fitView()} title={m.fit}>{Math.round(view.z * 100)}%</button>
        <span>{COLS} × {ROWS} {t.opt.cells} · {COLS * FT} × {ROWS * FT} {t.opt.ft}</span>
        <span title={t.status.cursor}>⌖ <b ref={curRef}>—</b></span>
        <span>{t.status.layers}: <b>{layers.length}</b></span>
        <span>{t.status.sel}: <b>{selV.length}</b></span>
        <span>👥 <b>{party.players}</b> · LVL <b>{party.avg || '—'}</b></span>
        {net.room?.status === 'open' && (
          <button className="gm-st-net" onClick={() => setModal('net')} title={t.online.title}>🌐 {t.online.joined(net.online)}</button>
        )}
        <span className="gm-st-locs">
          <i style={{ '--c': curLoc.c }} />{world === 'sun' ? '☀' : '🌌'} {worldName} · {curLoc[l]}
        </span>
      </footer>

      <input ref={gameRef} type="file" accept=".tavern,application/json,.json" hidden onChange={openGame} />
      <input ref={openRef} type="file" accept="application/json,.json" hidden onChange={openScene} />

      <AnimatePresence>
        {toast && (
          <motion.div key="toast" className="gm-toast" role="status" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {modal && (
          <motion.div key="modal" className="gm-modal-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setModal(null)}>
            <motion.div className="gm-modal" role="dialog" aria-modal="true" aria-label={modal === 'keys' ? m.keys : modal === 'net' ? t.online.title : m.about} initial={{ y: 20, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 10, scale: 0.98 }} onClick={(e) => e.stopPropagation()}>
              <header>
                <b>{modal === 'keys' ? m.keys : modal === 'net' ? `🌐 ${t.online.title}` : m.about}</b>
                <button onClick={() => setModal(null)} aria-label={t.close}>✕</button>
              </header>
              {modal === 'net' ? (
                <NetModal t={t} l={l} room={net.room} players={net.players} chars={chars} onStart={net.start} onStop={() => { net.stop(); showToast(t.online.toastOff) }} onAssign={net.assign} onKick={net.kick} copied={copied} onCopy={copyLink} sites={app?.sites} />
              ) : modal === 'keys' ? (
                <dl className="gm-keys">
                  {t.keys.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <div className="gm-about">
                  <div className="gm-splash-art sm" aria-hidden="true">
                    <SunEmblem size={64} />
                    <WeaveEmblem size={64} />
                  </div>
                  <p>{t.aboutText}</p>
                  <p className="dim">{t.sunFull} · {t.sphere}</p>
                </div>
              )}
              <footer>
                <button className="gm-btn primary" onClick={() => setModal(null)}>{t.ok}</button>
              </footer>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

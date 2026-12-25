// Спільні дрібниці «Майстра гри»: картинки, список монстрів зі своїми іконками, збереження, перенесення старих арен.
import { useSyncExternalStore } from 'react'
import { ALIAS, MONSTERS } from './monstersData'
import { imageMap } from './assetMap'
import { BOARD_W, BOARD_H, CELL, COLS, ROWS } from './gmData'
import { cleanDraws } from './gmDraw'

const load = (files) => imageMap(files)
export const worldImgs = load(import.meta.glob('./assets/worlds/*', { eager: true, query: '?url', import: 'default' }))
export const charImgs = load(import.meta.glob('./assets/characters/*', { eager: true, query: '?url', import: 'default' }))
export const monsterImgs = load(import.meta.glob('./assets/monsters/*', { eager: true, query: '?url', import: 'default' }))
export const musicFiles = load(import.meta.glob('./assets/music/*', { eager: true, query: '?url', import: 'default' }))

// Для пошуку й для зіставлення назв файлів: малі літери, укр./рос. літери зведені докупи, без розділових знаків
export const norm = (s) =>
  s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[іїє]/g, (c) => ({ і: 'и', ї: 'и', є: 'е' })[c])
    .replace(/ґ/g, 'г')
    .replace(/[’'`ʼ]/g, '')
export const keyOf = (s) =>
  norm(s)
    .replace(/[^a-z0-9а-я]+/g, '-')
    .replace(/^-+|-+$/g, '')
export const pretty = (s) => {
  const x = s.replace(/[-_]+/g, ' ').trim()
  return x.charAt(0).toUpperCase() + x.slice(1)
}

// назва → id монстра (англійська, українська, російська)
const BY_KEY = new Map()
for (const m of MONSTERS) for (const k of [m.id, keyOf(m.name.ru), keyOf(m.name.uk)]) if (!BY_KEY.has(k)) BY_KEY.set(k, m.id)
export const idForName = (s) => ALIAS[keyOf(s)] || BY_KEY.get(keyOf(s)) || null

// Файли з assets/monsters: або замінюють іконку монстра зі списку, або стають окремими «своїми» монстрами
const ASSET = {}
export const FILE_MONSTERS = []
for (const [key, src] of Object.entries(monsterImgs)) {
  const id = idForName(key)
  if (id) ASSET[id] = src
  else FILE_MONSTERS.push({ id: key, src, name: { uk: pretty(key), ru: pretty(key) }, custom: true, file: true })
}
export const BASE = MONSTERS.map((m) => (ASSET[m.id] ? { ...m, src: ASSET[m.id] } : m))

// Розмір токена в клітинках за небезпекою монстра (можна змінити у «Властивостях»)
export const sizeFor = (m) => {
  if (!m || m.custom) return 1
  if (m.id === 'tarrasque') return 6
  if (m.type === 'swarm' || /wyrmling|pseudodragon|faerie-dragon/.test(m.id)) return 1
  const c = m.crv
  const s = c < 2 ? 1 : c <= 5 ? 2 : c <= 12 ? 3 : c <= 20 ? 4 : 5
  return m.type === 'giant' || m.type === 'dragon' ? Math.max(s, 2) : s
}

// Картинка з dnd.su лежить поверх емодзі: якщо вона не завантажилась (немає мережі, сайт закрив доступ), емодзі лишається видимим.
// Якщо перші 8 спроб поспіль провалились і жодна не вдалась, зовнішні картинки вимикаються до перезавантаження сторінки.
const suLoad = { ok: 0, bad: 0, failed: new Set(), subs: new Set() }
const suDown = () => suLoad.ok === 0 && suLoad.bad >= 8
const suWatch = (fn) => {
  suLoad.subs.add(fn)
  return () => suLoad.subs.delete(fn)
}
export function Remote({ src }) {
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

// Обличчя токена або рядка списку: власна картинка, або емодзі з картинкою dnd.su поверх
export function Face({ info }) {
  if (info.src) return <img src={info.src} className={info.bust ? 'bust' : undefined} alt="" draggable={false} loading="lazy" />
  return (
    <>
      <span>{info.emoji}</span>
      {info.img && <Remote src={info.img} />}
    </>
  )
}

// Зменшує завантажену картинку до 192×192 (WebP), щоб вона вміщалась у localStorage.
// bias — яку частину високої картинки лишити: 0.5 — середину, 0.15 — верх (для портретів, щоб не різати обличчя)
export const toThumb = (file, bias = 0.5) =>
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
      c.getContext('2d').drawImage(img, (s - w) / 2, (s - h) * bias, w, h)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/webp', 0.9))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('bad image'))
    }
    img.src = url
  })

// Токени за межами поля повертаються всередину
export const keepIn = (v, max) => Math.min(max, Math.max(0, v))
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

// ───────────── Збереження ─────────────
// Дві окремі карти: «Сонце» і «Велике сплетіння сфер». У кожної свої локація, токени й історія дій.
export const STORE = 'dnd-gm-v2'
const STORE_V1 = 'dnd-gm-v1' // перша версія вікна: одна арена з двома половинами
const OLD_SUN = 'dnd-arena-v1'
const OLD_SPHERE = 'dnd-arena-sphere-v1'

export const WORLDS = ['sun', 'sphere']
export const DEFAULT_LOC = { sun: 'glade', sphere: 'weave' }
export const emptyScene = (world = 'sun') => ({ loc: DEFAULT_LOC[world] || 'glade', layers: [] })
export const DEFAULT_UI = {
  grid: true, rulers: true, fx: true, labels: true, snap: true, emblems: true,
  dockLib: true, dockRight: true,
  world: 'sun', autoSrc: 'map', lvl: 3, players: 4, diff: 'hard',
  panels: { nav: true, auto: true, music: false, dock: true },
  dockTab: 'layers', libTab: 'chars',
  pdraw: true, // чи можуть гравці малювати олівцем
}

// Де лежить гра. На сайті це сховище браузера; програма підставляє сюди своє (файли на диску): { read(), write(дані) }
let backend = null
export const setStoreBackend = (b) => {
  backend = b
}

const readJson = (key) => {
  try {
    const d = JSON.parse(localStorage.getItem(key))
    return d && typeof d === 'object' ? d : null
  } catch {
    return null
  }
}

// Старі арени (окремі для двох світів) переходять у нові карти: токени «Дев’яти сонць» — на карту Сонця, «сплетіння» — на карту Сплетіння.
function migrate() {
  const lib = { uploaded: [], pics: {}, recent: [], net: true, people: [], cpics: {} }
  const scenes = { sun: emptyScene('sun'), sphere: emptyScene('sphere') }
  const take = (d, world) => {
    if (Array.isArray(d.uploaded)) for (const u of d.uploaded) if (!lib.uploaded.some((x) => x.id === u.id)) lib.uploaded.push(u)
    if (d.pics && typeof d.pics === 'object') Object.assign(lib.pics, d.pics)
    if (Array.isArray(d.recent)) lib.recent = [...new Set([...lib.recent, ...d.recent.map((id) => ALIAS[id] || id)])].slice(0, 12)
    if (d.net === false) lib.net = false
    for (const tk of Array.isArray(d.tokens) ? d.tokens : []) {
      if (!tk || typeof tk.x !== 'number' || typeof tk.y !== 'number') continue
      const ref = tk.kind === 'mon' ? ALIAS[tk.ref] || tk.ref : tk.ref
      const m = tk.kind === 'mon' ? MONSTERS.find((x) => x.id === ref) : null
      scenes[world].layers.push({
        uid: tk.uid || uid(), kind: tk.kind === 'char' ? 'char' : 'mon', ref,
        x: Math.round(tk.x * COLS * 2) / 2, y: Math.round(tk.y * ROWS * 2) / 2,
        size: sizeFor(m), n: tk.n || 1, color: tk.color || null, name: '', hidden: false, locked: false, opacity: 1,
      })
    }
  }
  const a = readJson(OLD_SUN)
  const b = readJson(OLD_SPHERE)
  if (a) take(a, 'sun')
  if (b) take(b, 'sphere')
  return a || b ? { lib, scenes } : null
}

// Перша версія вікна мала одну арену з двома половинами й смугою: кожна половина розтягується на свою карту.
export function splitLegacy(sc) {
  const split = Math.min(0.8, Math.max(0.2, Number(sc?.split) || 0.5))
  const cut = split * COLS
  const out = { sun: { loc: sc?.locs?.sun, layers: [] }, sphere: { loc: sc?.locs?.sphere, layers: [] } }
  for (const x of Array.isArray(sc?.layers) ? sc.layers : []) {
    if (!x || typeof x.x !== 'number') continue
    const left = x.x < cut
    out[left ? 'sun' : 'sphere'].layers.push({ ...x, x: left ? (x.x / cut) * COLS : ((x.x - cut) / (COLS - cut)) * COLS })
  }
  return out
}

const num = (v, fb) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : fb)

// Приводить карту (зі сховища чи з файлу) до безпечного вигляду
export function sanitizeScene(sceneIn, world = 'sun') {
  const sc = sceneIn && typeof sceneIn === 'object' ? sceneIn : {}
  const layers = []
  for (const x of Array.isArray(sc.layers) ? sc.layers : []) {
    if (!x || typeof x !== 'object' || !['char', 'mon', 'npc', 'mark'].includes(x.kind)) continue
    const ref = x.kind === 'mon' && ALIAS[x.ref] ? ALIAS[x.ref] : String(x.ref ?? '')
    layers.push({
      uid: typeof x.uid === 'string' && x.uid ? x.uid : uid(),
      kind: x.kind, ref,
      x: keepIn(num(x.x, COLS / 2), COLS), y: keepIn(num(x.y, ROWS / 2), ROWS),
      size: Math.min(10, Math.max(0.5, num(x.size, 1))), n: Math.max(1, Math.round(num(x.n, 1))),
      color: typeof x.color === 'string' ? x.color : null, name: typeof x.name === 'string' ? x.name.slice(0, 60) : '',
      icon: typeof x.icon === 'string' ? x.icon.slice(0, 4) : undefined,
      hidden: !!x.hidden, locked: !!x.locked, opacity: Math.min(1, Math.max(0.2, num(x.opacity, 1))), auto: !!x.auto,
    })
  }
  return { loc: typeof sc.loc === 'string' && sc.loc ? sc.loc : DEFAULT_LOC[world], layers }
}

export function readStore(given) {
  const own = given || backend
  const d = given || (backend ? backend.read() : readJson(STORE))
  const v1 = d || own ? null : readJson(STORE_V1)
  const old = d || v1 || own ? null : migrate()
  const legacy = v1?.scene ? splitLegacy(v1.scene) : null
  const src = d || v1 || {}
  const libIn = src.lib || old?.lib || {}
  const sc = (w) => sanitizeScene(d?.scenes?.[w] || legacy?.[w] || old?.scenes?.[w], w)
  const ui = { ...DEFAULT_UI, ...src.ui, panels: { ...DEFAULT_UI.panels, ...src.ui?.panels } }
  if (!WORLDS.includes(ui.world)) ui.world = 'sun'
  delete ui.zone
  return {
    scenes: { sun: sc('sun'), sphere: sc('sphere') },
    draws: cleanDraws(d?.draws),
    lib: {
      uploaded: Array.isArray(libIn.uploaded) ? libIn.uploaded : [],
      pics: libIn.pics && typeof libIn.pics === 'object' && !Array.isArray(libIn.pics) ? libIn.pics : {},
      recent: Array.isArray(libIn.recent) ? libIn.recent.map((id) => ALIAS[id] || id).slice(0, 12) : [],
      net: libIn.net !== false,
      // «свої» персонажі з картинкою й нові картинки героїв зі списку
      people: Array.isArray(libIn.people) ? libIn.people.filter((p) => p && typeof p.id === 'string' && typeof p.src === 'string').map((p) => ({ id: p.id, name: String(p.name || '').slice(0, 40), src: p.src })) : [],
      cpics: libIn.cpics && typeof libIn.cpics === 'object' && !Array.isArray(libIn.cpics) ? libIn.cpics : {},
    },
    lvls: src.lvls && typeof src.lvls === 'object' ? src.lvls : {},
    ui,
  }
}

export const writeStore = (data) => {
  if (backend) {
    backend.write(data)
    return true
  }
  try {
    localStorage.setItem(STORE, JSON.stringify(data))
    return true
  } catch {
    return false // сховище повне або недоступне
  }
}

// ───────────── Файл гри (*.tavern) ─────────────
// Уся гра одним файлом: обидві карти, малюнки, свої персонажі й картинки, рівні. Однаковий для сайту і для програми.
export const packGame = (data, name) => ({ app: 'dnd-tavern', v: 1, name, saved: new Date().toISOString(), data })
export function unpackGame(text) {
  const f = JSON.parse(text)
  if (f?.app !== 'dnd-tavern' || !f.data || typeof f.data !== 'object') throw new Error('not a game file')
  return { name: typeof f.name === 'string' ? f.name.slice(0, 60) : '', data: readStore(f.data) }
}
export const download = (text, name) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export { BOARD_W, BOARD_H, CELL, COLS, ROWS }

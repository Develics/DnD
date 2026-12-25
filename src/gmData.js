// «Майстер гри»: розміри поля, локації, правила автопідбору монстрів і підписи інтерфейсу.
// Автопідбір працює за правилами D&D 5e (DMG): бюджет XP залежить від рівня (LVL), кількості гравців і складності,
// а монстри відбираються за середовищем локації (де вони реально живуть).
import { MONSTERS } from './monstersData'

// Поле: 32 × 20 клітинок. 1 клітинка = 5 футів. На 100% масштабі клітинка — 40 пікселів.
export const CELL = 40
export const COLS = 32
export const ROWS = 20
export const BOARD_W = COLS * CELL
export const BOARD_H = ROWS * CELL
export const FT = 5

// Локації. img — картинка з src/assets/worlds (для готових карт); інші малюються на льоту.
// fx — анімовані ефекти поверх карти; c — основний колір (навігатор, мітки).
export const LOCATIONS = [
  { id: 'glade', icon: '🌳', img: 'arena-forest', fx: ['motes', 'beams'], c: '#5f9f4a', uk: 'Галявина Свідків', ru: 'Поляна Свидетелей' },
  { id: 'weave', icon: '🌌', img: 'sphere-weave', fx: ['stars'], c: '#7a55d8', uk: 'Сплетіння (карта)', ru: 'Сплетение (карта)' },
  { id: 'meadow', icon: '🌾', fx: ['cloud', 'motes'], c: '#8cc152', uk: 'Луг', ru: 'Луг' },
  { id: 'island', icon: '🏝️', fx: ['waves', 'cloud'], c: '#2fb5c4', uk: 'Острів', ru: 'Остров' },
  { id: 'water', icon: '🌊', fx: ['waves'], c: '#2a6fb8', uk: 'Вода', ru: 'Вода' },
  { id: 'forest', icon: '🌲', fx: ['beams', 'motes'], c: '#2f7a3d', uk: 'Ліс', ru: 'Лес' },
  { id: 'mountains', icon: '⛰️', fx: ['fog'], c: '#8d8378', uk: 'Гори', ru: 'Горы' },
  { id: 'desert', icon: '🏜️', fx: ['sand'], c: '#d9b160', uk: 'Пустеля', ru: 'Пустыня' },
  { id: 'swamp', icon: '🐸', fx: ['fog', 'bubbles'], c: '#6b7d3a', uk: 'Болото', ru: 'Болото' },
  { id: 'arctic', icon: '❄️', fx: ['aurora', 'snow'], c: '#9fd3ee', uk: 'Крига', ru: 'Льды' },
  { id: 'dungeon', icon: '🕯️', fx: ['torch', 'dust'], c: '#7b7468', uk: 'Підземелля', ru: 'Подземелье' },
  { id: 'ruins', icon: '🏚️', fx: ['dust', 'torch'], c: '#8f8a70', uk: 'Руїни', ru: 'Руины' },
  { id: 'volcano', icon: '🌋', fx: ['ember', 'lava'], c: '#e0562a', uk: 'Вулкан', ru: 'Вулкан' },
  { id: 'void', icon: '🪐', fx: ['stars'], c: '#8a5fd0', uk: 'Порожнеча', ru: 'Пустота' },
]
export const LOC_BY_ID = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]))

// Значки міток на карті
export const MARK_ICONS = ['📍', '⚑', '☠️', '⛺', '🚪', '💰', '❓', '🔥']
export const MARKS = ['#e5483a', '#f2c230', '#4fbf6a', '#4a90ff', '#a65cf0']

// ───────────── Правила D&D 5e (DMG): досвід за небезпеку, пороги складності, множник за кількістю ворогів ─────────────
export const XP_BY_CR = {
  '0': 10, '1/8': 25, '1/4': 50, '1/2': 100, '1': 200, '2': 450, '3': 700, '4': 1100, '5': 1800, '6': 2300, '7': 2900, '8': 3900,
  '9': 5000, '10': 5900, '11': 7200, '12': 8400, '13': 10000, '14': 11500, '15': 13000, '16': 15000, '17': 18000, '18': 20000,
  '19': 22000, '20': 25000, '21': 33000, '22': 41000, '23': 50000, '24': 62000, '30': 155000,
}
export const DIFFS = ['easy', 'medium', 'hard', 'deadly']
// пороги XP на одного персонажа: [легка, середня, складна, смертельна] для рівнів 1–20
export const THRESH = [
  null,
  [25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400], [125, 250, 375, 500],
  [250, 500, 750, 1100], [300, 600, 900, 1400], [350, 750, 1100, 1700], [450, 900, 1400, 2100],
  [550, 1100, 1600, 2400], [600, 1200, 1900, 2800], [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500],
  [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700], [1400, 2800, 4300, 6400], [1600, 3200, 4800, 7200],
  [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500], [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700],
]
const MULT = [0.5, 1, 1.5, 2, 2.5, 3, 4]
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// множник за кількістю ворогів; для малих груп (<3) він на крок вищий, для великих (6+) — на крок нижчий
export const multFor = (n, players) => {
  let i = n >= 15 ? 6 : n >= 11 ? 5 : n >= 7 ? 4 : n >= 3 ? 3 : n === 2 ? 2 : 1
  if (players < 3) i = Math.min(6, i + 1)
  else if (players >= 6) i = Math.max(0, i - 1)
  return MULT[i]
}
export const budgets = (lvl, players) => {
  const L = clamp(Math.round(lvl) || 1, 1, 20)
  const P = clamp(Math.round(players) || 1, 1, 12)
  return THRESH[L].map((x) => x * P)
}
// Складність за скоригованим XP: 0 — тривіальна, 1–4 — легка…смертельна
export const levelOf = (adj, lvl, players) => budgets(lvl, players).reduce((s, b, i) => (adj >= b ? i + 1 : s), 0)

// ───────────── Середовище: де які монстри живуть ─────────────
const R = (s) => new RegExp(s)
const STRICT_AQ = R('shark|kraken|octopus|merfolk|merrow|sahuagin|sea-|quipper|plesiosaurus|killer-whale|dragon-turtle|marid|giant-sea|aboleth|water-elemental|water-weird|reef')
const SEMI_AQ = R('crab|crocodile|frog|toad|bullywug|kuo-toa|lizardfolk|lizard-king|troglodyte|giant-lizard')
const SEA_AIR = R('harpy|pteranodon|blood-hawk|giant-eagle|roc|wyvern|giant-vulture|couatl|air-elemental|swarm-of-ravens|swarm-of-bats|djinni|bronze-dragon|blue-dragon|green-dragon|black-dragon|hippogriff|griffon|pegasus')
const WATER_FLY = R('harpy|pteranodon|roc|wyvern|air-elemental|djinni|bronze-dragon|blue-dragon|green-dragon|black-dragon')
const COLD = R('yeti|polar|white-dragon|ice-|frost|winter|remorhaz|mammoth')
const HOT = R('fire-|salamander|azer|magma|magmin|efreeti|red-dragon|hell-hound|flameskull|red-slaad|brass-dragon|dao')

const HAB = {
  meadow: {
    t: { beast: 1, humanoid: 0.9, fey: 1.2, plant: 0.7, giant: 0.5, monstrosity: 0.6, celestial: 0.35, swarm: 0.6, dragon: 0.2, undead: 0.12, construct: 0.1, elemental: 0.15, ooze: 0.15 },
    boost: 'wolf|boar|deer|elk|horse|pony|goat|eagle|hawk|griffon|hippogriff|pegasus|unicorn|centaur|satyr|sprite|pixie|blink-dog|ankheg|awakened|dryad|goblin|hobgoblin|orc|gnoll|bandit|scout|thug|ogre|bugbear|bear|lion|tiger|panther|worg|hyena|axe-beak|rhinoceros|swarm-of-insects|swarm-of-ravens|green-hag|harpy|treant|mastiff|giant-boar|giant-elk|giant-badger|wereboar|werewolf',
    ban: COLD.source,
  },
  forest: {
    t: { beast: 1, fey: 1, plant: 1, humanoid: 0.8, monstrosity: 0.9, giant: 0.6, undead: 0.35, swarm: 0.7, dragon: 0.3, celestial: 0.3, ooze: 0.3, construct: 0.08, elemental: 0.12 },
    boost: 'wolf|worg|bear|owlbear|boar|elk|panther|tiger|spider|phase-spider|ettercap|drider|dryad|treant|awakened|blight|shambling|myconid|violet-fungus|sprite|pixie|satyr|green-hag|blink-dog|centaur|unicorn|pegasus|displacer|wereboar|werewolf|werebear|bandit|goblin|hobgoblin|orc|gnoll|ogre|troll|green-dragon|faerie|giant-owl|swarm-of-spiders|swarm-of-insects|dire-wolf|giant-wolf-spider|ape|giant-ape|bugbear|owl',
    ban: COLD.source,
  },
  mountains: {
    t: { giant: 1.2, dragon: 0.9, monstrosity: 1, beast: 0.7, humanoid: 0.8, elemental: 0.6, undead: 0.25, fey: 0.1, construct: 0.4, celestial: 0.3 },
    boost: 'giant|griffon|hippogriff|roc|wyvern|manticore|chimera|harpy|eagle|goat|yeti|troll|ogre|ettin|cyclops|dragon|gargoyle|earth-elemental|galeb|xorn|air-elemental|cloud|storm|orc|goblin|bugbear|hobgoblin|worg|winter-wolf|remorhaz|bear|mammoth|oni|fomorian',
  },
  desert: {
    t: { beast: 0.8, monstrosity: 1, undead: 0.8, elemental: 0.9, humanoid: 0.7, dragon: 0.6, construct: 0.5, fiend: 0.35, swarm: 0.6 },
    boost: 'scorpion|camel|vulture|jackal|hyena|lion|snake|constrictor|mummy|sphinx|lamia|medusa|basilisk|manticore|gorgon|bulette|ankheg|dust-mephit|efreeti|djinni|dao|salamander|blue-dragon|brass-dragon|bandit|tribal|berserker|thri-kreen|yuan-ti|giant-lizard|death-dog|jackalwere|gnoll|wight|androsphinx|gynosphinx|rakshasa',
    ban: `${COLD.source}|plant|treant|dryad`,
  },
  swamp: {
    t: { beast: 0.8, plant: 1, undead: 0.9, monstrosity: 1, humanoid: 0.6, ooze: 1, fey: 0.7, swarm: 0.8, dragon: 0.4, aberration: 0.35 },
    boost: 'crocodile|frog|toad|bullywug|lizardfolk|lizard-king|troglodyte|hydra|black-dragon|hag|will-o|ghoul|ghast|shambling|violet-fungus|myconid|gas-spore|otyugh|ochre|gray-ooze|black-pudding|gelatinous|stirge|spider|swarm-of-insects|swarm-of-poisonous|wereboar|zombie|ghost|banshee|yuan-ti|giant-leech|blight|mud-mephit|water-weird',
    ban: COLD.source,
  },
  arctic: {
    t: { beast: 0.8, giant: 1, monstrosity: 0.9, elemental: 0.6, undead: 0.4, dragon: 0.6, humanoid: 0.5, fey: 0.2, construct: 0.25 },
    boost: 'polar-bear|winter-wolf|wolf|yeti|frost|remorhaz|ice-|white-dragon|mammoth|saber|elk|owl|berserker|werebear|cave-bear|snowy|orc|giant-eagle|dire-wolf',
    ban: HOT.source,
  },
  dungeon: {
    t: { undead: 1, aberration: 1, ooze: 1, construct: 1, monstrosity: 0.9, humanoid: 0.8, fiend: 0.5, beast: 0.3, plant: 0.5, elemental: 0.3, dragon: 0.25, swarm: 0.7, giant: 0.35, fey: 0.1 },
    boost: 'skeleton|zombie|ghoul|ghast|wight|specter|shadow|wraith|ghost|mummy|vampire|gelatinous|ooze|pudding|mimic|rust-monster|carrion-crawler|grick|darkmantle|piercer|roper|umber-hulk|cloaker|otyugh|mind-flayer|beholder|intellect|nothic|gibbering|drow|duergar|kobold|goblin|hobgoblin|bugbear|grimlock|quaggoth|troglodyte|kuo-toa|myconid|violet|gas-spore|shrieker|giant-spider|giant-rat|swarm-of-rats|swarm-of-bats|stirge|animated-armor|flying-sword|golem|helmed|gargoyle|minotaur|medusa|basilisk|cockatrice|death-dog|cult|imp|quasit|lemure|ettercap|drider|phase-spider|spectator|bat',
    ban: `${COLD.source}|${SEA_AIR.source}`,
  },
  ruins: {
    t: { undead: 1, humanoid: 1, construct: 0.8, monstrosity: 0.6, fiend: 0.45, beast: 0.4, ooze: 0.5, swarm: 0.7, giant: 0.5, fey: 0.15, plant: 0.3, dragon: 0.25 },
    boost: 'bandit|cultist|cult|thug|spy|assassin|knight|guard|veteran|wererat|ghoul|ghast|poltergeist|ghost|banshee|animated-armor|gargoyle|scarecrow|swarm-of-rats|giant-rat|vampire|helmed|stirge|shadow|specter|wight|skeleton|zombie|mimic|rug-of-smothering|imp|quasit|kobold|goblin|bugbear|gnoll|hobgoblin|ogre|troll|priest|mage|flying-sword|gelatinous|owlbear|raven',
    ban: `${COLD.source}|${STRICT_AQ.source}`,
  },
  volcano: {
    t: { elemental: 1.2, fiend: 1, dragon: 1, giant: 0.7, monstrosity: 0.8, construct: 0.4, undead: 0.3, humanoid: 0.3, beast: 0.15 },
    boost: 'fire-|salamander|azer|magma|magmin|efreeti|red-dragon|hell-hound|barbed-devil|imp|cambion|fire-giant|gargoyle|xorn|earth-elemental|dao|flameskull|smoke-mephit|steam-mephit|chimera|cyclops|manticore|hydra|red-slaad|balor|pit-fiend|marilith|vrock|hezrou|quasit|helmed|iron-golem|clay-golem',
    ban: `${COLD.source}|water-|sea-|shark|kraken`,
  },
  void: {
    t: { aberration: 1.2, fiend: 1, celestial: 0.9, elemental: 0.9, construct: 0.9, undead: 0.7, dragon: 0.7, monstrosity: 0.5, fey: 0.5, humanoid: 0.3, giant: 0.4, ooze: 0.35, beast: 0.04, plant: 0.08 },
    boost: 'slaad|beholder|spectator|death-tyrant|mind-flayer|intellect|nothic|gibbering|flumph|cloaker|githyanki|githzerai|drone|shield-guardian|helmed|iron-golem|deva|planetar|solar|couatl|empyrean|invisible-stalker|air-elemental|will-o|ghost|wraith|specter|shadow|banshee|lich|death-knight|imp|quasit|dretch|manes|lemure|barlgura|nycaloth|displacer|phase-spider|blink-dog|marid|djinni|devil|demon|grell|chuul|umber|aboleth',
  },
}
HAB.island = {
  t: { beast: 1, humanoid: 1, monstrosity: 0.9, dragon: 0.4, plant: 0.6, swarm: 0.6, elemental: 0.5, undead: 0.5, fey: 0.4, giant: 0.5, fiend: 0.15, aberration: 0.15 },
  boost: `${STRICT_AQ.source}|crab|crocodile|harpy|pteranodon|wyvern|giant-lizard|lizard|allosaurus|ankylosaurus|triceratops|tyrannosaurus|bandit|scout|tribal|veteran|swarm-of-quippers|roc|bullywug|lizardfolk|merfolk|spy|thug|giant-frog|giant-toad|ape|panther|saber`,
  ban: COLD.source,
}
HAB.water = {
  t: { beast: 0.7, monstrosity: 0.7, elemental: 0.6, dragon: 0.3, humanoid: 0.4, aberration: 0.4, fey: 0.3, swarm: 0.6, undead: 0.2 },
  boost: `${STRICT_AQ.source}|${SEMI_AQ.source}|${WATER_FLY.source}|sea-hag|giant-sea-horse|swarm-of-quippers|dragon-turtle|marid|swarm-of-poisonous`,
  only: true,
}
// готові карти — ті самі правила, що в схожих локацій
const ALIAS_LOC = { glade: ['forest', 'meadow'], weave: ['void'] }

const poolCache = new Map()
const xpOf = (m) => XP_BY_CR[m.cr] ?? 0

// Вага монстра в локації (0 — тут не живе)
function weightIn(m, locId) {
  const h = HAB[locId]
  if (!h) return 0
  const id = m.id
  const water = locId === 'water' || locId === 'island'
  if (STRICT_AQ.test(id) && !water) return 0
  let w = h.t[m.type] ?? 0.06
  if (h.ban && R(h.ban).test(id)) return 0
  const boosted = h.boost && R(h.boost).test(id)
  if (h.only && !boosted) return 0
  if (boosted) w *= 3
  if (SEMI_AQ.test(id) && !['water', 'island', 'swamp'].includes(locId)) w *= 0.35
  return w
}

export function habitatPool(locId) {
  if (poolCache.has(locId)) return poolCache.get(locId)
  const ids = ALIAS_LOC[locId] || [locId]
  const out = []
  for (const m of MONSTERS) {
    const xp = xpOf(m)
    if (!xp) continue
    const w = Math.max(...ids.map((id) => weightIn(m, id)))
    if (w > 0) out.push({ m, xp, w })
  }
  poolCache.set(locId, out)
  return out
}

const weighted = (list, rand) => {
  let s = 0
  for (const e of list) s += e.w
  let x = rand() * s
  for (const e of list) {
    x -= e.w
    if (x <= 0) return e
  }
  return list[list.length - 1]
}
const randInt = (a, b, rand) => a + Math.floor(rand() * (b - a + 1))

const sumOf = (list, players) => {
  const n = list.reduce((s, e) => s + e.n, 0)
  const base = list.reduce((s, e) => s + e.e.xp * e.n, 0)
  return { n, base, adj: base * multFor(n, players) }
}

// Автопідбір: повертає { list: [{ id, n, cr, xp, type }], base, adj, budget, level } для обраної локації.
// Ціль — «скоригований» XP у межах обраної складності: від її порога до порога наступної (для смертельної — до +45%).
export function pickEncounter({ loc, lvl, players, diff = 'hard', rand = Math.random }) {
  const L = clamp(Math.round(lvl) || 1, 1, 20)
  const P = clamp(Math.round(players) || 1, 1, 12)
  const di = Math.max(0, DIFFS.indexOf(diff))
  const budget = THRESH[L][di] * P
  const hi = di < 3 ? THRESH[L][di + 1] * P * 0.97 : budget * 1.45
  const mid = (budget + hi) / 2
  const all = habitatPool(loc)
  // дрібниця на кшталт краба проти дорослого дракона не підходить: найменший XP — частка бюджету
  const floor = Math.min(budget * 0.025, 200)
  const pool = all.filter((e) => e.xp <= hi && (e.xp >= floor || budget < 120))
  let best = null
  const consider = (list) => {
    const s = sumOf(list, P)
    if (s.n > 14 || s.adj < budget || s.adj > hi) return
    // ближче до середини смуги — краще; «рідні» для локації монстри й різноманіття дають бонус; трохи випадковості
    const home = list.reduce((a, e) => a + e.e.w * e.n, 0) / s.n
    const kinds = list.length
    const fit = 1 - Math.abs(s.adj - mid) / Math.max(1, hi - budget)
    const score = fit * 2 + home * 0.9 + (kinds > 1 ? 0.3 : 0) + rand() * 1.2
    if (!best || score > best.score) best = { list, ...s, score }
  }

  if (pool.length) {
    for (let i = 0; i < 1400; i++) {
      const r = rand()
      if (r < 0.14) {
        const c = pool.filter((e) => e.xp >= budget * 0.5)
        if (c.length) consider([{ e: weighted(c, rand), n: 1 }])
      } else if (r < 0.32) {
        const c = pool.filter((e) => e.xp >= budget * 0.18 && e.xp <= hi * 0.62)
        if (c.length) {
          const a = weighted(c, rand)
          const b = rand() < 0.5 ? a : weighted(c, rand)
          consider(a === b ? [{ e: a, n: 2 }] : [{ e: a, n: 1 }, { e: b, n: 1 }])
        }
      } else if (r < 0.58) {
        const c = pool.filter((e) => e.xp <= hi * 0.36)
        if (c.length) consider([{ e: weighted(c, rand), n: randInt(3, 9, rand) }])
      } else if (r < 0.84) {
        const bosses = pool.filter((e) => e.xp >= budget * 0.3 && e.xp <= hi * 0.85)
        if (bosses.length) {
          const b = weighted(bosses, rand)
          const minions = pool.filter((e) => e.xp <= b.xp / 3 && e.xp >= b.xp / 40)
          if (minions.length) consider([{ e: b, n: 1 }, { e: weighted(minions, rand), n: randInt(2, 7, rand) }])
        }
      } else {
        const c = pool.filter((e) => e.xp <= hi * 0.42)
        if (c.length > 2) {
          const set = [...new Set([weighted(c, rand), weighted(c, rand), weighted(c, rand)])]
          consider(set.map((e) => ({ e, n: randInt(1, 3, rand) })))
        }
      }
    }
  }
  if (!best) {
    // запасний варіант: найсильніший одиночний монстр у межах бюджету, а якщо таких немає — найслабший у локації
    const fit = pool.length ? pool.reduce((a, b) => (b.xp > a.xp ? b : a)) : all.reduce((a, b) => (b.xp < a.xp ? b : a), all[0])
    if (!fit) return { list: [], base: 0, adj: 0, budget, level: 0 }
    const n = pool.length ? Math.max(1, Math.min(8, Math.floor(budget / (fit.xp * 2)))) : 1
    best = { list: [{ e: fit, n }], ...sumOf([{ e: fit, n }], P) }
  }
  const level = levelOf(best.adj, L, P)
  return {
    list: best.list
      .map(({ e, n }) => ({ id: e.m.id, n, cr: e.m.cr, xp: e.xp, type: e.m.type }))
      .sort((a, b) => b.xp - a.xp),
    base: best.base,
    adj: best.adj,
    budget,
    level,
  }
}

// ───────────── Підписи інтерфейсу ─────────────
export const gmUi = {
  uk: {
    title: 'Майстер гри',
    doc: 'Арена.gm',
    sun: 'Сонце',
    sphere: 'Велике сплетіння сфер',
    sphereShort: 'Сплетіння',
    sunFull: 'Сонце · Дев’ять великих сонць',
    close: 'Закрити Майстра гри',
    loading: ['Завантаження ядра…', 'Бестіарій: монстри D&D…', 'Карти локацій…', 'Персонажі «Дев’яти великих»…', 'Готово'],
    menus: { file: 'Файл', edit: 'Редагувати', image: 'Зображення', layer: 'Шар', select: 'Виділення', filter: 'Фільтр', view: 'Перегляд', window: 'Вікно', help: 'Довідка' },
    m: {
      new: 'Нова сцена', save: 'Зберегти сцену (.json)', open: 'Відкрити сцену…', exit: 'Закрити Майстра гри',
      undo: 'Скасувати', redo: 'Повторити', del: 'Видалити виділене', dup: 'Дублювати', clearAll: 'Очистити карту',
      fit: 'Вмістити на екран', z100: 'Масштаб 100%', zin: 'Збільшити', zout: 'Зменшити',
      toFront: 'На передній план', toBack: 'На задній план', hide: 'Приховати / показати', lock: 'Заблокувати / розблокувати',
      selNone: 'Зняти виділення', selMon: 'Усі монстри', selChar: 'Усі персонажі', selNpc: 'Усі жителі', selMark: 'Усі мітки',
      loc: 'Локація на карті', mapSun: 'Карта Сонця', mapSphere: 'Карта Великого сплетіння сфер', fx: 'Анімація ефектів',
      grid: 'Сітка', rulers: 'Лінійки', labels: 'Підписи токенів', snap: 'Прив’язка до сітки', emblems: 'Емблема світу на карті', dockR: 'Права панель', selAll: 'Усе',
      pLib: 'Бібліотека', pNav: 'Навігатор', pAuto: 'Автопідбір', pDock: 'Шари / Історія', pMusic: 'Музика',
      keys: 'Гарячі клавіші', about: 'Про Майстра гри',
    },
    tools: { move: 'Переміщення', hand: 'Рука', zoom: 'Масштаб', mark: 'Мітка локації', pen: 'Олівець', ruler: 'Лінійка', erase: 'Ластик' },
    opt: {
      move: 'Тягни токени по карті. Клік по токену — виділення.',
      hand: 'Тягни, щоб рухати полотно. Колесо миші — масштаб.',
      zoom: 'Клік — збільшити, Alt+клік — зменшити.',
      mark: 'Значок мітки:', markHint: 'Клік по карті ставить мітку.',
      ruler: 'Тягни по карті: лінія міряє відстань, конус / квадрат / коло — зону атаки.', dist: 'Відстань', ft: 'фт', cells: 'кл.', clearRuler: 'Прибрати',
      shapeTip: 'Що малювати', radius: 'радіус',
      shapes: { line: 'Лінія', cone: 'Конус', square: 'Квадрат', circle: 'Коло' },
      erase: 'Клік по токену чи мітці прибирає їх. Лінії олівця стираються, якщо по них провести.',
      fit: 'Вмістити', z100: '100%',
    },
    lib: { title: 'Бібліотека', chars: 'Персонажі', mons: 'Монстри', hint: 'Клікни або перетягни на карту.', music: 'Музика', upload: '＋ Своя картинка', clear: '🗑 Очистити', empty: 'Поки що тут нікого. Нові персонажі «Дев’яти великих» з’являться тут.',
      uploadChar: '＋ Свій персонаж', uploadCharHint: 'Файл із ім’ям героя (dragonborn.png) замінить його картинку, будь-яка інша назва додасть нового персонажа.',
      mine: 'Свій персонаж', pic: 'Змінити картинку', rename: 'Змінити ім’я', del: 'Видалити персонажа', reset: 'Повернути стару картинку', namePh: 'Ім’я' },
    nav: 'Навігатор',
    auto: {
      title: 'Автопідбір монстрів',
      location: 'Локація', lvl: 'LVL групи', players: 'Гравців', fromMap: 'з карти', diff: 'Складність',
      diffs: { easy: 'Легка', medium: 'Середня', hard: 'Складна', deadly: 'Смертельна' },
      levels: ['Тривіальна', 'Легка', 'Середня', 'Складна', 'Смертельна'],
      roll: 'Підібрати', again: 'Інший варіант', place: 'Розставити на карті', replace: 'Замінити попередніх',
      budget: 'Бюджет', xp: 'XP', adj: 'з урахуванням кількості', none: 'Для цієї локації не знайшлось монстрів.',
      info: (l, p, d, b) => `LVL ${l} × ${p} гравців: бюджет «${d}» зустрічі — ${b} XP.`,
      avgLvl: 'середній LVL персонажів на карті', placed: (n) => `Розставлено монстрів: ${n}`,
      tip: 'Монстри підбираються за середовищем локації, LVL і кількістю гравців за таблицями D&D 5e.',
    },
    dock: { layers: 'Шари', history: 'Історія', props: 'Властивості', noLayers: 'Шарів немає. Додай персонажів чи монстрів.', start: 'Початок', none: 'Нічого не виділено.' },
    props: { name: 'Назва', pos: 'Позиція (клітинки)', size: 'Розмір (клітинок)', opacity: 'Непрозорість', ring: 'Колір кільця', zone: 'Світ', lock: 'Заблоковано', hide: 'Приховано', lvl: 'LVL персонажа' },
    layerKinds: { char: 'Персонаж', mon: 'Монстр', npc: 'Житель', mark: 'Мітка' },
    towns: { tab: 'Міста', hint: 'Клікни або перетягни жителя на карту.', place: 'Поставити на карту', remove: 'Прибрати з карти', about: 'Хто це', help: 'Чим допоможе', more: 'Нові міста з’являться тут самі.', find: 'Місто, ім’я, раса або роль', none: 'Нікого не знайшлося' },
    pen: {
      color: 'Колір', size: 'Товщина', sizes: ['Тонка', 'Середня', 'Товста'], undo: 'Скасувати останню лінію', all: 'Стерти всі малюнки', mine: 'Стерти моє', allow: 'Гравці можуть малювати',
      hint: 'Малюй по карті. Права кнопка миші — гумка, Ctrl+Z — скасувати лінію.', rub: 'Гумка', rubHint: 'Проведи по своїх лініях, щоб стерти їх.', rubNone: 'Ти ще нічого не намалював.', off: 'Майстер вимкнув малювання', cleared: 'Малюнки стерто',
      fresh: 'Малюнки олівця на цій карті зітруться назавжди.',
    },
    online: {
      title: 'Онлайн-кімната', btn: 'Онлайн', menu: 'Онлайн-кімната…',
      intro: 'Створи кімнату й надішли гравцям посилання. Кожен рухає лише свого персонажа, решту карти вони бачать, але не змінюють.',
      create: 'Створити кімнату', starting: 'Підключення до сервера…', link: 'Посилання для гравців', copy: 'Копіювати', copied: 'Скопійовано ✓', code: 'Код кімнати', how: 'Гравець вводить цей код на сайті або в програмі. Або просто відкриває посилання нижче.',
      players: 'Гравці', none: 'Поки що нікого — надішли посилання.', control: 'Керує', nobody: '— ніхто —', kick: 'Вилучити з кімнати', stop: 'Закрити кімнату', on: 'у мережі', off: 'вийшов',
      keep: 'Не закривай це вікно Майстра, поки йде гра: кімната живе саме тут. Приховані шари гравцям не показуються.',
      errNet: 'Жоден із серверів не відповідає. Перевір інтернет або VPN. Щойно зв’язок з’явиться, кімната відкриється сама.', errLoad: 'Не вдалося завантажити модуль зв’язку. Онови сторінку (F5) і спробуй ще раз.', errOther: 'Не вдалося створити кімнату.', retry: 'Спробувати ще раз',
      toastOn: 'Кімнату створено', toastOff: 'Кімнату закрито', joined: (n) => `${n} у кімнаті`, count: (n) => `${n} гр.`,
    },
    player: {
      title: 'Гра онлайн', hello: 'Як тебе звати?', name: 'Твоє ім’я', join: 'Увійти в кімнату', defName: 'Гравець', room: 'Кімната',
      connecting: 'З’єднання з Майстром…', noServer: 'Жоден із серверів не відповідає. Перевір інтернет або VPN — пробую ще раз…', reload: 'Не вдалося завантажити зв’язок. Онови сторінку (F5).', online: 'З’єднано', offline: 'Немає зв’язку, пробую ще раз…', nohost: 'Майстер ще не відкрив кімнату. Чекаю…', wait: 'Чекаю на карту від Майстра…',
      who: 'Ким ти граєш?', mine: 'Це твій персонаж', free: 'вільний', takenBy: (n) => `грає ${n}`, release: 'Відпустити', onMap: 'на карті',
      hintMove: 'Тягни свого персонажа по карті. Тягни порожнє місце — рухаєш карту, колесо — масштаб.', hintPick: 'Обери персонажа в списку, щоб ним рухати.', hintLocked: 'Майстер закріпив твого персонажа.',
      move: 'Рух', fit: 'Вмістити', roster: 'У кімнаті', full: 'Кімната заповнена (до 12 гравців).', kicked: 'Майстер вилучив тебе з кімнати.', leave: 'Вийти', zin: 'Збільшити', zout: 'Зменшити', snap: 'Прив’язка до сітки',
    },
    status: { cursor: 'Курсор', sel: 'Виділено', layers: 'Шарів', party: 'Група' },
    h: {
      add: 'Додано', move: 'Переміщення', del: 'Видалення', recolor: 'Колір', props: 'Властивості', loc: 'Локація',
      mark: 'Мітка', auto: 'Автопідбір', clear: 'Очищення', fresh: 'Нова сцена', order: 'Порядок шарів', dup: 'Дублювання', vis: 'Видимість',
      lock: 'Блокування', open: 'Відкриття сцени',
    },
    game: { save: 'Зберегти всю гру у файл…', open: 'Відкрити гру з файлу…', ask: 'Відкрити гру з файлу? Поточна гра в цьому браузері зміниться на неї. Якщо вона ще потрібна, спершу збережи її у файл.', saved: 'Гру збережено у файл', bad: 'Це не файл гри', big: 'Гра завелика для браузера. Відкрий її в програмі «Майстер гри».', file: 'Моя гра' },
    toast: { saved: 'Сцену збережено у файл', badFile: 'Не вдалося відкрити файл сцени', nothing: 'Нічого виділити', cleared: 'Карту очищено' },
    confirm: { clear: 'Прибрати всі токени й мітки з карти?', fresh: 'Почати нову сцену? Поточну можна повернути в «Історії».' },
    keys: [
      ['V', 'Переміщення'], ['H', 'Рука (або тримай Пробіл)'], ['Z', 'Масштаб'], ['M', 'Мітка'], ['B', 'Олівець'], ['U', 'Лінійка'], ['E', 'Ластик'],
      ['Ctrl+Z / Ctrl+Shift+Z', 'Скасувати / повторити'], ['Del', 'Видалити виділене'], ['Ctrl+J', 'Дублювати'],
      ['Ctrl+0 / Ctrl+1', 'Вмістити / 100%'], ['Ctrl + / −', 'Збільшити / зменшити'], ['G', 'Сітка'], ['Esc', 'Зняти виділення, закрити вікно'],
    ],
    aboutText: 'Майстер гри — робочий стіл ведучого: дві арени (карта Сонця і карта Великого сплетіння сфер), бестіарій D&D, мітки локацій і автопідбір монстрів.',
    help: 'Довідка',
    ok: 'Гаразд',
    sunDesc: 'Світ Сонця',
    sphereDesc: 'Світ сплетіння',
  },
  ru: {
    title: 'Мастер игры',
    doc: 'Арена.gm',
    sun: 'Солнце',
    sphere: 'Великое сплетение сфер',
    sphereShort: 'Сплетение',
    sunFull: 'Солнце · Девять великих солнц',
    close: 'Закрыть Мастера игры',
    loading: ['Загрузка ядра…', 'Бестиарий: монстры D&D…', 'Карты локаций…', 'Персонажи «Девяти великих»…', 'Готово'],
    menus: { file: 'Файл', edit: 'Правка', image: 'Изображение', layer: 'Слой', select: 'Выделение', filter: 'Фильтр', view: 'Просмотр', window: 'Окно', help: 'Справка' },
    m: {
      new: 'Новая сцена', save: 'Сохранить сцену (.json)', open: 'Открыть сцену…', exit: 'Закрыть Мастера игры',
      undo: 'Отменить', redo: 'Повторить', del: 'Удалить выделенное', dup: 'Дублировать', clearAll: 'Очистить карту',
      fit: 'Вместить в экран', z100: 'Масштаб 100%', zin: 'Увеличить', zout: 'Уменьшить',
      toFront: 'На передний план', toBack: 'На задний план', hide: 'Скрыть / показать', lock: 'Заблокировать / разблокировать',
      selNone: 'Снять выделение', selMon: 'Все монстры', selChar: 'Все персонажи', selNpc: 'Все жители', selMark: 'Все метки',
      loc: 'Локация на карте', mapSun: 'Карта Солнца', mapSphere: 'Карта Великого сплетения сфер', fx: 'Анимация эффектов',
      grid: 'Сетка', rulers: 'Линейки', labels: 'Подписи токенов', snap: 'Привязка к сетке', emblems: 'Эмблема мира на карте', dockR: 'Правая панель', selAll: 'Всё',
      pLib: 'Библиотека', pNav: 'Навигатор', pAuto: 'Автоподбор', pDock: 'Слои / История', pMusic: 'Музыка',
      keys: 'Горячие клавиши', about: 'О Мастере игры',
    },
    tools: { move: 'Перемещение', hand: 'Рука', zoom: 'Масштаб', mark: 'Метка локации', pen: 'Карандаш', ruler: 'Линейка', erase: 'Ластик' },
    opt: {
      move: 'Тяни токены по карте. Клик по токену — выделение.',
      hand: 'Тяни, чтобы двигать холст. Колесо мыши — масштаб.',
      zoom: 'Клик — увеличить, Alt+клик — уменьшить.',
      mark: 'Значок метки:', markHint: 'Клик по карте ставит метку.',
      ruler: 'Тяни по карте: линия измеряет расстояние, конус / квадрат / круг — зону атаки.', dist: 'Расстояние', ft: 'фт', cells: 'кл.', clearRuler: 'Убрать',
      shapeTip: 'Что рисовать', radius: 'радиус',
      shapes: { line: 'Линия', cone: 'Конус', square: 'Квадрат', circle: 'Круг' },
      erase: 'Клик по токену или метке убирает их. Линии карандаша стираются, если по ним провести.',
      fit: 'Вместить', z100: '100%',
    },
    lib: { title: 'Библиотека', chars: 'Персонажи', mons: 'Монстры', hint: 'Кликни или перетащи на карту.', music: 'Музыка', upload: '＋ Своя картинка', clear: '🗑 Очистить', empty: 'Пока здесь никого нет. Новые персонажи «Девяти великих» появятся здесь.',
      uploadChar: '＋ Свой персонаж', uploadCharHint: 'Файл с именем героя (dragonborn.png) заменит его картинку, любое другое название добавит нового персонажа.',
      mine: 'Свой персонаж', pic: 'Сменить картинку', rename: 'Сменить имя', del: 'Удалить персонажа', reset: 'Вернуть прежнюю картинку', namePh: 'Имя' },
    nav: 'Навигатор',
    auto: {
      title: 'Автоподбор монстров',
      location: 'Локация', lvl: 'LVL группы', players: 'Игроков', fromMap: 'с карты', diff: 'Сложность',
      diffs: { easy: 'Лёгкая', medium: 'Средняя', hard: 'Сложная', deadly: 'Смертельная' },
      levels: ['Тривиальная', 'Лёгкая', 'Средняя', 'Сложная', 'Смертельная'],
      roll: 'Подобрать', again: 'Другой вариант', place: 'Расставить на карте', replace: 'Заменить прежних',
      budget: 'Бюджет', xp: 'XP', adj: 'с учётом количества', none: 'Для этой локации не нашлось монстров.',
      info: (l, p, d, b) => `LVL ${l} × ${p} игроков: бюджет «${d}» встречи — ${b} XP.`,
      avgLvl: 'средний LVL персонажей на карте', placed: (n) => `Расставлено монстров: ${n}`,
      tip: 'Монстры подбираются по среде локации, LVL и числу игроков по таблицам D&D 5e.',
    },
    dock: { layers: 'Слои', history: 'История', props: 'Свойства', noLayers: 'Слоёв нет. Добавь персонажей или монстров.', start: 'Начало', none: 'Ничего не выделено.' },
    props: { name: 'Название', pos: 'Позиция (клетки)', size: 'Размер (клеток)', opacity: 'Непрозрачность', ring: 'Цвет кольца', zone: 'Мир', lock: 'Заблокировано', hide: 'Скрыто', lvl: 'LVL персонажа' },
    layerKinds: { char: 'Персонаж', mon: 'Монстр', npc: 'Житель', mark: 'Метка' },
    towns: { tab: 'Города', hint: 'Кликни или перетащи жителя на карту.', place: 'Поставить на карту', remove: 'Убрать с карты', about: 'Кто это', help: 'Чем поможет', more: 'Новые города появятся здесь сами.', find: 'Город, имя, раса или роль', none: 'Никого не нашлось' },
    pen: {
      color: 'Цвет', size: 'Толщина', sizes: ['Тонкая', 'Средняя', 'Толстая'], undo: 'Отменить последнюю линию', all: 'Стереть все рисунки', mine: 'Стереть моё', allow: 'Игроки могут рисовать',
      hint: 'Рисуй по карте. Правая кнопка мыши — ластик, Ctrl+Z — отменить линию.', rub: 'Ластик', rubHint: 'Проведи по своим линиям, чтобы стереть их.', rubNone: 'Ты ещё ничего не нарисовал.', off: 'Мастер выключил рисование', cleared: 'Рисунки стёрты',
      fresh: 'Рисунки карандаша на этой карте сотрутся навсегда.',
    },
    online: {
      title: 'Онлайн-комната', btn: 'Онлайн', menu: 'Онлайн-комната…',
      intro: 'Создай комнату и отправь игрокам ссылку. Каждый двигает только своего персонажа, остальную карту они видят, но не меняют.',
      create: 'Создать комнату', starting: 'Подключение к серверу…', link: 'Ссылка для игроков', copy: 'Копировать', copied: 'Скопировано ✓', code: 'Код комнаты', how: 'Игрок вводит этот код на сайте или в программе. Или просто открывает ссылку ниже.',
      players: 'Игроки', none: 'Пока никого — отправь ссылку.', control: 'Управляет', nobody: '— никто —', kick: 'Убрать из комнаты', stop: 'Закрыть комнату', on: 'в сети', off: 'вышел',
      keep: 'Не закрывай это окно Мастера, пока идёт игра: комната живёт именно здесь. Скрытые слои игрокам не показываются.',
      errNet: 'Ни один из серверов не отвечает. Проверь интернет или VPN. Как только связь появится, комната откроется сама.', errLoad: 'Не удалось загрузить модуль связи. Обнови страницу (F5) и попробуй ещё раз.', errOther: 'Не удалось создать комнату.', retry: 'Попробовать ещё раз',
      toastOn: 'Комната создана', toastOff: 'Комната закрыта', joined: (n) => `${n} в комнате`, count: (n) => `${n} игр.`,
    },
    player: {
      title: 'Игра онлайн', hello: 'Как тебя зовут?', name: 'Твоё имя', join: 'Войти в комнату', defName: 'Игрок', room: 'Комната',
      connecting: 'Соединение с Мастером…', noServer: 'Ни один из серверов не отвечает. Проверь интернет или VPN — пробую ещё раз…', reload: 'Не удалось загрузить связь. Обнови страницу (F5).', online: 'Соединено', offline: 'Нет связи, пробую ещё раз…', nohost: 'Мастер ещё не открыл комнату. Жду…', wait: 'Жду карту от Мастера…',
      who: 'Кем ты играешь?', mine: 'Это твой персонаж', free: 'свободен', takenBy: (n) => `играет ${n}`, release: 'Отпустить', onMap: 'на карте',
      hintMove: 'Тяни своего персонажа по карте. Тяни пустое место — двигаешь карту, колесо — масштаб.', hintPick: 'Выбери персонажа в списке, чтобы им двигать.', hintLocked: 'Мастер закрепил твоего персонажа.',
      move: 'Движение', fit: 'Вместить', roster: 'В комнате', full: 'Комната заполнена (до 12 игроков).', kicked: 'Мастер убрал тебя из комнаты.', leave: 'Выйти', zin: 'Увеличить', zout: 'Уменьшить', snap: 'Привязка к сетке',
    },
    status: { cursor: 'Курсор', sel: 'Выделено', layers: 'Слоёв', party: 'Группа' },
    h: {
      add: 'Добавлено', move: 'Перемещение', del: 'Удаление', recolor: 'Цвет', props: 'Свойства', loc: 'Локация',
      mark: 'Метка', auto: 'Автоподбор', clear: 'Очистка', fresh: 'Новая сцена', order: 'Порядок слоёв', dup: 'Дублирование', vis: 'Видимость',
      lock: 'Блокировка', open: 'Открытие сцены',
    },
    game: { save: 'Сохранить всю игру в файл…', open: 'Открыть игру из файла…', ask: 'Открыть игру из файла? Текущая игра в этом браузере сменится на неё. Если она ещё нужна, сначала сохрани её в файл.', saved: 'Игра сохранена в файл', bad: 'Это не файл игры', big: 'Игра слишком большая для браузера. Открой её в программе «Мастер игры».', file: 'Моя игра' },
    toast: { saved: 'Сцена сохранена в файл', badFile: 'Не удалось открыть файл сцены', nothing: 'Нечего выделять', cleared: 'Карта очищена' },
    confirm: { clear: 'Убрать все токены и метки с карты?', fresh: 'Начать новую сцену? Текущую можно вернуть в «Истории».' },
    keys: [
      ['V', 'Перемещение'], ['H', 'Рука (или держи Пробел)'], ['Z', 'Масштаб'], ['M', 'Метка'], ['B', 'Карандаш'], ['U', 'Линейка'], ['E', 'Ластик'],
      ['Ctrl+Z / Ctrl+Shift+Z', 'Отменить / повторить'], ['Del', 'Удалить выделенное'], ['Ctrl+J', 'Дублировать'],
      ['Ctrl+0 / Ctrl+1', 'Вместить / 100%'], ['Ctrl + / −', 'Увеличить / уменьшить'], ['G', 'Сетка'], ['Esc', 'Снять выделение, закрыть окно'],
    ],
    aboutText: 'Мастер игры — рабочий стол ведущего: две арены (карта Солнца и карта Великого сплетения сфер), бестиарий D&D, метки локаций и автоподбор монстров.',
    help: 'Справка',
    ok: 'Хорошо',
    sunDesc: 'Мир Солнца',
    sphereDesc: 'Мир сплетения',
  },
}

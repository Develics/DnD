// Правила аукціону: які речі й з якими шансами виходять на торги.
// ШАНСИ ПРИХОВАНІ: у вікні аукціону вони ніде не показуються. Міняти їх можна тут, сума в рядку має бути 100.
import { artifacts } from './artifactsData'
import { weapons } from './weaponsData'
import { armor } from './armorData'

export const LOTS = 10 // скільки лотів, після останнього аукціон закривається

// Лоти 1–9, у відсотках
const USUAL = { common: 26, uncommon: 27, rare: 24, epic: 13, legendary: 7.5, mythic: 2.5 }
// Останній лот — головний: дрібниць у ньому не буває
const FINAL = { common: 0, uncommon: 0, rare: 32, epic: 38, legendary: 22, mythic: 8 }
// Кожен аукціон поспіль без міфіка додає стільки відсотків до шансу міфіка в наступному головному лоті
const LUCK = 6
// Більше одного міфіка за один аукціон не буває: інакше він перестане бути подією
const MAX_MYTHIC = 1
// Як часто трапляється кожен вид речей
const KINDS = { artifacts: 36, weapons: 36, armor: 28 }

const POOL = { artifacts, weapons, armor }
const PRICE = { common: [20, 80, 5], uncommon: [120, 450, 10], rare: [700, 3200, 50], epic: [5000, 16000, 250], legendary: [25000, 70000, 1000], mythic: [150000, 400000, 5000] }
const KEY = 'dnd-auction'

const memory = () => {
  try {
    const m = JSON.parse(localStorage.getItem(KEY))
    return { dry: Math.max(0, Math.min(15, m?.dry | 0)), seen: Array.isArray(m?.seen) ? m.seen : [] }
  } catch {
    return { dry: 0, seen: [] }
  }
}
const pickBy = (w, rand) => {
  const e = Object.entries(w).filter(([, v]) => v > 0)
  let r = rand() * e.reduce((a, [, v]) => a + v, 0)
  for (const [k, v] of e) if ((r -= v) < 0) return k
  return e[e.length - 1][0]
}

export function makeAuction(rand = Math.random) {
  const m = memory()
  const used = new Set()
  const old = new Set(m.seen) // речі з двох минулих аукціонів не повторюємо, поки є інші
  const lots = []
  let mythic = 0
  for (let i = 0; i < LOTS; i++) {
    const w = { ...(i === LOTS - 1 ? FINAL : USUAL) }
    if (i === LOTS - 1) w.mythic += m.dry * LUCK
    if (mythic >= MAX_MYTHIC) {
      w.legendary += w.mythic
      w.mythic = 0
    }
    const rarity = pickBy(w, rand)
    const by = Object.fromEntries(Object.entries(POOL).map(([k, a]) => [k, a.filter((it) => it.rarity === rarity && !used.has(it.id))]))
    const kind = pickBy(Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, by[k].length ? v : 0])), rand)
    const fresh = by[kind].filter((it) => !old.has(it.id))
    const from = fresh.length ? fresh : by[kind]
    const item = from[Math.floor(rand() * from.length)]
    used.add(item.id)
    if (rarity === 'mythic') mythic++
    const [a, b, step] = PRICE[rarity]
    lots.push({ kind, item, rarity, price: Math.round((a + (b - a) * rand() ** 1.4) / step) * step })
  }
  try {
    localStorage.setItem(KEY, JSON.stringify({ dry: mythic ? 0 : m.dry + 1, seen: [...lots.map((x) => x.item.id), ...m.seen].slice(0, LOTS * 2) }))
  } catch {
    // без пам’яті теж працює
  }
  return lots
}

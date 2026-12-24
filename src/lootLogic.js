// Скриня випадкової здобичі: що в ній лежить і як часто воно випадає.
// ODDS і SHARE — це ваги, а не відсотки: більше число — частіше випадає. У вікні вони ніде не показуються.
import { artifacts } from './artifactsData'
import { weapons } from './weaponsData'
import { armor } from './armorData'
import { COINS, potions, trinkets, valuables } from './lootData'

export const LADDER = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic']
const ODDS = { common: 34, uncommon: 28, rare: 20, epic: 11, legendary: 5.5, mythic: 1.5 }
// Скільки кожного виду речей трапляється в «Будь-що»
const SHARE = { artifacts: 22, weapons: 22, armor: 14, shield: 5, ring: 8, potions: 15, pockets: 5, hoard: 5 }
// За скільки річ візьме торговець: від, до, крок
const PRICE = { common: [10, 60, 5], uncommon: [80, 350, 10], rare: [500, 2400, 50], epic: [4000, 12000, 250], legendary: [20000, 60000, 1000], mythic: [120000, 400000, 5000] }
const SIPS = { common: [10, 40, 5], uncommon: [50, 180, 10], rare: [250, 900, 50], epic: [1200, 4000, 100], legendary: [6000, 18000, 500], mythic: [30000, 80000, 1000] }

// k — розділ, з якого річ; g — категорія скрині
const from = (k, list, g = () => k) => list.map((it) => ({ key: `${k}:${it.id}`, k, g: g(it), it, rarity: it.rarity || 'common' }))
const ALL = [
  ...from('artifacts', artifacts),
  ...from('weapons', weapons),
  ...from('armor', armor, (it) => (it.kind === 'shield' || it.kind === 'ring' ? it.kind : 'armor')),
  ...from('potions', potions),
  ...from('pockets', trinkets),
  ...from('hoard', valuables),
]
const BY = new Map(ALL.map((e) => [e.key, e]))
export const entry = (k, id) => BY.get(`${k}:${id}`)

// Категорії зліва й дрібніші всередині них
const tag = (t) => (it) => (it.tags || []).includes(t)
const gun = (it) => tag('firearm')(it) || it.id === 'silent-pistol'
const kind = (k) => (it) => it.kind === k
export const CATS = [
  { id: 'any' },
  { id: 'artifacts', subs: { divine: (it) => !!it.god } },
  { id: 'weapons', subs: { melee: (it) => !!it.grip && !tag('ammo')(it), ranged: (it) => tag('ammo')(it) && !gun(it), guns: gun, unique: (it) => !!it.unique, grondar: (it) => it.series === 'grondar', tang: (it) => it.series === 'tang' } },
  { id: 'armor', subs: { robe: kind('robe'), light: kind('light'), medium: kind('medium'), heavy: kind('heavy') } },
  { id: 'shield' },
  { id: 'ring' },
  { id: 'potions' },
  { id: 'pockets' },
  { id: 'hoard' },
]
const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]))

// Усе, що може випасти: категорія, підкатегорія ('' — уся) і вибрані рідкості ([] — будь-які)
export const poolOf = (cat, sub = '', rar = []) => ALL.filter((e) => (cat === 'any' || e.g === cat) && (!sub || CAT[cat].subs[sub](e.it)) && (!rar.length || rar.includes(e.rarity)))

const weigh = (w, rand) => {
  const list = Object.entries(w)
  let r = rand() * list.reduce((a, [, v]) => a + v, 0)
  for (const [k, v] of list) if ((r -= v) < 0) return k
  return list[list.length - 1][0]
}
const between = ([a, b, step], rand, bend = 1) => Math.round((a + (b - a) * rand() ** bend) / step) * step

// Недавнє не повторюється, поки є щось інше
let recent = []
const take = (list, rand) => {
  const fresh = list.filter((e) => !recent.includes(e.key))
  const some = fresh.length ? fresh : list
  const e = some[Math.floor(rand() * some.length)]
  recent = [e.key, ...recent].slice(0, 60)
  return e
}

// Одна знахідка. Повертає простий запис, який можна зберегти: { k, id, rarity, price } або вміст кишень чи скарбу
export function draw(cat, sub = '', rar = [], rand = Math.random) {
  const pool = poolOf(cat, sub, rar)
  if (!pool.length) return null
  const all = pool.length > 1 ? pool.filter((e) => e.key !== recent[0]) : pool // двічі поспіль те саме не випадає
  const rarity = weigh(Object.fromEntries(LADDER.filter((r) => all.some((e) => e.rarity === r)).map((r) => [r, ODDS[r]])), rand)
  let some = all.filter((e) => e.rarity === rarity)
  if (cat === 'any') {
    const g = weigh(Object.fromEntries([...new Set(some.map((e) => e.g))].map((k) => [k, SHARE[k]])), rand)
    some = some.filter((e) => e.g === g)
  }
  const e = take(some, rand)
  if (e.k === 'pockets') {
    const list = [e.it.id]
    while (list.length < 3) list.push(take(ALL.filter((x) => x.k === 'pockets' && !list.includes(x.it.id)), rand).it.id)
    return { k: 'pockets', rarity, list, coins: [between([1, 14, 1], rand), between([0, 6, 1], rand, 1.6), rand() < 0.25 ? 1 : 0] }
  }
  if (e.k === 'hoard') {
    const less = valuables.filter((v) => v.id !== e.it.id && LADDER.indexOf(v.rarity) <= LADDER.indexOf(rarity)).sort(() => rand() - 0.5)
    return { k: 'hoard', rarity, list: [e.it.id, ...less.slice(0, 1 + Math.floor(rand() * 2)).map((v) => v.id)], coins: COINS[rarity].map((c) => between(c, rand)) }
  }
  const price = between((e.k === 'potions' ? SIPS : PRICE)[rarity], rand, 1.4)
  return { k: e.k, id: e.it.id, rarity, price }
}

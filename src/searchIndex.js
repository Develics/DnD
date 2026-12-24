// Покажчик для пошуку по сайту: боги, артефакти, зброя, броня, питомці, світи, міста, жителі, герої, класи, раси,
// їхні вміння, школи й духи. Вантажиться лише тоді, коли пошук відкривають уперше.
import { gods, newGods } from './godsData'
import { perks } from './perks'
import { artifacts } from './artifactsData'
import { weapons } from './weaponsData'
import { armor, arui } from './armorData'
import { MARKS, PETS } from './petsData'
import { potions } from './lootData'
import { LT } from './lootText'
import { worlds } from './worldsData'
import { CITIES } from './worldCities'
import { characters } from './nineSunsData'
import { CLASSES, RACES } from './classRegistry'
import { cityBust, cityImg, cityView } from './cityImgs'
import { imageMap } from './assetMap'

const norm = (s) => s.toLowerCase().replace(/[\s_]+/g, ' ').trim()
const glob = (files) => imageMap(files, norm)
const IMG = {
  gods: glob(import.meta.glob('./assets/gods/*', { eager: true, query: '?url', import: 'default' })),
  artifacts: glob(import.meta.glob('./assets/artifacts/*', { eager: true, query: '?url', import: 'default' })),
  weapons: glob(import.meta.glob('./assets/weapons/*', { eager: true, query: '?url', import: 'default' })),
  armor: glob(import.meta.glob('./assets/armor/*', { eager: true, query: '?url', import: 'default' })),
  pets: glob(import.meta.glob('./assets/pets/*', { eager: true, query: '?url', import: 'default' })),
  loot: glob(import.meta.glob('./assets/loot/*', { eager: true, query: '?url', import: 'default' })),
  worlds: glob(import.meta.glob('./assets/worlds/*', { eager: true, query: '?url', import: 'default' })),
  chars: glob(import.meta.glob('./assets/characters/*', { eager: true, query: '?url', import: 'default' })),
  cls: glob(import.meta.glob(['./assets/classes/*', './assets/races/*'], { eager: true, query: '?url', import: 'default' })),
}
const pic = (set, name) => (name ? IMG[set][norm(name)] : undefined)

// Українську й російську зводимо до спільного вигляду: «меч ґрондара», «Грондар» і «грондаръ» збігаються
export const fold = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'ʼ`ъь*]/g, '')
    .replace(/ґ/g, 'г')
    .replace(/[іы]/g, 'и')
    .replace(/[єэ]/g, 'е')
const wordsOf = (s) => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean)

// Групи: підпис, колір і порядок у списку
export const GROUPS = {
  tool: { uk: 'Розваги й інструменти', ru: 'Развлечения и инструменты', c: '#ffd879' },
  gods: { uk: 'Боги', ru: 'Боги', c: '#ffd879' },
  artifacts: { uk: 'Артефакти', ru: 'Артефакты', c: '#d99bff' },
  weapons: { uk: 'Зброя', ru: 'Оружие', c: '#ff8f7a' },
  armor: { uk: 'Броня', ru: 'Броня', c: '#8fc4e8' },
  potions: { uk: 'Зілля', ru: 'Зелья', c: '#7be0c0' },
  pets: { uk: 'Питомці', ru: 'Питомцы', c: '#8fdc9c' },
  worlds: { uk: 'Світи й герої', ru: 'Миры и герои', c: '#7ad0ff' },
  places: { uk: 'Міста й села', ru: 'Города и сёла', c: '#e8b86a' },
  people: { uk: 'Жителі', ru: 'Жители', c: '#f0b8a0' },
  classes: { uk: 'Класи й раси', ru: 'Классы и расы', c: '#c9a8ff' },
  skills: { uk: 'Уміння, школи, духи', ru: 'Умения, школы, духи', c: '#b9c4d6' },
}
const RAR = {
  uk: { common: 'звичайний', uncommon: 'незвичайний', rare: 'рідкісний', epic: 'епічний', legendary: 'легендарний', mythic: 'міфічний' },
  ru: { common: 'обычный', uncommon: 'необычный', rare: 'редкий', epic: 'эпический', legendary: 'легендарный', mythic: 'мифический' },
}

// Імена богів у даних латиницею — додаємо кирилицю, щоб їх знаходили за «Ґрондар» чи «Веспера»
const UK_GODS = {
  chronaar: 'Хронаар', veleziva: 'Велезіва', logrian: 'Логріан', liorella: 'Ліорелла', krovar: 'Кровар', jarrok: 'Джаррок', grondar: 'Ґрондар', elisara: 'Елісара', demonic: 'Демонік', asterod: 'Астерод',
  ogreh: 'Огрех', grikk: 'Ґрікк', velma: 'Вельма', vehta: 'Вехта', tarven: 'Тарвен', azhepshnik: 'Ажепшник', vesperea: 'Весперея',
}
const RU_GODS = {
  chronaar: 'Хронаар', veleziva: 'Велезива', logrian: 'Логриан', liorella: 'Лиорелла', krovar: 'Кровар', jarrok: 'Джаррок', grondar: 'Грондар', elisara: 'Элисара', demonic: 'Демоник', asterod: 'Астерод',
  ogreh: 'Огрех', grikk: 'Грикк', velma: 'Вельма', vehta: 'Вехта', tarven: 'Тарвен', azhepshnik: 'Ажепшник', vesperea: 'Весперея',
}

const list = []
// t: назва, s: підпис (uk/ru), x: увесь інший текст, за яким теж можна знайти
const put = (g, go, t, s, x, extra = {}) => list.push({ g, go, t, s, x, ...extra })
const both = (f) => ({ uk: f('uk'), ru: f('ru') })
const text = (o) => [o.flavor, o.desc, o.type, ...(o.props || []).flat(), o.story].filter(Boolean).join(' ')

const itemSub = (it, l) => [it[l].type || RAR[l][it.rarity], it.kind && arui[l].kinds[it.kind].split(':')[0].toLowerCase()].filter(Boolean).join(' · ')
const item = (g) => (it) =>
  put(g, { sec: g, at: g, id: it.id }, both((l) => it[l].name), both((l) => itemSub(it, l)), both((l) => `${text(it[l])} ${RAR[l][it.rarity] || ''} ${it.god || ''}`), {
    img: pic(g, it.image),
    sym: it.symbol,
    rar: it.rarity,
  })

for (const [arr, at] of [[gods, 'gods'], [newGods, 'new-gods']])
  for (const g of arr)
    put('gods', { sec: at, at, id: g.id }, both((l) => (l === 'ru' ? RU_GODS[g.id] : UK_GODS[g.id]) || g.name), both((l) => `${g.name} · ${g[l].role}`), both((l) => `${g.name} ${(perks[g.id] ? [...perks[g.id].buff, ...perks[g.id].debuff] : []).map((p) => (l === 'ru' ? `${p[2]} ${p[3]}` : `${p[0]} ${p[1]}`)).join(' ')}`), { img: pic('gods', g.image), sym: g.symbol })

artifacts.forEach(item('artifacts'))
weapons.forEach(item('weapons'))
armor.forEach(item('armor'))
potions.forEach((p) =>
  put('potions', { sec: 'loot', at: 'loot', cat: 'potions', list: true, pick: { k: 'potions', id: p.id, rarity: p.rarity } }, both((l) => p[l].name), both((l) => `${LT[l].kind.potions} · ${LT[l].is[p.rarity]}`), both((l) => p[l].desc), { img: pic('loot', p.image), sym: p.symbol, rar: p.rarity })
)

PETS.filter((p) => pic('pets', p.id)).forEach((p) =>
  put('pets', { sec: 'pets', at: 'pets', id: p.id }, both((l) => p[l].name), both((l) => p[l].tag), both((l) => [MARKS[p.mark][l === 'ru' ? 1 : 0], p[l].start, p[l].desc, ...p[l].base.flatMap(([, n, t]) => [n, t]), p[l].story, p[l].evo].filter(Boolean).join(' ')), {
    img: pic('pets', p.id),
    sym: p.sym,
    pos: p.pos,
  })
)

const SUN = { sec: 'worlds', at: 'worlds', id: 'nine-suns' }
worlds.forEach((w) => put('worlds', { sec: 'worlds', at: 'worlds', id: w.id }, both((l) => w[l].name), both((l) => (l === 'ru' ? 'Мир' : 'Світ')), both((l) => w[l].tag || ''), { img: pic('worlds', w.image), sym: w.symbol }))
characters.forEach((c) => put('worlds', { ...SUN, char: c.id }, both((l) => c[l].name), both((l) => c[l].kind), both((l) => [c[l].role, ...c[l].bio, c[l].gods].join(' ')), { img: pic('chars', c.image), sym: c.symbol }))
CITIES.filter((c) => c.world === 'sun').forEach((c) => {
  put('places', { ...SUN, city: c.id }, both((l) => c[l].name), both((l) => `${c[l].kind} · ${c[l].land}`), both((l) => [c[l].tag, ...c[l].intro, ...(c[l].rumors || [])].join(' ')), { img: cityView(c.id), sym: c.type === 'city' ? '🏰' : '🏘️' })
  c.people.forEach((p) =>
    put('people', { ...SUN, city: c.id, who: p.id }, both((l) => p[l].name), both((l) => `${p[l].role} · ${c[l].name}`), both((l) => [p.race?.[l], ...p[l].bio, p[l].help].filter(Boolean).join(' ')), { img: cityImg(c.id, p.id, 't'), bust: cityBust(c.id, p.id), sym: '👤' })
  )
})

const plain = (s) => s.replace(/\*\*/g, '')
for (const [arr, sec, kind] of [[CLASSES, 'classes', { uk: 'Клас', ru: 'Класс' }], [RACES, 'races', { uk: 'Раса', ru: 'Раса' }]])
  for (const c of arr) {
    const at = { sec, at: sec, id: c.meta.id }
    const img = pic('cls', c.meta.image)
    const sym = c.meta.symbol
    const from = (tag) => both((l) => `${tag[l]} · ${c.meta[l].name}`)
    put('classes', at, both((l) => c.meta[l].name), both((l) => `${kind[l]} · ${c.meta[l].sub}`), both((l) => c.intro[l].join(' ')), { img, sym })
    c.features.forEach((f, i) => put('skills', { ...at, tab: 'features', mark: i }, both((l) => f[l][0]), both((l) => `${c.meta[l].name} · ${l === 'ru' ? 'уровень' : 'рівень'} ${f.lv}`), both((l) => plain(f[l][1])), { img, sym }))
    c.paths?.forEach((p) => put('skills', { ...at, tab: 'paths', pick: p.id }, both((l) => p[l].name), from({ uk: 'Підклас', ru: 'Подкласс' }), both((l) => `${p[l].tag} ${p[l].intro} ${p[l].feats.map((f) => `${f[1]} ${plain(f[2])}`).join(' ')}`), { img, sym: p.symbol }))
    c.spirits?.forEach((p) => put('skills', { ...at, tab: 'spirits', pick: p.id }, both((l) => p[l].name), from({ uk: 'Дух', ru: 'Дух' }), both((l) => `${p[l].tag} ${p[l].intro} ${p.stages.map((s) => `${s[l].name} ${s[l].feats.map((f) => f[1]).join(' ')}`).join(' ')}`), { img, sym: p.symbol }))
  }

const tools = [
  ['gm', '✦', ['Майстер гри', 'Мастер игры'], ['Арена, монстри, карти, музика, кімната для гравців', 'Арена, монстры, карты, музыка, комната для игроков'], 'бестиарий бій гравці музика плейлист ініціатива карта'],
  ['loot', '🧰', ['Випадкова здобич', 'Случайная добыча'], ['Скриня: артефакт, зброя, броня, зілля, кишені, скарб', 'Сундук: артефакт, оружие, броня, зелье, карманы, клад'], 'скриня сундук лут рандом випадковий предмет случайный предмет зілля зелье скарб клад нагорода награда аукціон аукцион'],
  ['wheel', '🎡', ['Колесо Фортуни', 'Колесо Фортуны'], ['Казино', 'Казино'], 'казино ставка золото'],
  ['hilo', '🃏', ['Вище чи нижче', 'Выше или ниже'], ['Казино · карти', 'Казино · карты'], 'казино карти ставка золото'],
  ['blackjack', '🂡', ['Блекджек', 'Блэкджек'], ['Казино · карти', 'Казино · карты'], 'казино очко 21 ставка золото'],
  ['roulette', '⚫', ['Рулетка', 'Рулетка'], ['Казино · чорне, червоне, зеро', 'Казино · чёрное, красное, зеро'], 'казино шарик кулька ставка золото красное'],
  ['dungeon', '🎲', ['Спуск у підземелля', 'Спуск в подземелье'], ['Казино · кубики D&D', 'Казино · кубики D&D'], 'казино кубик кості d20 ставка золото'],
]
for (const [id, sym, t, s, x] of tools)
  put('tool', id === 'gm' ? { sec: 'gm', at: 'worlds' } : id === 'loot' ? { sec: 'loot', at: 'loot' } : { sec: 'casino', at: 'casino', id }, { uk: t[0], ru: t[1] }, { uk: s[0], ru: s[1] }, { uk: x, ru: x }, { sym })

list.forEach((e, i) => {
  e.i = i
  e.w = [...new Set([...wordsOf(e.t.uk), ...wordsOf(e.t.ru)])]
  e.sw = [...new Set([...wordsOf(e.s.uk), ...wordsOf(e.s.ru)])]
  e.xs = ` ${fold(`${e.x.uk} ${e.x.ru}`).replace(/[^\p{L}\p{N}]+/gu, ' ')}`
  e.full = [fold(e.t.uk), fold(e.t.ru)]
})

// Відстань Дамерау — Левенштейна з межею: скільки одруків між словами
function typos(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let p2 = []
  let p1 = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let low = i
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + c)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1)
      cur.push(v)
      if (v < low) low = v
    }
    if (low > max) return max + 1
    p2 = p1
    p1 = cur
  }
  return p1[b.length]
}

const wordScore = (q, words, soft) => {
  let best = 0
  for (const w of words) {
    if (w === q) return 100
    if (w.startsWith(q)) best = Math.max(best, 84 - Math.min(20, w.length - q.length))
    else if (q.length > 2 && w.includes(q)) best = Math.max(best, 46)
    else if (soft && q.length > 3) {
      const max = q.length > 7 ? 2 : 1
      const d = Math.min(typos(q, w, max), w.length > q.length ? typos(q, w.slice(0, q.length), max) : 99)
      if (d <= max) best = Math.max(best, 44 - d * 8)
    }
  }
  return best
}

function run(q, soft) {
  const tokens = wordsOf(q)
  if (!tokens.length) return []
  const whole = tokens.join(' ')
  const out = []
  for (const e of list) {
    let sum = 0
    for (const tk of tokens) {
      const s = Math.max(wordScore(tk, e.w, soft), wordScore(tk, e.sw, soft) * 0.45, tk.length > 2 && e.xs.includes(` ${tk}`) ? 14 : 0)
      if (!s) {
        sum = 0
        break
      }
      sum += s
    }
    if (!sum) continue
    if (e.full.some((f) => f === whole)) sum += 160
    else if (e.full.some((f) => f.startsWith(whole))) sum += 40
    if (e.g === 'skills') sum -= 6
    out.push([sum / tokens.length, e])
  }
  return out.sort((a, b) => b[0] - a[0] || a[1].i - b[1].i)
}

// Забули перемкнути розкладку: «vtx» → «меч»
const LAT = "qwertyuiop[]asdfghjkl;'zxcvbnm,."
const CYR = { uk: 'йцукенгшщзхїфівапролджєячсмитьбю', ru: 'йцукенгшщзхъфывапролджэячсмитьбю' }
const flip = (q, l) => [...q.toLowerCase()].map((c) => (LAT.includes(c) ? CYR[l][LAT.indexOf(c)] : c)).join('')

export function search(q) {
  let r = run(q, false)
  if (r.length < 4) {
    const seen = new Set(r.map((x) => x[1].i))
    r = [...r, ...run(q, true).filter((x) => !seen.has(x[1].i))]
  }
  if (!r.length && /[a-z]/i.test(q)) r = run(flip(q, 'uk'), true)
  if (!r.length && /[a-z]/i.test(q)) r = run(flip(q, 'ru'), true)
  return r.map((x) => x[1])
}

// Кілька випадкових карток, поки нічого не введено
export function ideas(n = 6) {
  const pool = list.filter((e) => e.img && e.g !== 'skills')
  const out = []
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
  return out
}

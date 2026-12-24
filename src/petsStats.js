import { ARCH, ATK, EGGS, ELEM, FEATURES, SKILLS, UI } from './petsData'

const mod = (v) => Math.floor((v - 10) / 2)
const sg = (n) => (n < 0 ? `−${-n}` : `+${n}`)
const DIE = { S: 6, M: 8, L: 10 }
const STEP = [1, 1, 1, 0.5, 0.5, 0.35] // на скільки зростає кожна характеристика за стадію (до множника яйця)
const fill = (s, c) => s.replace(/\{(\w+)\}/g, (_, k) => c[k])
const EPS = 1e-9
// 1 хіт, 2 хіти, 5 хітів
const many = (n, [one, few, lot]) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : lot}`
const WORDS = {
  uk: { hits: ['хіт', 'хіти', 'хітів'], times: ['раз', 'рази', 'разів'] },
  ru: { hits: ['хит', 'хита', 'хитов'], times: ['раз', 'раза', 'раз'] },
}

// Рідкість яйця залежить від кількості стадій; порядок: звичайне, незвичайне, рідкісне, епічне, легендарне, міфічне (найвище)
export const tier = (n) => (n <= 3 ? 'common' : n === 4 ? 'uncommon' : n === 5 ? 'rare' : n <= 7 ? 'epic' : n <= 9 ? 'legendary' : 'mythic')

// На якій стадії відкривається особливість (t = частка шляху від 1-ї до останньої стадії)
export const unlockStage = (t, n) => 1 + Math.ceil(t * (n - 1) - EPS)

export function buildPet(pet, stage, l) {
  const i = l === 'ru' ? 1 : 0
  const T = UI[l]
  // тип тіла з відмінностями саме цієї істоти
  const base = ARCH[pet.a]
  const a = { ...base, ...pet.x, ab: base.ab.map((v, k) => Math.max(1, v + (pet.x.b?.[k] || 0))) }
  const egg = EGGS[pet.egg]
  const n = egg.n
  const g = stage - 1
  const p = g / (n - 1)

  const hd = a.hd + g * egg.hdStep
  const die = DIE[a.size]
  const ab = a.ab.map((v, k) => Math.min(egg.cap, v + Math.round(g * STEP[k] * egg.grow)))
  const m = ab.map(mod)
  const prof = Math.min(6, 2 + Math.floor((hd - 1) / 4))
  const feats = FEATURES.filter((f) => p >= f.t - EPS && (!f.el || egg.el))
  const has = (id) => feats.some((f) => f.id === id)
  const exp = p >= 0.7 - EPS

  const ac = a.ac + egg.ac + Math.floor(g * 0.4 + EPS) + (has('hide') ? 1 : 0)
  const hp = Math.max(1, Math.floor((hd * (die + 1)) / 2) + hd * m[2])
  const hdText = `${hd}к${die}${m[2] ? sg(m[2] * hd) : ''}`

  // швидкості
  const up = 5 * Math.floor(g / 3)
  const sw = egg.id === 'water' ? Math.max(a.sw, a.sp) + up : a.sw ? a.sw + up : 0
  const parts = [`${a.sp ? a.sp + up : 0} ${T.ft}`]
  if (a.fl) parts.push(`${T.fly} ${a.fl + up * 2} ${T.ft}`)
  if (sw) parts.push(`${T.swim} ${sw} ${T.ft}`)
  if (a.cl) parts.push(`${T.climb} ${a.cl + up} ${T.ft}`)
  if (a.bu) parts.push(`${T.dig} ${a.bu + up} ${T.ft}`)

  // навички (перша навичка стає експертною ближче до кінця шляху)
  const ids = [...new Set([...a.sk, ...(has('insight') ? ['insight'] : [])])]
  const skills = ids.map((id, k) => ({
    name: SKILLS[id][i],
    bonus: m[SKILLS[id][2]] + (exp && k === 0 ? 2 * prof : prof),
    id,
  }))
  const per = skills.find((s) => s.id === 'perception')
  const pp = 10 + (per ? per.bonus : m[4])

  const ctx = {
    dc: 8 + prof + m[2],
    dc2: 8 + prof + m[0],
    d: `${1 + Math.floor(p * 2 + EPS)}к6`,
    big: `${Math.max(2, Math.round(hd / 2))}к6`,
    el: egg.el ? ELEM[egg.el][i] : '',
    pb: prof,
    r: 10 + 5 * Math.floor(p * 4 + EPS),
    th: 2 * prof + 1,
    st: 1 + Math.floor(p * 2 + EPS),
    hits: many(prof, WORDS[l === 'ru' ? 'ru' : 'uk'].hits),
    times: many(prof, WORDS[l === 'ru' ? 'ru' : 'uk'].times),
  }
  const gift = { name: pet.gift[l], text: fill(pet.does[l], ctx) }
  const traits = []
  feats.forEach((f) =>
    traits.push({ name: f.n[i], text: fill(f.x[i], ctx), fresh: stage > 1 && unlockStage(f.t, n) === stage })
  )

  // атака: кількість кубиків шкоди зростає зі стадіями (1 → 4)
  const dice = 1 + Math.floor(p * 3 + EPS)
  const [an, at] = ATK[a.an][i]
  const attack = `${an}. ${sg(prof + m[a.ak])} ${T.hit}, ${dice}к${a.ad}${m[a.ak] ? sg(m[a.ak]) : ''} ${T.dmg} (${at || ctx.el})`

  return {
    sub: `${egg[l === 'ru' ? 'ru' : 'uk'].type.replace(/^./, (c) => c.toUpperCase())} · ${T.size[a.size]} ${T.sizeWord}`,
    ac,
    hp,
    hd: hdText,
    speed: parts.join(', '),
    abil: ab.map((v, k) => ({ k, label: T.abil[k], score: v, mod: sg(m[k]) })),
    skills: skills.map((s) => `${s.name} ${sg(s.bonus)}`),
    senses: `${T.pp} ${pp}`,
    langs: has('apex') ? T.common : p >= 0.5 - EPS ? T.understands : '—',
    prof: sg(prof),
    attack,
    gift,
    traits,
    grown: p, // частка шляху до останньої стадії: 0…1
  }
}

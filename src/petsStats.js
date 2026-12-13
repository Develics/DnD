import { ARCH, ATK, EGGS, ELEM, FEATURES, SKILLS, TRAITS, UI } from './petsData'

const mod = (v) => Math.floor((v - 10) / 2)
const sg = (n) => (n < 0 ? `−${-n}` : `+${n}`)
const DIE = { S: 6, M: 8, L: 10 }
const STEP = [1, 1, 1, 0.5, 0.5, 0.35] // на скільки зростає кожна характеристика за стадію (до множника яйця)
const fill = (s, c) => s.replace(/\{(\w+)\}/g, (_, k) => c[k])
const EPS = 1e-9

// На якій стадії відкривається особливість (t = частка шляху від 1-ї до останньої стадії)
export const unlockStage = (t, n) => 1 + Math.ceil(t * (n - 1) - EPS)

export function buildPet(pet, stage, l) {
  const i = l === 'ru' ? 1 : 0
  const T = UI[l]
  const a = ARCH[pet.a]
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
  const parts = [`${a.sp + up} ${T.ft}`]
  if (a.fl) parts.push(`${T.fly} ${a.fl + up * 2} ${T.ft}`)
  if (sw) parts.push(`${T.swim} ${sw} ${T.ft}`)
  if (a.cl) parts.push(`${T.climb} ${a.cl + up} ${T.ft}`)

  // навички (перша навичка стає експертною ближче до кінця шляху)
  const ids = [...a.sk, ...(has('insight') ? ['insight'] : [])]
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
  }
  const tr = TRAITS[a.tr]
  const traits = [{ name: tr.n[i], text: fill(tr.x[i], ctx), fresh: false }]
  feats.forEach((f) =>
    traits.push({ name: f.n[i], text: fill(f.x[i], ctx), fresh: stage > 1 && unlockStage(f.t, n) === stage })
  )

  // атака: кількість кубиків шкоди зростає зі стадіями (1 → 4)
  const dice = 1 + Math.floor(p * 3 + EPS)
  const [an, at] = ATK[a.an][i]
  const attack = `${an}. ${sg(prof + m[a.ak])} ${T.hit}, ${dice}к${a.ad}${m[a.ak] ? sg(m[a.ak]) : ''} ${T.dmg} (${at})`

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
    traits,
  }
}

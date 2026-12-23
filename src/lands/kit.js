// Помічники для списків міст (north.js, west.js, east.js, south.js): щоб кожне місто займало кілька рядків.
// Раси. Посилання є лише там, де їх дав автор світу; решту можна дописати в поле url.
const R = (uk, ru, url) => ({ uk, ru, ...(url ? { url } : {}) })
export const RACES = {
  human: R('Людина', 'Человек'),
  elf: R('Ельф', 'Эльф', 'https://next.dnd.su/species/elf'),
  halfelf: R('Напівельф', 'Полуэльф'),
  seaelf: R('Морський ельф', 'Морской эльф'),
  shadowfey: R('Тіньова фея', 'Теневая фея', 'https://5e14.dnd.su/homebrew/race/442-shadow-fey/'),
  dwarf: R('Дворф', 'Дварф', 'https://next.dnd.su/species/wow/dwarf'),
  gnome: R('Гном', 'Гном'),
  halfling: R('Напіврослик', 'Полурослик'),
  goliath: R('Голіаф', 'Голиаф'),
  firbolg: R('Фірболг', 'Фирболг'),
  orc: R('Орк', 'Орк', 'https://next.dnd.su/species/orc'),
  halforc: R('Напіворк', 'Полуорк'),
  goblin: R('Гоблін', 'Гоблин'),
  hobgoblin: R('Гобгоблін', 'Хобгоблин'),
  kobold: R('Кобольд', 'Кобольд'),
  tiefling: R('Тифлінг', 'Тифлинг', 'https://next.dnd.su/species/tiefling'),
  aasimar: R('Аасімар', 'Аасимар'),
  dragonborn: R('Драконороджений', 'Драконорождённый'),
  tortle: R('Тортл', 'Тортл', 'https://5e14.dnd.su/multiverse/race/309-tortle/'),
  lizard: R('Ящеролюд', 'Ящеролюд'),
  snake: R('Юань-ті', 'Юань-ти'),
  frog: R('Буллівуг', 'Булливуг'),
  aarakocra: R('Ааракокра', 'Ааракокра', 'https://5e14.dnd.su/race/92-aarakocra/'),
  kenku: R('Кенку', 'Кенку'),
  hadozee: R('Хадозі', 'Хадози', 'https://5e14.dnd.su/multiverse/race/216-hadozee/'),
  kitsune: R('Кіцуне', 'Кицунэ', 'https://5e14.dnd.su/homebrew/race/538-kitsune/'),
  elkian: R('Елкіан', 'Элкиан', 'https://5e14.dnd.su/homebrew/race/405-elkian/'),
  tabaxi: R('Табаксі', 'Табакси'),
  leonin: R('Леонін', 'Леонин'),
  minotaur: R('Мінотавр', 'Минотавр'),
  centaur: R('Кентавр', 'Кентавр'),
  satyr: R('Сатир', 'Сатир'),
  hare: R('Гаренгон', 'Харенгон'),
  triton: R('Тритон', 'Тритон'),
  fire: R('Вогняний генасі', 'Огненный генаси'),
  water: R('Водяний генасі', 'Водный генаси'),
  air: R('Повітряний генасі', 'Воздушный генаси'),
  earth: R('Земляний генасі', 'Земляной генаси'),
  forged: R('Кований', 'Кованый'),
  changeling: R('Чейнджлінг', 'Чейнджлинг'),
  dhampir: R('Дампір', 'Дампир'),
}

const KIND = { cap: ['Столиця', 'Столица'], city: ['Місто', 'Город'], fort: ['Фортеця', 'Крепость'], port: ['Порт', 'Порт'], village: ['Село', 'Деревня'], camp: ['Стоянка', 'Стоянка'] }
const FACT = [['Править', 'Правит'], ['Живуть', 'Живут'], ['Славиться', 'Славится']]

// Житель: id, раса, [ім’я, хто це, репліка, історія, чим допоможе] українською і російською
export const P = (id, race, uk, ru) => {
  const t = ([name, role, quote, bio, help]) => ({ name, role, quote, bio: [bio], help })
  return { id, race: RACES[race], look: race, uk: t(uk), ru: t(ru) }
}
// Місто: id, вид, точка на карті, тексти [назва, підпис, опис, [править, живуть, славиться], [чутки]], жителі
export const C = (id, kind, x, y, uk, ru, people) => ({ id, kind, x, y, uk, ru, people })
export const land = (uk, ru, tone, list) =>
  list.map(({ id, kind, x, y, uk: a, ru: b, people }) => {
    const t = ([name, tag, intro, facts, rumors], i) => ({ name, tag, kind: KIND[kind][i], land: i ? ru : uk, intro: [intro], facts: facts.map((v, k) => [FACT[k][i], v]), rumors })
    return { id, world: 'sun', type: kind === 'village' || kind === 'camp' ? 'village' : 'city', cap: kind === 'cap', dot: true, tone, map: { x, y }, uk: t(a, 0), ru: t(b, 1), people }
  })

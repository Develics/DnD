// Щоб додати світ, скопіюй блок { ... }.
// image: ім’я файла з src/assets/worlds без розширення (регістр і розширення не важливі).

export const wui = {
  uk: { title: 'Світи', open: 'Карта та сюжет' },
  ru: { title: 'Миры', open: 'Карта и сюжет' },
}

export const worlds = [
  { id: 'nine-suns', symbol: '☀️', image: 'nine-suns', interactive: true,
    uk: { name: 'Дев’ять великих сонць' }, ru: { name: 'Девять великих солнц' } },
  { id: 'sphere-weave', symbol: '🌌', image: 'sphere-weave',
    uk: { name: 'Велике сплетіння сфер', tag: 'Dungeon' }, ru: { name: 'Великое сплетение сфер', tag: 'Dungeon' } },
]

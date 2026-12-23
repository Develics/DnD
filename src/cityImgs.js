// Картинки міст: src/assets/cities/<місто>/<житель>.* (портрет), <житель>-m.* (картка), <житель>-t.* (обличчя), _view.* (краєвид)
import { imageMap } from './assetMap'

const files = import.meta.glob('./assets/cities/*/*', { eager: true, query: '?url', import: 'default' })
const byCity = {}
for (const [path, url] of Object.entries(files)) {
  const city = path.split('/').at(-2).toLowerCase()
  ;(byCity[city] ||= {})[path] = url
}
const maps = Object.fromEntries(Object.entries(byCity).map(([c, f]) => [c, imageMap(f)]))

// size: '' — великий портрет, 'm' — картка, 't' — квадрат обличчя; якщо потрібного розміру немає, береться будь-який наявний
export const cityImg = (city, id, size = '') => {
  const m = maps[city] || {}
  return m[size ? `${id}-${size}` : id] || m[id] || m[`${id}-m`] || m[`${id}-t`] || null
}
// є лише великий портрет, без вирізаного обличчя: маленькі кружечки наближають його самі (клас bust)
export const cityBust = (city, id) => {
  const m = maps[city] || {}
  return !!m[id] && !m[`${id}-t`] && !m[`${id}-m`]
}
export const cityView = (city) => maps[city]?._view || null

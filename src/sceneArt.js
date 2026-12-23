// Об’ємні речі для вхідних сцен: ковадло, молот, щит, корона, монети й частини маріонетки (один атлас assets/fx/scene-art.webp).
import url from './assets/fx/scene-art.webp?url'

// назва: [x, y, ширина, висота, шарнір x, шарнір y, пікселів на одиницю]
const BOX = {
  anvil: [0, 0, 547, 443, 346.5, 12.4, 210],
  crown: [551, 0, 463, 316, 229.7, 171.4, 230],
  shield: [0, 447, 234, 285, 116.8, 140.6, 150],
  head: [238, 447, 154, 272, 77.4, 256.8, 130],
  body: [396, 447, 151, 216, 75.4, 7.2, 130],
  fore: [551, 447, 49, 198, 24.7, 13, 130],
  shin: [604, 447, 48, 171, 24.1, 14.3, 130],
  leg: [656, 447, 56, 170, 27.9, 20.2, 130],
  arm: [716, 447, 46, 166, 22.8, 17.6, 130],
  hammer: [0, 736, 478, 163, 447, 78.6, 200],
  cross: [482, 736, 325, 92, 162.5, 30.6, 130],
  coin: [811, 736, 85, 85, 42.7, 42.7, 84],
  fake: [900, 736, 85, 85, 42.2, 42.7, 84],
}
let img = null
let ok = false
// завантажує атлас заздалегідь (до першого відкриття бога чи класу)
export function ready() {
  if (!img && typeof Image !== 'undefined') {
    img = new Image()
    img.decoding = 'async'
    img.src = url
  }
  return img ? img.decode().then(() => (ok = true), () => {}) : Promise.resolve()
}
export const has = () => ok

// Малює річ так, що її шарнір стоїть у (x, y): size — скільки пікселів екрана в одиниці моделі, rot — поворот, sx — стиск по ширині
export function put(ctx, name, x, y, size, rot = 0, sx = 1) {
  const [bx, by, w, h, px, py, u] = BOX[name]
  const k = size / u
  ctx.save()
  ctx.translate(x, y)
  if (rot) ctx.rotate(rot)
  ctx.scale(k * sx, k)
  ctx.drawImage(img, bx, by, w, h, -px, -py, w, h)
  ctx.restore()
}

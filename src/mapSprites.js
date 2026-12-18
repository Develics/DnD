// Автоматично: положення спрайтів (кораблі s1–s6, змій h/a/t) на карті 2752×1536.
import spr_s1 from './assets/map/spr-s1.webp'
import spr_s2 from './assets/map/spr-s2.webp'
import spr_s3 from './assets/map/spr-s3.webp'
import spr_s4 from './assets/map/spr-s4.webp'
import spr_s5 from './assets/map/spr-s5.webp'
import spr_s6 from './assets/map/spr-s6.webp'
import spr_h from './assets/map/spr-h.webp'
import spr_a from './assets/map/spr-a.webp'
import spr_t from './assets/map/spr-t.webp'

export const MAP_W = 2752
export const MAP_H = 1536
export const SPRITES = {
  s1: { src: spr_s1, x: 248, y: 518, w: 86, h: 74 },
  s2: { src: spr_s2, x: 1335, y: 752, w: 90, h: 89 },
  s3: { src: spr_s3, x: 399, y: 926, w: 89, h: 91 },
  s4: { src: spr_s4, x: 1466, y: 1276, w: 134, h: 126 },
  s5: { src: spr_s5, x: 970, y: 1322, w: 121, h: 102 },
  s6: { src: spr_s6, x: 2607, y: 647, w: 81, h: 85 },
  h: { src: spr_h, x: 1630, y: 1006, w: 170, h: 170 },
  a: { src: spr_a, x: 1817, y: 1020, w: 197, h: 139 },
  t: { src: spr_t, x: 2080, y: 972, w: 78, h: 118 },
}

// Малюнки питомців: картинка в картці й маленькі портрети у списку. Усе нерухоме: малюємо один раз, коли щось змінилось.
// Цей файл із малюнками завантажується лише тоді, коли відкривають яйце (див. Pets.jsx).
import { useEffect, useRef } from 'react'
import { clamp, lerp } from './fxKit'
import { makePen, mix } from './anime/pen'
import { MOOD, paintStage } from './anime/stage'
import './petAnime.css'

const T0 = 1.1 // мить, у якій «застигли» всі істоти
const files = import.meta.glob('./anime/eggs/*.js')
// малюнки істот одного яйця: { phoenix: {…}, … }. Готові картинки (pic) довантажуємо тут-таки
export const loadArt = async (egg) => {
  const art = (await files[`./anime/eggs/${egg}.js`]()).default
  await Promise.all(Object.values(art).map(async (a) => {
    if (!a.pic || a.img) return
    const im = new Image()
    im.src = a.pic
    await im.decode().then(() => (a.img = im), () => {})
  }))
  return art
}

/* ---------- місцина яйця: малюється один раз під розмір екрана, пам’ятаємо дві останні ---------- */
let stages = []
function stageFor(egg) {
  const [w, h] = [window.innerWidth, window.innerHeight]
  const s = Math.min(1, 1360 / Math.max(w, h))
  const [W, H] = [Math.round(w * s), Math.round(h * s)]
  let hit = stages.find((x) => x.egg === egg && x.W === W && x.H === H)
  if (!hit) {
    hit = { egg, W, H, ...paintStage(egg, W, H) }
    stages = [hit, ...stages].slice(0, 2)
  }
  return hit
}

/* ---------- картинка в картці ---------- */
// grown 0…1 — скільки шляху пройдено: від цього розмір істоти й сяйво навколо неї
export function PetStage({ art, egg, grown, title }) {
  const canvas = useRef(null)
  useEffect(() => {
    const cv = canvas.current
    const el = cv.parentElement
    const paint = () => {
      const W = el.clientWidth
      const H = el.clientHeight
      if (!W || !H) return
      const q = Math.min(2, window.devicePixelRatio || 1)
      cv.width = Math.round(W * q)
      cv.height = Math.round(H * q)
      const ctx = cv.getContext('2d')
      ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0)
      const k = makePen(ctx)
      const mood = MOOD[egg]
      const c = art.rim || mood.c
      const stage = stageFor(egg)
      const s = ((H * 0.98) / 1000) * lerp(0.74, 1, grown)
      const foot = H * 0.91
      const cx = W * 0.5
      // місцина: накриває картку, земля лягає під ноги
      const z = Math.max(W / stage.W, H / stage.H) * 1.03
      const y0 = clamp(foot - (stage.H > stage.W ? 0.68 : 0.88) * stage.H * z, H - stage.H * z, 0)
      const layer = (img, zoom) => {
        const w = stage.W * z * (1 + 2 * stage.margin) * zoom
        const h = stage.H * z * (1 + 2 * stage.margin) * zoom
        ctx.drawImage(img, cx - w / 2, y0 + (stage.H * z) / 2 - h / 2, w, h)
      }
      layer(stage.far, 1)
      layer(stage.mid, 1.01)
      ctx.save()
      ctx.translate(cx, foot)
      ctx.scale(s, s)
      ctx.translate(0, -400)
      // сяйво дорослої істоти, на останній стадії ще й промені
      if (grown > 0.45) k.glow(0, -20, 620, c, 0.34 * ((grown - 0.45) / 0.55) * mood.glory)
      if (grown > 0.97) {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.translate(0, -20)
        ctx.fillStyle = k.rad(0, 0, 900, k.alpha(c, 0.4 * mood.glory), k.alpha(c, 0.12 * mood.glory), k.alpha(c, 0))
        ctx.beginPath()
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + 0.13
          ctx.moveTo(0, 0)
          ctx.lineTo(Math.cos(a - 0.11) * 900, Math.sin(a - 0.11) * 900)
          ctx.lineTo(Math.cos(a + 0.11) * 900, Math.sin(a + 0.11) * 900)
        }
        ctx.fill()
        ctx.restore()
      }
      // тінь
      ctx.save()
      ctx.globalAlpha = 0.32
      ctx.fillStyle = mood.d
      ctx.beginPath()
      ctx.ellipse(0, 405, 350, 36, 0, 0, 7)
      ctx.fill()
      ctx.restore()
      Object.assign(k, { t: T0, g: clamp(grown * 1.15), rim: art.rim ?? null })
      const size = art.z || 1
      k.G(0, 400, 0, () => art.draw(k), size, size, art.x || 0)
      ctx.restore()
      layer(stage.front, 1.04)
    }
    const ro = new ResizeObserver(paint) // спрацьовує й одразу після під’єднання
    ro.observe(el)
    return () => ro.disconnect()
  }, [art, egg, grown])

  return (
    <div className="pa-stage" style={{ '--sky': MOOD[egg].d }}>
      <canvas ref={canvas} role="img" aria-label={title} />
    </div>
  )
}

/* ---------- маленькі портрети: по одному за раз, щоб не гальмувати вікно ---------- */
const jobs = []
let busy = false
const idle = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 400 }) : setTimeout(fn, 16))
const work = () => {
  const job = jobs.shift()
  if (!job) {
    busy = false
    return
  }
  job()
  idle(work)
}
export function PetThumb({ art, color }) {
  const ref = useRef(null)
  useEffect(() => {
    let live = true
    jobs.push(() => {
      const cv = ref.current
      if (!live || !cv) return
      const px = Math.round(46 * Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 1)))
      cv.width = cv.height = px
      const ctx = cv.getContext('2d')
      const k = makePen(ctx)
      const [x, y, r] = art.e
      const z = px / (r * 2.7)
      ctx.fillStyle = k.rad(px * 0.4, px * 0.34, px * 0.8, mix(color, '#ffffff', 0.25), mix(color, '#120726', 0.62))
      ctx.fillRect(0, 0, px, px)
      ctx.setTransform(z, 0, 0, z, px / 2 - x * z, px / 2 - y * z)
      Object.assign(k, { t: T0, rim: art.rim ?? null })
      art.draw(k)
      cv.classList.add('on')
    })
    if (!busy) {
      busy = true
      idle(work)
    }
    return () => {
      live = false
    }
  }, [art, color])
  return <canvas ref={ref} className="pa-thumb" aria-hidden="true" />
}

// підготувати місцину заздалегідь, поки людина роздивляється список
export const warm = (egg) => idle(() => stageFor(egg))

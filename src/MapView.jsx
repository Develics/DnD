// Карта, якою зручно рухатися: тягни мишкою чи пальцем, колесо або щипок — ближче й далі,
// подвійний клік — наблизити, кнопки + − і «вся карта». api.current.fit(точки) плавно підлітає до потрібних міст.
import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { MAP_H, MAP_W } from './mapSprites'
import { reduced } from './fxKit'
import './mapview.css'

const MAX = 4
const T = {
  uk: { hint: 'Тягни карту, щоб рухатись. Колесо — ближче або далі.', touch: 'Щипком наближай, пальцем рухай.', in: 'Ближче', out: 'Далі', all: 'Уся карта', map: 'Карта світу' },
  ru: { hint: 'Тяни карту, чтобы двигаться. Колесо — ближе или дальше.', touch: 'Щипком приближай, пальцем двигай.', in: 'Ближе', out: 'Дальше', all: 'Вся карта', map: 'Карта мира' },
}

export default function MapView({ api, l, children }) {
  const box = useRef(null)
  const inner = useRef(null)
  const ctl = useRef(null)
  const [lvl, setLvl] = useState(0) // 0 — уся карта, 1 — ближче, 2 — найближче
  const t = T[l]

  useEffect(() => {
    const el = box.current
    const pic = inner.current
    const v = { s: 1, x: 0, y: 0 }
    const pts = new Map()
    let raf = 0
    let still = 0
    let drag = false
    let start = null
    let speed = [0, 0]
    let lastMove = 0
    let lastWheel = 0
    let lastScroll = 0
    let full = 0 // коли колесом востаннє міняли масштаб

    const W = () => el.clientWidth
    const H = () => el.clientHeight
    const P = () => (W() * MAP_H) / MAP_W // висота самої карти; на телефоні рамка вища за неї
    const apply = () => {
      v.s = Math.min(MAX, Math.max(1, v.s))
      v.x = Math.min(0, Math.max(W() * (1 - v.s), v.x))
      const spare = H() - P() * v.s
      v.y = spare > 0 ? spare / 2 : Math.min(0, Math.max(spare, v.y))
      pic.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.s})`
      pic.style.setProperty('--mk', (v.s ** -0.3).toFixed(3))
      pic.style.setProperty('--mi', (v.s ** -0.7).toFixed(3))
      pic.style.setProperty('--ml', (v.s ** -0.6).toFixed(3))
      el.classList.toggle('free', spare < -1)
      setLvl(v.s <= 1.001 ? 0 : v.s >= MAX - 0.001 ? 2 : 1)
      // поки карта рухається, браузер лише зсуває готову картинку; коли спинилась — малює чітко
      pic.classList.add('moving')
      clearTimeout(still)
      still = setTimeout(() => pic.classList.remove('moving'), 160)
    }
    const stop = () => cancelAnimationFrame(raf)
    // точка вікна → точка всередині карти (враховує збільшений текст вікна)
    const at = (e) => {
      const b = el.getBoundingClientRect()
      const k = b.width / el.offsetWidth || 1
      return [(e.clientX - b.left) / k, (e.clientY - b.top) / k]
    }
    const zoomAt = (px, py, s) => {
      const n = Math.min(MAX, Math.max(1, s))
      v.x = px - ((px - v.x) * n) / v.s
      v.y = py - ((py - v.y) * n) / v.s
      v.s = n
    }
    // плавний політ до масштабу s з точкою (cx, cy) — частки карти — посередині
    const fly = (s, cx, cy, ms = 750) => {
      stop()
      const a = { s: v.s, cx: (W() / 2 - v.x) / v.s / W(), cy: (H() / 2 - v.y) / v.s / P() }
      const set = (k) => {
        v.s = a.s * (s / a.s) ** k
        // спершу зсув, потім масштаб: інакше на великому збільшенні карта «стрибає»
        const m = s === a.s ? k : (1 / a.s - 1 / v.s) / (1 / a.s - 1 / s)
        v.x = W() / 2 - (a.cx + (cx - a.cx) * m) * W() * v.s
        v.y = H() / 2 - (a.cy + (cy - a.cy) * m) * P() * v.s
        apply()
      }
      if (reduced()) return set(1)
      const t0 = performance.now()
      const step = (now) => {
        const q = Math.min(1, Math.max(0, (now - t0) / ms))
        set(q < 0.5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2)
        if (q < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }
    const mid = () => [(W() / 2 - v.x) / v.s / W(), (H() / 2 - v.y) / v.s / P()]
    ctl.current = {
      by: (k) => fly(Math.min(MAX, Math.max(1, v.s * k)), ...mid(), 350),
      reset: () => fly(1, 0.5, 0.5, 650),
      fit: (list) => {
        const xs = list.map((p) => p.x / MAP_W)
        const ys = list.map((p) => p.y / MAP_H)
        const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
        fly(Math.min(3, Math.max(1.4, Math.min(0.62 / Math.max(0.01, x1 - x0), (0.56 * H()) / P() / Math.max(0.01, y1 - y0)))), (x0 + x1) / 2, (y0 + y1) / 2 - 0.008)
      },
    }

    const wheel = (e) => {
      const now = performance.now()
      const pinch = e.ctrlKey
      const d = e.deltaY * (e.deltaMode === 1 ? 32 : 1)
      if (v.s <= 1.001 && !pinch) {
        // уся карта на екрані: колесо вниз гортає вікно далі, але не відразу після віддалення
        if (d > 0) {
          if (now - lastWheel < 260 && now - full < 900) {
            lastWheel = now
            e.preventDefault()
          }
          return
        }
        // вікно саме гортали, і карта лише проїжджає під курсором
        if (d < 0 && now - lastScroll < 320) return
      }
      e.preventDefault()
      lastWheel = now
      stop()
      zoomAt(...at(e), v.s * Math.exp(-Math.max(-240, Math.min(240, d)) * (pinch ? 0.01 : 0.0019)))
      apply()
      full = now
    }
    const down = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      if (e.target.closest('.mapv-btns')) return
      stop()
      pts.set(e.pointerId, at(e))
      start = { p: at(e), x: v.x, y: v.y }
      if (pts.size === 1) drag = false
      speed = [0, 0]
    }
    const move = (e) => {
      const was = pts.get(e.pointerId)
      if (!was) return
      const p = at(e)
      if (pts.size >= 2) {
        const other = [...pts.entries()].find(([id]) => id !== e.pointerId)[1]
        const d0 = Math.hypot(was[0] - other[0], was[1] - other[1])
        const d1 = Math.hypot(p[0] - other[0], p[1] - other[1])
        zoomAt((p[0] + other[0]) / 2, (p[1] + other[1]) / 2, v.s * (d1 / Math.max(1, d0)))
        v.x += (p[0] - was[0]) / 2
        v.y += (p[1] - was[1]) / 2
        drag = true
        pts.set(e.pointerId, p)
        apply()
        return
      }
      pts.set(e.pointerId, p)
      if (!drag && Math.hypot(p[0] - start.p[0], p[1] - start.p[1]) < 5) return
      if (v.s <= 1.001) return
      if (!drag) {
        drag = true
        el.classList.add('drag')
        el.setPointerCapture(e.pointerId)
      }
      const now = performance.now()
      const dt = Math.max(8, now - lastMove)
      lastMove = now
      speed = [speed[0] * 0.6 + ((p[0] - was[0]) / dt) * 0.4, speed[1] * 0.6 + ((p[1] - was[1]) / dt) * 0.4]
      v.x += p[0] - was[0]
      v.y += p[1] - was[1]
      apply()
    }
    const up = (e) => {
      if (!pts.delete(e.pointerId)) return
      el.classList.remove('drag')
      if (pts.size || !drag) return
      // клік одразу після перетягування не має відкривати місто
      setTimeout(() => (drag = false), 0)
      if (performance.now() - lastMove > 60 || reduced()) return
      let last = performance.now()
      const glide = (now) => {
        const dt = Math.min(40, now - last)
        last = now
        v.x += speed[0] * dt
        v.y += speed[1] * dt
        speed = speed.map((q) => q * Math.exp(-dt / 170))
        apply()
        if (Math.hypot(...speed) > 0.02) raf = requestAnimationFrame(glide)
      }
      raf = requestAnimationFrame(glide)
    }
    // палець спершу «належить» мітці, з якої почав; коли його забирає рамка карти, це ще не кінець руху
    const lost = (e) => e.target === el && up(e)
    let clicked = 0
    const click = (e) => {
      if (drag) {
        e.stopPropagation()
        e.preventDefault()
      } else if (v.s <= 1.001 && !e.target.closest('button')) {
        // видно всю карту: клік одразу наближає це місце
        clicked = performance.now()
        const [px, py] = at(e)
        fly(2.2, px / W(), (py - v.y) / P(), 500)
      }
    }
    const dbl = (e) => {
      if (e.target.closest('button') || performance.now() - clicked < 600) return
      const [px, py] = at(e)
      if (v.s >= MAX - 0.01) fly(1, 0.5, 0.5, 500)
      else fly(Math.min(MAX, v.s * 2), (px - v.x) / v.s / W(), (py - v.y) / v.s / P(), 420)
    }
    const key = (e) => {
      if (e.target !== el) return
      const go = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]
      if (e.key === '+' || e.key === '=') ctl.current.by(1.5)
      else if (e.key === '-') ctl.current.by(1 / 1.5)
      else if (e.key === '0') ctl.current.reset()
      else if (go && v.s > 1.001) {
        stop()
        v.x += go[0] * W() * 0.12
        v.y += go[1] * H() * 0.12
        apply()
      } else return
      e.preventDefault()
    }
    // перейшли клавішею Tab на місто поза видимою частиною: браузер прокрутив рамку, повертаємо й підлітаємо
    const inside = () => {
      if (el.scrollLeft || el.scrollTop) el.scrollTo(0, 0)
    }
    const noDrag = (e) => e.preventDefault() // картинку не «витягуємо» зі сторінки
    const scrolled = (e) => {
      if (e.target !== el) lastScroll = performance.now()
    }
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('lostpointercapture', lost)
    el.addEventListener('click', click, true)
    el.addEventListener('dblclick', dbl)
    el.addEventListener('keydown', key)
    el.addEventListener('scroll', inside)
    el.addEventListener('dragstart', noDrag)
    document.addEventListener('scroll', scrolled, { capture: true, passive: true })
    // телефон: починаємо з карти на всю висоту рамки
    if (H() > P() + 1) {
      v.s = H() / P()
      v.x = (W() * (1 - v.s)) / 2
    }
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    return () => {
      stop()
      clearTimeout(still)
      ro.disconnect()
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('lostpointercapture', lost)
      el.removeEventListener('click', click, true)
      el.removeEventListener('dblclick', dbl)
      el.removeEventListener('keydown', key)
      el.removeEventListener('scroll', inside)
      el.removeEventListener('dragstart', noDrag)
      document.removeEventListener('scroll', scrolled, { capture: true })
    }
  }, [])

  useImperativeHandle(api, () => ({ fit: (list) => ctl.current.fit(list), reset: () => ctl.current.reset() }), [])

  return (
    <div className="mapv">
      <div className={`mapv-box${lvl ? ' near' : ''}`} ref={box} tabIndex={0} role="group" aria-label={t.map}>
        <div className="mapv-in" ref={inner}>{children}</div>
        <div className="mapv-btns">
          <button onClick={() => ctl.current.by(1.7)} disabled={lvl === 2} aria-label={t.in} title={t.in}>+</button>
          <button onClick={() => ctl.current.by(1 / 1.7)} disabled={!lvl} aria-label={t.out} title={t.out}>−</button>
          <button onClick={() => ctl.current.reset()} disabled={!lvl} aria-label={t.all} title={t.all}>⛶</button>
        </div>
      </div>
      <p className="mapv-hint"><span className="fine">{t.hint}</span><span className="coarse">{t.touch}</span></p>
    </div>
  )
}

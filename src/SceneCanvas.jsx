import { useEffect, useRef, useState } from 'react'
import { clamp, reduced } from './fxKit'
import './classfx.css'

/* Малює сцену {dur, draw(ctx, t)} на весь екран один раз і прибирає себе. Спільне для класів і богів. */
export default function SceneCanvas({ make }) {
  const ref = useRef(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!make || reduced()) {
      setDone(true)
      return undefined
    }
    const cv = ref.current
    const ctx = cv.getContext('2d')
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const W = window.innerWidth
    const H = window.innerHeight
    cv.width = W * dpr
    cv.height = H * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const scene = make(W, H)
    let raf
    let t0
    const frame = (now) => {
      if (t0 === undefined) t0 = now
      const t = (now - t0) / 1000
      if (t >= scene.dur) {
        setDone(true)
        return
      }
      ctx.save()
      ctx.clearRect(0, 0, W, H)
      scene.draw(ctx, t)
      ctx.restore()
      cv.style.opacity = String(clamp((scene.dur - t) / 0.5)) // м’яке згасання наприкінці
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [make])

  if (done) return null
  return <canvas ref={ref} className="cl-intro" aria-hidden="true" />
}

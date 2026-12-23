// Картки повертаються за мишкою, як справжні: слухач один на всю сторінку, стилі — у cardfx.css.
const SEL = '.s-card:not(.cl-card), .g-card, .p-egg'
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
  let cur = null
  let raf = 0
  let ev = null
  const drop = () => {
    if (!cur) return
    cur.classList.remove('tilt')
    cur.style.removeProperty('rotate')
    cur = null
  }
  const step = () => {
    raf = 0
    const el = ev.target.closest?.(SEL) || null
    if (el !== cur) drop()
    if (!el || calm()) return
    cur = el
    const b = el.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (ev.clientX - b.left) / b.width))
    const y = Math.min(1, Math.max(0, (ev.clientY - b.top) / b.height))
    const rx = (0.5 - y) * 13
    const ry = (x - 0.5) * 15
    const a = Math.hypot(rx, ry)
    el.classList.add('tilt')
    el.style.rotate = a > 0.2 ? `${(rx / a).toFixed(3)} ${(ry / a).toFixed(3)} 0 ${a.toFixed(2)}deg` : ''
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
    el.style.setProperty('--ang', `${(x * 90 + y * 60).toFixed(1)}deg`)
  }
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return
      ev = e
      if (!raf) raf = requestAnimationFrame(step)
    },
    { passive: true }
  )
  document.addEventListener('pointerleave', drop)
  window.addEventListener('scroll', drop, { passive: true })
}

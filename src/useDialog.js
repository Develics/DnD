import { useEffect } from 'react'

// Shared behaviour for every popup window:
// focus moves inside when it opens, Tab stays inside, focus returns to the opener on close,
// and the page does not scroll behind it (a counter keeps stacked windows from unlocking each other).
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'
let locks = 0

export function useDialog(ref, active) {
  useEffect(() => {
    if (!active) return
    const el = ref.current
    if (!el) return

    const opener = document.activeElement
    locks += 1
    document.body.style.overflow = 'hidden'

    const items = () => Array.from(el.querySelectorAll(FOCUSABLE)).filter((n) => n.getClientRects().length > 0)
    ;(items()[0] || el).focus({ preventScroll: true })

    const onKey = (e) => {
      if (e.key !== 'Tab') return
      const f = items()
      if (!f.length) {
        e.preventDefault()
        return
      }
      const first = f[0]
      const last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    el.addEventListener('keydown', onKey)

    return () => {
      el.removeEventListener('keydown', onKey)
      locks = Math.max(0, locks - 1)
      if (locks === 0) document.body.style.overflow = ''
      if (opener && opener.focus) opener.focus({ preventScroll: true })
    }
  }, [ref, active])
}

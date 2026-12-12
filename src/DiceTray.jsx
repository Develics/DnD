import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useDialog } from './useDialog'
import './dicetray.css'

// Усі кубики D&D. shape — контур у viewBox 100×100, inner — додаткові лінії, ty — висота числа.
const DICE = [
  { sides: 4, shape: '50,8 94,86 6,86', ty: 70 },
  { sides: 6, shape: '16,16 84,16 84,84 16,84', ty: 60 },
  { sides: 8, shape: '50,4 92,50 50,96 8,50', ty: 59 },
  { sides: 10, shape: '50,4 90,40 74,94 26,94 10,40', ty: 62 },
  { sides: 12, shape: '50,4 94,36 77,90 23,90 6,36', inner: '50,28 70,43 62,68 38,68 30,43', ty: 62 },
  { sides: 20, shape: '50,4 90,27 90,73 50,96 10,73 10,27', inner: '50,24 77,68 23,68', ty: 59 },
  { sides: 100, circle: true, ty: 58 },
]

function Die({ d, onRolled }) {
  const [st, setSt] = useState({ n: d.sides, spin: 0, rolling: false })
  const timer = useRef(null)

  useEffect(() => () => clearInterval(timer.current), [])

  const roll = () => {
    if (st.rolling) return
    const n = Math.ceil(Math.random() * d.sides)
    setSt((s) => ({ ...s, rolling: true, spin: s.spin + 360 }))
    let i = 0
    timer.current = setInterval(() => {
      if (++i > 8) {
        clearInterval(timer.current)
        setSt((s) => ({ ...s, n, rolling: false }))
        onRolled(d.sides, n)
      } else {
        setSt((s) => ({ ...s, n: Math.ceil(Math.random() * d.sides) }))
      }
    }, 70)
  }

  return (
    <button className="dt-die" onClick={roll} aria-label={`d${d.sides}`}>
      <motion.svg viewBox="0 0 100 100" animate={{ rotate: st.spin }} transition={{ duration: 0.7, ease: 'easeInOut' }}>
        {d.circle ? (
          <circle cx="50" cy="50" r="44" fill="#1d1033" stroke="currentColor" strokeWidth="3" />
        ) : (
          <polygon points={d.shape} fill="#1d1033" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        )}
        {d.inner && <polygon points={d.inner} fill="none" stroke="currentColor" strokeWidth="2" />}
        <text x="50" y={d.ty} textAnchor="middle" fontSize={d.sides === 100 ? 24 : 28} fill="currentColor">{st.n}</text>
      </motion.svg>
      <span className="dt-label">d{d.sides}</span>
    </button>
  )
}

export default function DiceTray({ open, onClose }) {
  const { t } = useTranslation()
  const [last, setLast] = useState(null)
  const [hist, setHist] = useState([])
  const dialogRef = useRef(null)
  useDialog(dialogRef, open)

  const onRolled = (sides, n) => {
    setLast({ sides, n })
    setHist((h) => [{ sides, n }, ...h].slice(0, 8))
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  const verdict = last && last.sides === 20 && last.n === 20 ? t('crit') : last && last.sides === 20 && last.n === 1 ? t('fail') : ''

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="dt-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            className="dt-modal"
            role="dialog"
            aria-modal="true"
            aria-label={t('tray.title')}
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
          >
            <button className="dt-close" onClick={onClose} aria-label={t('tray.close')}>✕</button>
            <h3>{t('tray.title')}</h3>

            <div className="dt-grid">
              {DICE.map((d) => (
                <Die key={d.sides} d={d} onRolled={onRolled} />
              ))}
            </div>

            <p className="dt-last" aria-live="polite">
              {last ? `d${last.sides} = ${last.n}` : t('tray.hint')}
            </p>
            {verdict && <p className="dt-verdict">{verdict}</p>}
            {hist.length > 1 && (
              <p className="dt-hist">
                {t('tray.history')}: {hist.slice(1).map((h) => `d${h.sides}=${h.n}`).join(' · ')}
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}

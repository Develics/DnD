import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import './i18n'
import Gods from './Gods'
import DiceTray from './DiceTray'
import { newGods } from './godsData'
import { Artifacts, Weapons, Worlds } from './Showcase'
import Pets, { Races } from './Pets'
import Classes from './Classes'

const LANGS = [
  ['uk', 'UA'],
  ['ru', 'RU'],
]

// Embers are generated once, so they don't jump around on re-render
const EMBERS = Array.from({ length: 30 }, () => ({
  left: Math.random() * 100,
  size: 2 + Math.random() * 4,
  dur: 8 + Math.random() * 10,
  delay: -Math.random() * 16,
  drift: (Math.random() - 0.5) * 140,
}))

const SECTIONS = ['gods', 'new-gods', 'artifacts', 'weapons', 'worlds', 'pets', 'classes', 'races']
const NAV = [
  ['gods', 'nav.gods'],
  ['new-gods', 'nav.newGods'],
  ['artifacts', 'nav.artifacts'],
  ['weapons', 'nav.weapons'],
  ['worlds', 'nav.worlds'],
  ['pets', 'nav.pets'],
  ['classes', 'nav.classes'],
  ['races', 'nav.races'],
  ['dice', 'nav.dice'],
]

// How long the hero d20 must be held to open the tray with all D&D dice
const HOLD_MS = 5000

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.18, delayChildren: 0.1 } } }
const rise = { hidden: { opacity: 0, y: 28 }, show: { opacity: 1, y: 0, transition: { duration: 0.9, ease: 'easeOut' } } }

function LangSwitch() {
  const { i18n } = useTranslation()
  const choose = (code) => {
    i18n.changeLanguage(code)
    try {
      localStorage.setItem('lang', code)
    } catch {
      // ignore
    }
  }
  return (
    <div className="lang" role="group" aria-label="Language">
      {LANGS.map(([code, label]) => (
        <button key={code} className={i18n.language === code ? 'on' : ''} onClick={() => choose(code)}>
          {label}
        </button>
      ))}
    </div>
  )
}

function D20() {
  const { t } = useTranslation()
  const [n, setN] = useState(20)
  const [spin, setSpin] = useState(0)
  const [rolling, setRolling] = useState(false)

  const roll = () => {
    if (rolling) return
    setRolling(true)
    setSpin((s) => s + 720)
    let i = 0
    const id = setInterval(() => {
      setN(Math.ceil(Math.random() * 20))
      if (++i > 12) {
        clearInterval(id)
        setRolling(false)
      }
    }, 70)
  }

  // Press and hold for 5 seconds: opens the tray with all dice. A short click still rolls the d20.
  const [holding, setHolding] = useState(false)
  const [tray, setTray] = useState(false)
  const holdTimer = useRef(null)
  const held = useRef(false)

  const startHold = () => {
    held.current = false
    clearTimeout(holdTimer.current)
    setHolding(true)
    holdTimer.current = setTimeout(() => {
      held.current = true
      setHolding(false)
      setTray(true)
    }, HOLD_MS)
  }
  const endHold = () => {
    clearTimeout(holdTimer.current)
    setHolding(false)
  }
  const click = () => {
    if (held.current) {
      held.current = false
      return
    }
    roll()
  }
  const closeTray = () => {
    held.current = false
    setTray(false)
  }

  useEffect(() => () => clearTimeout(holdTimer.current), [])

  return (
    <div className="dice" id="dice">
      <div className="float">
        <motion.button
          className={`d20${holding ? ' holding' : ''}`}
          onClick={click}
          onPointerDown={startHold}
          onPointerUp={endHold}
          onPointerLeave={endHold}
          onPointerCancel={endHold}
          onContextMenu={(e) => e.preventDefault()}
          aria-label={t('roll')}
          animate={{ rotate: spin, scale: rolling ? 1.12 : 1 }}
          transition={{ duration: 0.9, ease: 'easeInOut' }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.94 }}
        >
          <svg viewBox="0 0 100 100">
            <defs>
              <linearGradient id="face" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#4a2a6e" />
                <stop offset="1" stopColor="#170c2a" />
              </linearGradient>
            </defs>
            <polygon points="50,4 90,27 90,73 50,96 10,73 10,27" fill="url(#face)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            {/* Light and shade on the faces (light comes from the top left): the die looks like a faceted crystal */}
            <g stroke="none" aria-hidden="true">
              <polygon points="50,4 10,27 50,24" fill="#fff" fillOpacity=".13" />
              <polygon points="10,27 50,24 23,68" fill="#fff" fillOpacity=".07" />
              <polygon points="50,4 90,27 50,24" fill="#fff" fillOpacity=".04" />
              <polygon points="10,27 23,68 10,73" fill="#fff" fillOpacity=".05" />
              <polygon points="90,27 50,24 77,68" fill="#000" fillOpacity=".12" />
              <polygon points="90,27 77,68 90,73" fill="#000" fillOpacity=".22" />
              <polygon points="23,68 77,68 50,96" fill="#000" fillOpacity=".16" />
              <polygon points="77,68 90,73 50,96" fill="#000" fillOpacity=".28" />
            </g>
            <polygon points="50,24 77,68 23,68" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <path d="M50 4V24M10 27L50 24L90 27M90 27L77 68L90 73M77 68L50 96L23 68M23 68L10 73M10 27L23 68" fill="none" stroke="currentColor" strokeWidth="1" opacity=".7" />
            <text x="50" y="58" textAnchor="middle" fontSize="22" fill="currentColor">{n}</text>
          </svg>
        </motion.button>
      </div>
      <p className="verdict" aria-live="polite">
        {!rolling && n === 20 ? t('crit') : !rolling && n === 1 ? t('fail') : t('hint')}
      </p>
      <p className="hold-hint">{t('hold')}</p>
      <DiceTray open={tray} onClose={closeTray} />
    </div>
  )
}

// Round button in the corner: appears after the first screen and scrolls back to the top
function ToTop() {
  const { i18n } = useTranslation()
  const [show, setShow] = useState(false)

  useEffect(() => {
    const on = () => setShow(window.scrollY > 700)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return (
    <button
      className={`to-top${show ? ' show' : ''}`}
      tabIndex={show ? 0 : -1}
      aria-label={i18n.language === 'ru' ? 'Наверх' : 'Нагору'}
      onClick={() => window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' })}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 15l6-6 6 6" />
      </svg>
    </button>
  )
}

export default function App() {
  const { t, i18n } = useTranslation()
  const [menu, setMenu] = useState(false)
  const [active, setActive] = useState('')

  useEffect(() => {
    document.documentElement.lang = i18n.language
  }, [i18n.language])

  // Highlight the menu link of the section that is on screen
  useEffect(() => {
    const els = SECTIONS.map((id) => document.getElementById(id)).filter(Boolean)
    if (!els.length || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (hit) setActive(hit.target.id)
      },
      { rootMargin: '-35% 0px -55% 0px' }
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [i18n.language])

  // Esc closes the phone menu
  useEffect(() => {
    if (!menu) return
    const onKey = (e) => e.key === 'Escape' && setMenu(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [menu])

  return (
    <>
      <a className="skip" href="#main">{t('skip')}</a>
      <div className="embers" aria-hidden="true">
        {EMBERS.map((e, i) => (
          <span
            key={i}
            className="ember"
            style={{ left: `${e.left}%`, width: e.size, height: e.size, '--d': `${e.dur}s`, '--x': `${e.drift}px`, animationDelay: `${e.delay}s` }}
          />
        ))}
      </div>

      <header className="top">
        <a className="brand" href="#main">⚜ {t('brand')}</a>
        <nav id="site-nav" className={menu ? 'open' : ''}>
          {NAV.map(([id, key]) => (
            <a key={id} href={`#${id}`} aria-current={active === id ? 'true' : undefined} onClick={() => setMenu(false)}>
              {t(key)}
            </a>
          ))}
        </nav>
        <LangSwitch />
        <button className="menu-btn" aria-expanded={menu} aria-controls="site-nav" aria-label={t('nav.menu')} onClick={() => setMenu((m) => !m)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </header>

      <main className="page" key={i18n.language} id="main">
        <section className="hero">
          <motion.div className="hero-text" variants={stagger} initial="hidden" animate="show">
            <motion.h1 variants={rise}>{t('title')}</motion.h1>
            <motion.p variants={rise}>{t('text')}</motion.p>
            <motion.a variants={rise} className="cta" href="#gods">{t('cta')}</motion.a>
          </motion.div>
          <D20 />
        </section>

        <Gods />
        <Gods list={newGods} anchor="new-gods" titleKey="newTitle" />
        <Artifacts />
        <Weapons />
        <Worlds />
        <Pets />
        <Classes />
        <Races />

        <footer className="foot">
          <div className="foot-orn" aria-hidden="true" />
          <p className="foot-quote">{t('footer')}</p>
          <nav className="foot-nav" aria-label={t('brand')}>
            {NAV.filter(([id]) => id !== 'dice').map(([id, key]) => (
              <a key={id} href={`#${id}`}>
                {t(key)}
              </a>
            ))}
          </nav>
          <p className="foot-brand">⚜ {t('brand')}</p>
        </footer>
      </main>
      <ToTop />
    </>
  )
}

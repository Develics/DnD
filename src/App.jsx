import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import './i18n'
import Gods from './Gods'
import DiceTray from './DiceTray'
import { newGods } from './godsData'
import { Armor, Artifacts, Weapons, Worlds } from './Showcase'
import Casino from './Casino'
import SiteSearch from './SiteSearch'
import { AuctionIcon } from './AuctionBanner'
import Die3D from './Die3D'
import HeroFog from './HeroFog'
import './tilt'
import './cardfx.css'
import Pets from './Pets'
import Classes, { Races } from './Classes'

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

const SECTIONS = ['gods', 'new-gods', 'artifacts', 'weapons', 'armor', 'worlds', 'pets', 'classes', 'races', 'casino']
const NAV = [
  ['gods', 'nav.gods'],
  ['new-gods', 'nav.newGods'],
  ['artifacts', 'nav.artifacts'],
  ['weapons', 'nav.weapons'],
  ['armor', 'nav.armor'],
  ['worlds', 'nav.worlds'],
  ['pets', 'nav.pets'],
  ['classes', 'nav.classes'],
  ['races', 'nav.races'],
  ['casino', 'nav.casino'],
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

const ROLL_MS = 1350
// дим на головному екрані (HeroFog.jsx) відгукується на кидок
const wave = (n) => window.dispatchEvent(new CustomEvent('d20', { detail: n }))

function D20() {
  const { t } = useTranslation()
  const [die, setDie] = useState({ n: 20, id: 0 })
  const [rolling, setRolling] = useState(false)
  const rollTimer = useRef(null)
  const n = die.n

  // Число вирішується одразу, а кубик докочується саме до нього
  const roll = () => {
    if (rolling) return
    setRolling(true)
    const got = Math.ceil(Math.random() * 20)
    setDie((d) => ({ n: got, id: d.id + 1 }))
    rollTimer.current = setTimeout(() => {
      setRolling(false)
      if (got === 20 || got === 1) wave(got)
    }, ROLL_MS)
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

  useEffect(
    () => () => {
      clearTimeout(holdTimer.current)
      clearTimeout(rollTimer.current)
    },
    []
  )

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
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.95 }}
        >
          <Die3D sides={20} value={n} rollId={die.id} idle dur={ROLL_MS} room={1.7} onHit={(k) => k === 1 && wave(0)} tone={rolling || !die.id ? '' : n === 20 ? 'crit' : n === 1 ? 'fail' : ''} />
        </motion.button>
      </div>
      <p className="verdict" aria-live="polite">
        {!rolling && die.id > 0 && n === 20 ? t('crit') : !rolling && n === 1 ? t('fail') : t('hint')}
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
        <div className="top-tools">
          <SiteSearch />
          <AuctionIcon />
        </div>
        <LangSwitch />
        <button className="menu-btn" aria-expanded={menu} aria-controls="site-nav" aria-label={t('nav.menu')} onClick={() => setMenu((m) => !m)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </header>

      <main className="page" key={i18n.language} id="main">
        <section className="hero">
          <HeroFog />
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
        <Armor />
        <Worlds />
        <Pets />
        <Classes />
        <Races />
        <Casino />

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

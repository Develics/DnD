import { useTranslation } from 'react-i18next'
import { motion } from 'framer-motion'
import { artifacts, aui } from './artifactsData'
import { weapons, wpui } from './weaponsData'
import { worlds, wui } from './worldsData'
import './showcase.css'

// Картинки: src/assets/artifacts/*, weapons/* і worlds/*. Регістр і розширення не важливі.
const norm = (s) => s.toLowerCase().replace(/[\s_]+/g, ' ').trim()
const load = (files) => {
  const out = {}
  for (const [path, url] of Object.entries(files)) out[norm(path.split('/').pop().replace(/\.[^.]+$/, ''))] = url
  return out
}
const artImgs = load(import.meta.glob('./assets/artifacts/*', { eager: true, query: '?url', import: 'default' }))
const weaponImgs = load(import.meta.glob('./assets/weapons/*', { eager: true, query: '?url', import: 'default' }))
const worldImgs = load(import.meta.glob('./assets/worlds/*', { eager: true, query: '?url', import: 'default' }))

const reveal = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.7 },
}

export function Artifacts() {
  const { i18n } = useTranslation()
  const l = i18n.language === 'ru' ? 'ru' : 'uk'
  return (
    <section className="about showcase" id="artifacts">
      <h2>{aui[l].title}</h2>
      <motion.div className="s-grid s-artifacts" {...reveal}>
        {artifacts.map((a) => {
          const src = artImgs[norm(a.image || '')]
          return (
            <article key={a.id} className="s-card s-artifact">
              <div className="s-pic">
                <span className="g-sym">{a.symbol}</span>
                {src && <img src={src} alt={a[l].name} loading="lazy" />}
              </div>
              <div className="s-text">
                <h3>{a[l].name}</h3>
                <p>{a[l].desc}</p>
              </div>
            </article>
          )
        })}
      </motion.div>
    </section>
  )
}

export function Weapons() {
  const { i18n } = useTranslation()
  const l = i18n.language === 'ru' ? 'ru' : 'uk'
  return (
    <section className="about showcase" id="weapons">
      <h2>{wpui[l].title}</h2>
      <motion.div className="s-grid s-weapons" {...reveal}>
        {weapons.map((w) => {
          const src = weaponImgs[norm(w.image || '')]
          return (
            <article key={w.id} className={`s-card s-weapon s-rar rar-${w.rarity}`}>
              <div className="s-pic">
                <span className="g-sym">{w.symbol}</span>
                {src && <img src={src} alt={w[l].name} loading="lazy" />}
              </div>
              <div className="s-text">
                <h3>{w[l].name}</h3>
                <p className="s-type">{w[l].type}</p>
                <p className="s-flavor">{w[l].flavor}</p>
                <p>{w[l].desc}</p>
              </div>
            </article>
          )
        })}
      </motion.div>
    </section>
  )
}

export function Worlds() {
  const { i18n } = useTranslation()
  const l = i18n.language === 'ru' ? 'ru' : 'uk'
  return (
    <section className="about showcase" id="worlds">
      <h2>{wui[l].title}</h2>
      <motion.div className="s-grid s-worlds" {...reveal}>
        {worlds.map((w) => {
          const src = worldImgs[norm(w.image || '')]
          return (
            <article key={w.id} className="s-card s-world">
              <span className="g-sym">{w.symbol}</span>
              {src && <img src={src} alt="" loading="lazy" />}
              <div className="g-name">
                <strong>{w[l].name}</strong>
                {w[l].tag && <span>{w[l].tag}</span>}
              </div>
            </article>
          )
        })}
      </motion.div>
    </section>
  )
}

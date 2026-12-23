import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { characters, nsUi, story } from './nineSunsData'
import { useDialog } from './useDialog'
import { ModalTools } from './modalView'
import { imageMap } from './assetMap'
import NineSunsMap from './NineSunsMap'
import MapView from './MapView'
import { MAP_W, MAP_H } from './mapSprites'
import { CITIES } from './worldCities'
import { CityPin, CityRail, CityWindow, PersonWindow } from './Cities'
import StoryVoice from './StoryVoice'
import SceneCanvas from './SceneCanvas'
import { suns, SUNS_LOOK } from './worldScenes'
import './world.css'

// Карта світу: src/assets/worlds/nine-suns-map.*  ·  портрети: src/assets/characters/<id>.*
const load = (files) => imageMap(files)
const worldImgs = load(import.meta.glob('./assets/worlds/*', { eager: true, query: '?url', import: 'default' }))
const charImgs = load(import.meta.glob('./assets/characters/*', { eager: true, query: '?url', import: 'default' }))
const mapSrc = worldImgs['nine-suns-map']
const cities = CITIES.filter((c) => c.world === 'sun')

// На широкому екрані меню міст стоїть поза вікном, ліворуч від рамки; на вузькому — під картою
const wideMq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(min-width: 1180px)') : null
const onWide = (f) => {
  wideMq?.addEventListener('change', f)
  return () => wideMq?.removeEventListener('change', f)
}
const isWide = () => !!wideMq?.matches

// mode: null | 'world'
export default function NineSuns({ mode, setMode, go, setGo }) {
  const { i18n } = useTranslation()
  const l = i18n.language === 'ru' ? 'ru' : 'uk'
  const t = nsUi[l]
  const [char, setChar] = useState(null)
  const [land, setLand] = useState(null) // відкрита країна в меню
  const wide = useSyncExternalStore(onWide, isWide)
  const mapApi = useRef(null)
  const [cityId, setCityId] = useState(null) // відкрите місто
  const [who, setWho] = useState(null) // відкритий житель
  const [hot, setHot] = useState(null) // місто під курсором: світиться і в списку, і на карті
  const [direct, setDirect] = useState(false) // відкрито з пошуку одразу на місті: без вступу
  const city = cities.find((c) => c.id === cityId)
  const worldRef = useRef(null)
  const charRef = useRef(null)
  useDialog(worldRef, mode === 'world')
  useDialog(charRef, !!char)

  // прийшли з пошуку: одразу відкриваємо місто, жителя чи героя
  useEffect(() => {
    if (!go || mode !== 'world') return
    setDirect(true)
    setChar(characters.find((x) => x.id === go.char) || null)
    setCityId(go.city || null)
    setWho(go.who || null)
    setGo(null)
  }, [go, mode, setGo])

  const close = () => {
    setWho(null)
    setCityId(null)
    setHot(null)
    setChar(null)
    setLand(null)
    setDirect(false)
    setMode(null)
  }

  // Esc closes the character window first, then the whole menu; focus and page scroll are handled by useDialog
  useEffect(() => {
    if (!mode) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (who) setWho(null)
      else if (cityId) setCityId(null)
      else if (char) setChar(null)
      else {
        setLand(null)
        setDirect(false)
        setMode(null)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
    }
  }, [mode, char, cityId, who, setMode])

  // країна в меню: карта сама підлітає до її міст; закрили — видно всю карту
  const pickLand = (id) => {
    setLand(id)
    if (id) mapApi.current?.fit(cities.filter((c) => c.ru.land === id).map((c) => c.map))
    else mapApi.current?.reset()
  }

  const c = char ? char[l] : null
  const rail = mapSrc && <CityRail cities={cities} l={l} hot={hot} land={land} onLand={pickLand} onOpen={setCityId} onHot={setHot} />

  return createPortal(
    <>
      <AnimatePresence>
        {mode === 'world' && (
          <motion.div
            key="world"
            className="w-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          >
            <motion.div
              ref={worldRef}
              tabIndex={-1}
              className={`w-modal atlas${wide && rail ? ' side' : ''}`}
              role="dialog"
              aria-modal="true"
              aria-label={t.title}
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
            >
              <button className="g-close" onClick={close} aria-label={t.close}>✕</button>
              <ModalTools />
              {wide && rail && <aside className="c-side">{rail}</aside>}
              <div className="w-scroll">
                <h3>{t.title}</h3>
                <p className="w-tag">{t.tagline}</p>

                {mapSrc && (
                  <>
                    <MapView api={mapApi} l={l}>
                      <NineSunsMap alt={t.title}>
                        {cities.map((c) => (
                          <CityPin key={c.id} city={c} l={l} hot={hot === c.id} lit={land === c.ru.land} onOpen={setCityId} onHot={setHot} W={MAP_W} H={MAP_H} />
                        ))}
                      </NineSunsMap>
                    </MapView>
                    {!wide && rail}
                  </>
                )}

                <StoryVoice lines={story[l]} title={t.story} l={l} />

                <div className="w-cast">
                  <h2 className="w-h">{t.cast}</h2>
                  <p className="w-tag">{t.castHint}</p>
                  <div className="w-chars">
                    {characters.map((ch) => (
                      <button key={ch.id} className="w-char-btn" onClick={() => setChar(ch)}>
                        <span className="w-avatar">
                          <span>{ch.symbol}</span>
                          {charImgs[ch.image] && <img src={charImgs[ch.image]} alt="" loading="lazy" />}
                        </span>
                        <span className="w-char-name">{ch[l].name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
            {!direct && !go && <SceneCanvas make={suns} look={SUNS_LOOK} />}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {char && (
          <motion.div
            key="char"
            className="w-backdrop top"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setChar(null)}
          >
            <motion.div
              ref={charRef}
              tabIndex={-1}
              className="w-char"
              role="dialog"
              aria-modal="true"
              aria-label={c.name}
              initial={{ opacity: 0, y: 30, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
            >
              <button className="g-close" onClick={() => setChar(null)} aria-label={t.close}>✕</button>
              <ModalTools />
              <figure className="g-portrait">
                <span className="g-sym">{char.symbol}</span>
                {charImgs[char.image] && <img src={charImgs[char.image]} alt={c.name} />}
              </figure>
              <div className="w-char-text">
                <h3>{c.name}</h3>
                <p className="g-role">{c.kind}</p>
                <h5>{t.role}</h5>
                <p>{c.role}</p>
                {c.bio.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                <h5>{t.gods}</h5>
                <p className="w-gods">{c.gods}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{city && <CityWindow key={city.id} city={city} l={l} onClose={() => setCityId(null)} onPerson={setWho} />}</AnimatePresence>
      <AnimatePresence>{city && who && <PersonWindow key="who" city={city} id={who} l={l} onClose={() => setWho(null)} onGo={setWho} />}</AnimatePresence>
    </>,
    document.body
  )
}

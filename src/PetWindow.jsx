// Сторінка питомця: ліворуч картинка, праворуч опис, характеристика, базові навички, історія.
// Самі питомці — у petsData.js.
import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { useDialog } from './useDialog'
import { ModalTools } from './modalView'
import { MARKS, sheet, UI, WHEN } from './petsData'

// Значки позначень: лінії 24 × 24
const LINE = {
  myth: 'M2.500 12C5.300 7.300 8.500 5 12 5s6.700 2.300 9.500 7c-2.800 4.700-6 7-9.500 7s-6.700-2.300-9.500-7zM12 7.500c1.700 3 1.700 6 0 9-1.700-3-1.700-6 0-9z',
  old: 'M4 6h16v3.500H4zM6 9.500V20h3.500V9.500M14.500 9.500V20H18V9.500',
  reborn: 'M19.600 12.500a7.600 7.600 0 1 1-2.300-6M17.500 2.800v3.900h-3.900',
  spirit: 'M12 3c3.600 4 6 6.600 6 10.800a6 6 0 0 1-12 0c0-2.200 1-3.900 2.500-5.500.2 1.700.9 2.800 2 3.400C10 8.800 10.500 6 12 3z',
  night: 'M19.500 14.300A8 8 0 1 1 9.700 4.500a6.500 6.500 0 0 0 9.800 9.800z',
  dragon: 'M4 20c0-9 4-15 16-16-3 2.500-3.500 4.500-3 7-2.500-.5-4 .5-4.500 3-2.500-.5-4 .7-4.500 3-1.700 0-3 1-4 3z',
  cursed: 'M12 3a7.500 7.500 0 0 0-4.500 13.500V20h9v-3.500A7.500 7.500 0 0 0 12 3zM9.200 11.200v.8M14.800 11.200v.8M12 17.200V20',
  stone: 'M8 4h8l5 6-9 11L3 10zM3 10h18M8 4l4 17 4-17',
  all: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8.500v7M8.500 12h7',
  storm: 'M13 2.500L5.500 13.500H11l-1 8L18.500 10H13z',
  wild: 'M12 12.500c2.800 0 5 2.600 5 4.700 0 1.900-1.700 2.500-3 2.200-1.400-.3-2.600-.3-4 0-1.300.3-3-.3-3-2.200 0-2.100 2.200-4.700 5-4.700zM5 11.500v-1M9.300 7.500v-1.800M14.700 7.500v-1.800M19 11.500v-1',
  evo: 'M12 3c.8 5.400 3.600 8.200 9 9-5.400.8-8.200 3.600-9 9-.8-5.400-3.600-8.200-9-9 5.400-.8 8.200-3.600 9-9z',
}
export const PetIcon = ({ k }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={LINE[k]} />
  </svg>
)
const Arrow = ({ d }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
)

export default function PetWindow({ pet, src, l, onClose, onGo }) {
  const T = UI[l]
  const i = l === 'ru' ? 1 : 0
  const x = pet[l]
  const n = sheet(pet, l)
  const box = useRef(null)
  useDialog(box, true)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') onGo(-1)
      if (e.key === 'ArrowRight') onGo(1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose, onGo])

  return (
    <motion.div className="g-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={onClose}>
      <div ref={box} tabIndex={-1} className="g-modal p-modal" role="dialog" aria-modal="true" aria-label={x.name} style={{ '--pet': pet.c }} onClick={(e) => e.stopPropagation()}>
        <div className="p-mood" aria-hidden="true">{src && <img src={src} alt="" />}</div>
        <button className="g-close" onClick={onClose} aria-label={T.close}>✕</button>
        <ModalTools />
        <button className="g-nav g-arrow g-arrow-prev" onClick={() => onGo(-1)} aria-label={T.prev}><Arrow d="M15 5l-7 7 7 7" /></button>
        <button className="g-nav g-arrow g-arrow-next" onClick={() => onGo(1)} aria-label={T.next}><Arrow d="M9 5l7 7-7 7" /></button>

        <div className="p-body" key={pet.id}>
          <aside className="p-left">
            <figure className="p-pic">{src ? <img src={src} alt={x.name} decoding="async" /> : <span className="g-sym">{pet.sym}</span>}</figure>
            <div className="p-start">
              <p><b>{T.starts}</b> {x.start}</p>
              <small>{T.later}</small>
            </div>
          </aside>

          <div className="p-scroll">
            <header className="p-head">
              <p className="p-marks">
                <span className="p-mark"><PetIcon k={pet.mark} />{MARKS[pet.mark][i]}</span>
                {x.evo && <span className="p-mark star"><PetIcon k="evo" />{T.evo}</span>}
              </p>
              <h3>{x.name}</h3>
              <p className="g-role">{x.tag}</p>
            </header>
            <p className="p-desc">{x.desc}</p>
            {x.evo && <p className="p-evo"><PetIcon k="evo" />{x.evo}</p>}

            <h4 className="p-sec">{T.stats}</h4>
            <dl className="p-vital">
              <div><dt>{T.ac}</dt><dd>{pet.ac}</dd></div>
              <div><dt>{T.hp}</dt><dd>{n.hp} <small>{n.dice}</small></dd></div>
              <div><dt>{T.speed}</dt><dd>{n.speed} {n.also && <small>{n.also}</small>}</dd></div>
            </dl>
            <dl className="p-abil">
              {n.ab.map((a) => (
                <div key={a.name} className={a.best ? 'best' : ''}>
                  <dt>{a.name}</dt>
                  <dd>{a.v} <small>{a.mod}</small></dd>
                </div>
              ))}
            </dl>
            <p className="p-line"><b>{T.sk}:</b> {n.skills}</p>
            <p className="p-line"><b>{T.senses}:</b> {n.senses}</p>
            <p className="p-line"><b>{T.prof}:</b> {n.prof}</p>

            <h4 className="p-sec">{T.base}</h4>
            <ul className="p-base">
              <li>
                <h5>{x.hit} <span>{T.attack}</span></h5>
                <p>{n.attack}</p>
              </li>
              {x.base.map(([when, name, text]) => (
                <li key={name}>
                  <h5>{name} <span>{WHEN[when][i]}</span></h5>
                  <p>{text}</p>
                </li>
              ))}
            </ul>

            {x.story && (
              <>
                <h4 className="p-sec">{T.story}</h4>
                {x.story.split('\n').map((s) => <p key={s} className="p-story">{s}</p>)}
              </>
            )}

            <p className="p-rest">{T.rest}</p>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// Вкладка «Міста» в бібліотеці Майстра гри: жителі міст із citiesData.js, яких можна поставити на карту.
import { memo, useState } from 'react'
import { CITIES, NPCS, npcRef } from './citiesData'
import { cityImg } from './cityImgs'
import { Face } from './gmShared'

export const NPC_COLOR = '#4fb8a0'
export const npcInfo = (ref, l) => {
  const p = NPCS.get(ref)
  return p ? { name: p[l].name, src: cityImg(p.city.id, p.id, 't'), emoji: '🏘️', ring: NPC_COLOR, tc: NPC_COLOR } : null
}

export const CityList = memo(function CityList({ l, t, placed, onToggle, onDrag }) {
  const [shut, setShut] = useState(() => new Set())
  const [info, setInfo] = useState(null)
  const T = t.towns
  const fold = (id) =>
    setShut((s) => {
      const n = new Set(s)
      if (!n.delete(id)) n.add(id)
      return n
    })
  return (
    <>
      <p className="gm-hint">{T.hint}</p>
      {CITIES.map((c) => {
        const open = !shut.has(c.id)
        const on = c.people.filter((p) => placed.has(npcRef(c.id, p.id))).length
        return (
          <section key={c.id} className="gm-city">
            <button className="gm-city-h" onClick={() => fold(c.id)} aria-expanded={open}>
              <i>{open ? '▾' : '▸'}</i>
              <b>{c[l].name}</b>
              <small>{c[l].kind} · {c[l].land}</small>
              <em>{on ? `${on} / ` : ''}{c.people.length}</em>
            </button>
            {open && (
              <div className="gm-clist" role="list">
                {c.people.map((p) => {
                  const ref = npcRef(c.id, p.id)
                  const sel = placed.has(ref)
                  return (
                    <div key={p.id} className={`gm-char npc${sel ? ' on' : ''}`} role="listitem">
                      <div className="gm-npc-row">
                        <div
                          className="gm-char-main"
                          role="button"
                          tabIndex={0}
                          draggable
                          aria-pressed={sel}
                          onDragStart={(e) => onDrag(e, ref)}
                          onClick={() => onToggle(ref)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              onToggle(ref)
                            }
                          }}
                          title={sel ? T.remove : T.place}
                        >
                          <span className="gm-face" style={{ '--tc': NPC_COLOR }}>
                            <Face info={npcInfo(ref, l)} />
                          </span>
                          <span className="gm-ctxt">
                            <b>{p[l].name}</b>
                            <small>{p[l].role}</small>
                          </span>
                          <span className="gm-eye" aria-hidden="true">{sel ? '●' : '○'}</span>
                        </div>
                        <button className="gm-npc-i" onClick={() => setInfo((v) => (v === ref ? null : ref))} aria-expanded={info === ref} title={T.about} aria-label={`${T.about}: ${p[l].name}`}>i</button>
                      </div>
                      {info === ref && (
                        <div className="gm-npc-note">
                          <q>{p[l].quote}</q>
                          <p>{p[l].bio.join(' ')}</p>
                          <p><b>{T.help}:</b> {p[l].help}</p>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}
      <p className="gm-hint">{T.more}</p>
    </>
  )
})

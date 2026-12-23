// Вкладка «Міста» в бібліотеці Майстра гри: жителі всіх міст (worldCities.js), яких можна поставити на карту.
import { memo, useState } from 'react'
import { CITIES, NPCS, npcRef } from './worldCities'
import { cityBust, cityImg } from './cityImgs'
import { Face } from './gmShared'

export const NPC_COLOR = '#4fb8a0'
export const npcInfo = (ref, l) => {
  const p = NPCS.get(ref)
  return p ? { name: p[l].name, src: cityImg(p.city.id, p.id, 't'), bust: cityBust(p.city.id, p.id), emoji: p.city.dot ? p[l].name.replace(/[«"]/g, '')[0] : '🏘️', ring: NPC_COLOR, tc: NPC_COLOR } : null
}

export const CityList = memo(function CityList({ l, t, placed, onToggle, onDrag }) {
  const [opened, setOpened] = useState(() => new Set())
  const [q, setQ] = useState('')
  const [info, setInfo] = useState(null)
  const T = t.towns
  const fold = (id) =>
    setOpened((s) => {
      const n = new Set(s)
      if (!n.delete(id)) n.add(id)
      return n
    })
  // пошук за містом, землею, ім’ям чи роллю; знайдені міста розгортаються самі
  const w = q.trim().toLowerCase()
  const has = (s) => s.toLowerCase().includes(w)
  const list = CITIES.map((c) => {
    if (!w || has(`${c.uk.name} ${c.ru.name} ${c[l].land}`)) return { c, people: c.people }
    return { c, people: c.people.filter((p) => has(`${p.uk.name} ${p.ru.name} ${p[l].role} ${p.race?.[l] || ''}`)) }
  }).filter((x) => x.people.length)
  return (
    <>
      <p className="gm-hint">{T.hint}</p>
      <input className="gm-npc-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.find} aria-label={T.find} />
      {!list.length && <p className="gm-hint">{T.none}</p>}
      {list.map(({ c, people }) => {
        const open = !!w || opened.has(c.id)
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
                {people.map((p) => {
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

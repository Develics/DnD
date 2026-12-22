// Сюжет світу з озвучкою: кнопка «Слухати історію», плеєр унизу вікна, підсвічений абзац і ▶ біля кожного розділу.
// Файли: src/assets/voice/. marks — на якій секунді починається кожен рядок сюжету (по порядку, разом із заголовками «## »).
// Щоб додати українську озвучку, поклади файл поруч і допиши рядок uk у VOICE зі своїми marks.
import { useEffect, useRef, useState } from 'react'
import ruSrc from './assets/voice/nine-suns-ru.mp3?url'
import './storyvoice.css'

const VOICE = {
  ru: {
    src: ruSrc,
    dur: 801.6,
    marks: [0, 4.2, 40.2, 86.2, 120.7, 124.8, 165.6, 199.7, 204.5, 254.7, 291.7, 296.9, 347.6, 385.8, 444.5, 448.5, 485.1, 528.4, 573, 616.3, 678.1, 682.3, 726.1, 780.6],
  },
}
const T = {
  uk: { listen: 'Слухати історію', go: 'Продовжити', pause: 'Пауза', play: 'Слухати', note: 'Озвучка російською', chap: 'Слухати розділ', back: 'Назад на 10 секунд', fwd: 'Вперед на 10 секунд', seek: 'Час', rate: 'Швидкість', again: 'Спочатку', fail: 'Не вдалося завантажити озвучку' },
  ru: { listen: 'Слушать историю', go: 'Продолжить', pause: 'Пауза', play: 'Слушать', note: '', chap: 'Слушать главу', back: 'Назад на 10 секунд', fwd: 'Вперёд на 10 секунд', seek: 'Время', rate: 'Скорость', again: 'Сначала', fail: 'Не удалось загрузить озвучку' },
}
const RATES = [1, 1.25, 1.5, 0.85]
const KEY = 'dnd-story-voice'
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const saved = () => {
  try {
    const d = JSON.parse(localStorage.getItem(KEY))
    return { t: d?.t > 0 ? d.t : 0, r: RATES.includes(d?.r) ? d.r : 1 }
  } catch {
    return { t: 0, r: 1 }
  }
}
const save = (t, r) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ t, r }))
  } catch {
    // не страшно: просто не запам’ятається
  }
}
const Icon = ({ on }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">{on ? <path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z" /> : <path d="M7 3.5 20.5 12 7 20.5z" />}</svg>
)

export default function StoryVoice({ lines, title, l }) {
  const v = VOICE[l] ?? VOICE.ru
  const tx = T[l]
  const ref = useRef(null)
  const rows = useRef([])
  const [first] = useState(saved)
  const [time, setTime] = useState(first.t < v.dur - 3 ? first.t : 0)
  const [rate, setRate] = useState(first.r)
  const [on, setOn] = useState(false) // звучить
  const [open, setOpen] = useState(false) // плеєр уже показано
  const [bad, setBad] = useState(false)
  const now = open ? v.marks.findLastIndex((m) => m <= time + 0.05) : -1
  const seen = useRef(-1)

  // Сторінка їде за голосом, лише поки людина сама дивиться на абзац, що звучить
  useEffect(() => {
    const was = rows.current[seen.current]
    const el = rows.current[now]
    const jumped = Math.abs(now - seen.current) !== 1
    seen.current = now
    if (!el || !on || jumped) return
    const box = el.closest('.w-scroll')?.getBoundingClientRect()
    const r = was?.getBoundingClientRect()
    if (!box || !r || r.bottom < box.top || r.top > box.bottom) return
    el.scrollIntoView({ block: el.offsetHeight > box.height * 0.55 ? 'start' : 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [now, on])

  const seek = (t) => {
    const a = ref.current
    const to = Math.min(Math.max(t, 0), v.dur - 0.3)
    a.currentTime = to
    setTime(to)
    save(to, rate)
  }
  const play = (t) => {
    const a = ref.current
    setOpen(true)
    setBad(false)
    a.playbackRate = rate
    if (Math.abs(a.currentTime - t) > 0.3) seek(t)
    a.play().catch((e) => e.name !== 'AbortError' && setBad(true))
  }
  const toggle = () => (on ? ref.current.pause() : play(time))
  const speed = () => {
    const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length]
    setRate(r)
    ref.current.playbackRate = r
    save(time, r)
  }
  const onTime = (e) => {
    const t = e.currentTarget.currentTime
    if (!open || e.currentTarget.seeking) return
    setTime(t)
    save(t, rate)
  }
  const chapEnd = (i) => {
    const n = lines.findIndex((p, k) => k > i && p.startsWith('## '))
    return n < 0 ? lines.length : n
  }

  return (
    <div className={`w-story sv${open ? ' sv-open' : ''}`}>
      <audio ref={ref} src={v.src} preload="none" onPlay={() => setOn(true)} onPause={() => setOn(false)} onTimeUpdate={onTime} onError={() => setBad(true)}
        onEnded={() => {
          setOn(false)
          setTime(0)
          save(0, rate)
        }}
      />
      <h2 className="w-h">{title}</h2>
      <div className="sv-top">
        <button className={`sv-main${on ? ' on' : ''}`} onClick={toggle}>
          <i><Icon on={on} /></i>
          <span>
            <b>{on ? tx.pause : time > 1 ? tx.go : tx.listen}</b>
            <small>{time > 1 ? `${mmss(time)} / ${mmss(v.dur)}` : mmss(v.dur)}</small>
          </span>
          <span className="sv-wave" aria-hidden="true"><u /><u /><u /><u /><u /></span>
        </button>
        {!VOICE[l] && <small className="sv-note">{tx.note}</small>}
        {bad && <small className="sv-note" role="alert">{tx.fail}</small>}
      </div>

      {lines.map((p, i) => {
        const set = (el) => {
          rows.current[i] = el
        }
        if (!p.startsWith('## ')) return <p key={i} ref={set} className={i === now ? 'sv-now' : undefined}>{p}</p>
        const here = on && now >= i && now < chapEnd(i)
        const name = p.slice(3)
        return (
          <h4 key={i} ref={set} className={`w-chap${i === now ? ' sv-now' : ''}`}>
            {name}
            <button className="sv-chap" onClick={() => (here ? ref.current.pause() : play(v.marks[i]))} aria-label={`${here ? tx.pause : tx.chap}: ${name}`} title={here ? tx.pause : tx.chap}>
              <Icon on={here} />
            </button>
          </h4>
        )
      })}

      {open && (
        <div className="sv-bar" role="group" aria-label={tx.listen}>
          <button className="sv-play" onClick={toggle} aria-label={on ? tx.pause : tx.play} title={on ? tx.pause : tx.play}><Icon on={on} /></button>
          <button onClick={() => seek(time - 10)} aria-label={tx.back} title={tx.back}>−10</button>
          <button onClick={() => seek(time + 10)} aria-label={tx.fwd} title={tx.fwd}>+10</button>
          <span className="sv-line">
            <input type="range" min="0" max={v.dur} step="1" value={time} onChange={(e) => seek(+e.target.value)} style={{ '--p': `${(time / v.dur) * 100}%` }} aria-label={tx.seek} aria-valuetext={mmss(time)} />
            {lines.map((p, i) => i > 0 && p.startsWith('## ') && <i key={i} style={{ left: `${(v.marks[i] / v.dur) * 100}%` }} />)}
          </span>
          <time>{mmss(time)}</time>
          <button onClick={speed} aria-label={`${tx.rate}: ${rate}×`} title={tx.rate}>{rate}×</button>
        </div>
      )}
    </div>
  )
}

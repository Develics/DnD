// Музика «Майстра гри»: вбудовані мелодії, свій плейлист за посиланнями й трансляція для гравців онлайн-кімнати.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { musicFiles } from './gmShared'
import { cleanTrack, createLinkPlayer, fetchTitle, nameOf, parseLink } from './linkPlayer'
import './gmmusic.css'

const KEY = 'dnd-gm-playlist'
const PKEY = 'dnd-gm-pvol'
const MAX = 100
const T = {
  uk: {
    ph: 'Посилання: YouTube, плейлист, SoundCloud, mp3', add: 'Додати', list: 'Плейлист', empty: 'Встав посилання — і трек з’явиться тут.', del: 'Прибрати', up: 'Вище', prev: 'Попередній', next: 'Наступний', play: 'Грати', pause: 'Пауза', stop: 'Стоп', volume: 'Гучність', seek: 'Перемотка',
    modes: { all: 'По колу весь плейлист', one: 'По колу один трек', mix: 'Навмання' }, share: 'Для всіх гравців', shareOn: (n) => (n ? `Чують гравці: ${n}` : 'Кімната відкрита, гравців ще немає'), shareNo: 'Щоб чули всі, відкрий онлайн-кімнату', open: 'Відкрити', idle: 'Тиша', loading: 'Вантажу…', kinds: { yt: 'YouTube', ytl: 'Плейлист YouTube', sc: 'SoundCloud', file: 'Файл' },
    why: { bad: 'Не впізнаю це посилання. Підійдуть YouTube, SoundCloud або пряме посилання на mp3.', spotify: 'Spotify, Deezer та Apple Music не віддають музику іншим сайтам. Знайди той самий трек на YouTube.', private: 'Цей плейлист приватний або автоматичний. Відкрий доступ «За посиланням».', full: 'У плейлисті вже 100 треків.', twice: 'Цей трек уже є в плейлисті.' },
    err: { embed: 'Автор відео заборонив вмикати його на інших сайтах', gone: 'Трек видалено або він приватний', file: 'Файл не відкрився', yt: 'YouTube не зміг увімкнути відео', net: 'Немає зв’язку з програвачем' }, skip: 'перемикаю далі', min: 'Згорнути', max: 'Розгорнути', from: 'Музика Майстра', unlock: 'Увімкнути музику Майстра', mute: 'Без звуку', unmute: 'Зі звуком', tap: 'Натисни, щоб почати',
  },
  ru: {
    ph: 'Ссылка: YouTube, плейлист, SoundCloud, mp3', add: 'Добавить', list: 'Плейлист', empty: 'Вставь ссылку — и трек появится здесь.', del: 'Убрать', up: 'Выше', prev: 'Предыдущий', next: 'Следующий', play: 'Играть', pause: 'Пауза', stop: 'Стоп', volume: 'Громкость', seek: 'Перемотка',
    modes: { all: 'По кругу весь плейлист', one: 'По кругу один трек', mix: 'Вперемешку' }, share: 'Для всех игроков', shareOn: (n) => (n ? `Слышат игроки: ${n}` : 'Комната открыта, игроков ещё нет'), shareNo: 'Чтобы слышали все, открой онлайн-комнату', open: 'Открыть', idle: 'Тишина', loading: 'Загружаю…', kinds: { yt: 'YouTube', ytl: 'Плейлист YouTube', sc: 'SoundCloud', file: 'Файл' },
    why: { bad: 'Не узнаю эту ссылку. Подойдут YouTube, SoundCloud или прямая ссылка на mp3.', spotify: 'Spotify, Deezer и Apple Music не отдают музыку другим сайтам. Найди тот же трек на YouTube.', private: 'Этот плейлист приватный или автоматический. Открой доступ «По ссылке».', full: 'В плейлисте уже 100 треков.', twice: 'Этот трек уже есть в плейлисте.' },
    err: { embed: 'Автор видео запретил включать его на других сайтах', gone: 'Трек удалён или он приватный', file: 'Файл не открылся', yt: 'YouTube не смог включить видео', net: 'Нет связи с проигрывателем' }, skip: 'переключаю дальше', min: 'Свернуть', max: 'Развернуть', from: 'Музыка Мастера', unlock: 'Включить музыку Мастера', mute: 'Без звука', unmute: 'Со звуком', tap: 'Нажми, чтобы начать',
  },
}
const ICON = { yt: '▶', ytl: '≡', sc: '☁', file: '♪', amb: '♫' }
const AMB_ICON = [['forest', '🌲'], ['battle', '⚔️'], ['tavern', '🍺'], ['city', '🏘️']]
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const same = (a, b) => a && b && a.ty === b.ty && a.s === b.s

const read = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d
  } catch {
    return d
  }
}
const write = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    // не страшно: просто не запам’ятається
  }
}
const readSet = () => {
  const d = read(KEY, {})
  const list = (Array.isArray(d.list) ? d.list : []).map((x) => ({ ...cleanTrack(x), n: typeof x?.n === 'string' ? x.n.slice(0, 120) : '' })).filter((x) => x.ty).slice(0, MAX)
  return { list, vol: Number.isFinite(d.vol) ? Math.min(1, Math.max(0, d.vol)) : 0.6, mode: ['all', 'one', 'mix'].includes(d.mode) ? d.mode : 'all', share: d.share !== false }
}

// ───────────── Майстер ─────────────
export function useGmMusic() {
  const [set, setSet] = useState(readSet) // { list, vol, mode, share } — запам’ятовується
  const [cur, setCur] = useState(null) // трек, що грає
  const [st, setSt] = useState('stop') // stop | load | play | pause
  const [err, setErr] = useState('')
  const [blocked, setBlocked] = useState(false)
  const [rev, setRev] = useState(0) // кожна зміна, про яку мають дізнатися гравці
  const host = useRef(null)
  const eng = useRef(null)
  const live = useRef({})
  useEffect(() => {
    live.current = { set, cur, st }
  })
  useEffect(() => write(KEY, set), [set])
  const patch = useCallback((p) => setSet((s) => ({ ...s, ...p })), [])
  const bump = useCallback(() => setRev((r) => r + 1), [])

  const playTrack = useCallback((tr) => {
    setErr('')
    setBlocked(false)
    setCur(tr)
    setSt('load')
    eng.current.load(tr)
    setRev((r) => r + 1)
  }, [])
  const stop = useCallback(() => {
    eng.current?.stop()
    setCur(null)
    setSt('stop')
    setErr('')
    setBlocked(false)
    setRev((r) => r + 1)
  }, [])
  // наступний чи попередній трек плейлиста; auto — попередній дограв сам
  const step = useCallback(
    (d, auto) => {
      const { set: s, cur: c } = live.current
      if (!auto && eng.current.step(d)) return bump()
      const L = s.list
      if (auto && s.mode === 'one' && c) return playTrack({ ...c })
      if (!L.length) return stop()
      const i = L.findIndex((x) => same(x, c))
      if (s.mode === 'mix' && L.length > 1) {
        let k = i
        while (k === i) k = Math.floor(Math.random() * L.length)
        return playTrack(L[k])
      }
      return playTrack(L[(i + d + L.length) % L.length])
    },
    [bump, playTrack, stop]
  )

  useEffect(() => {
    let skip = 0
    eng.current = createLinkPlayer(host.current, musicFiles, {
      onState: (s) => {
        const was = live.current.st
        setSt(s)
        if (s === 'play') setBlocked(false)
        // пауза чи пуск просто у вікні YouTube теж мають дійти до гравців
        if (s !== 'load' && was !== s) setRev((r) => r + 1)
      },
      onEnd: () => step(1, true),
      onBlocked: () => setBlocked(true),
      onTitle: (n) => {
        const c = live.current.cur
        if (!c || c.ty === 'ytl') return setCur((x) => x && { ...x, now: n })
        setSet((s) => ({ ...s, list: s.list.map((x) => (same(x, c) && !x.n ? { ...x, n } : x)) }))
        setCur((x) => x && { ...x, n: x.n || n })
      },
      onError: (e) => {
        setErr(e)
        setSt('pause')
        clearTimeout(skip)
        if (live.current.set.list.length > 1 && live.current.set.mode !== 'one') skip = setTimeout(() => step(1, true), 3000)
      },
    })
    eng.current.setVolume(live.current.set?.vol ?? 0.6)
    return () => {
      clearTimeout(skip)
      eng.current.destroy()
    }
  }, [step])

  const add = useCallback(
    (raw) => {
      const r = parseLink(raw)
      if (!r.track) return r.why
      const L = live.current.set.list
      if (L.length >= MAX) return 'full'
      if (L.some((x) => same(x, r.track))) return 'twice'
      patch({ list: [...L, { ...r.track, n: nameOf(r.track) }] })
      fetchTitle(r.track).then((n) => n && setSet((s) => ({ ...s, list: s.list.map((x) => (same(x, r.track) ? { ...x, n } : x)) })))
      return ''
    },
    [patch]
  )
  const toggle = useCallback(() => {
    const { cur: c, st: s, set: q } = live.current
    if (!c) return q.list.length ? playTrack(q.list[0]) : undefined
    if (s === 'play') eng.current.pause()
    else eng.current.play()
  }, [playTrack])

  // що саме отримують гравці
  const get = useCallback(() => {
    const { set: s, cur: c, st: x } = live.current
    if (!s.share || !c) return { tr: null }
    const p = eng.current.time()
    return { tr: { ty: c.ty, s: c.s, ...(c.v ? { v: c.v } : {}) }, n: (c.now || c.n || '').slice(0, 120), on: x === 'play' || x === 'load', pos: Math.round(p.t * 10) / 10, li: p.li }
  }, [])
  const shared = set.share && !!cur
  const net = useMemo(() => ({ rev: `${rev}-${shared}`, get }), [rev, shared, get])

  return {
    ...set, cur, st, err, blocked, host, net, add, stop, toggle, step, playTrack,
    time: () => eng.current?.time() || { t: 0, d: 0, li: 0 },
    seek: (s) => {
      eng.current.seek(s)
      setTimeout(bump, 250)
    },
    del: (tr) => patch({ list: set.list.filter((x) => !same(x, tr)) }),
    up: (i) => patch({ list: set.list.map((x, k) => (k === i - 1 ? set.list[i] : k === i ? set.list[i - 1] : x)) }),
    setVol: (v) => {
      eng.current.setVolume(v)
      patch({ vol: v })
    },
    setMode: (m) => patch({ mode: m }),
    setShare: (v) => patch({ share: v }),
  }
}

const titleOf = (tr, t, gm) => (tr.ty === 'amb' ? gm.tracks[tr.s] : tr.n || `${t.kinds[tr.ty]} · ${tr.ty === 'file' ? new URL(tr.s).hostname : tr.s.replace(/^https:\/\/(www\.)?/, '')}`)

// Смужка часу з перемоткою
function Progress({ mu, t }) {
  const [p, setP] = useState({ t: 0, d: 0 })
  const [drag, setDrag] = useState(null)
  useEffect(() => {
    const id = setInterval(() => setP(mu.time()), 500)
    return () => clearInterval(id)
  }, [mu])
  if (!p.d) return null
  const v = drag ?? p.t
  return (
    <div className="gm-mu-time">
      <span>{clock(v)}</span>
      <input
        type="range" min="0" max={Math.ceil(p.d)} step="1" value={Math.min(v, p.d)} aria-label={t.seek}
        onChange={(e) => setDrag(Number(e.target.value))}
        onPointerUp={() => {
          if (drag != null) mu.seek(drag)
          setP((o) => ({ ...o, t: drag ?? o.t }))
          setDrag(null)
        }}
        onKeyUp={() => {
          if (drag != null) mu.seek(drag)
          setDrag(null)
        }}
      />
      <span>{clock(p.d)}</span>
    </div>
  )
}

export function MusicPanel({ mu, l, t: gm, room, online, onRoom }) {
  const t = T[l]
  const [link, setLink] = useState('')
  const [why, setWhy] = useState('')
  const { cur, st } = mu
  const submit = (e) => {
    e.preventDefault()
    // можна вставити одразу кілька посилань
    const parts = link.split(/[\s,]+/).filter(Boolean)
    let bad = ''
    for (const x of parts) bad = mu.add(x) || bad
    setWhy(bad === 'empty' ? '' : bad)
    if (!bad) setLink('')
  }
  const mode = { all: ['🔁', 'one'], one: ['🔂', 'mix'], mix: ['🔀', 'all'] }[mu.mode]
  return (
    <div className="gm-music">
      <div className="gm-tracks">
        {AMB_ICON.map(([kind, emoji]) => {
          const on = cur?.ty === 'amb' && cur.s === kind
          return (
            <button key={kind} className={on ? 'on' : ''} onClick={() => (on ? mu.stop() : mu.playTrack({ ty: 'amb', s: kind }))} aria-pressed={on} title={gm.tracks[kind]}>
              <span>{emoji}</span>
              <small>{gm.tracks[kind]}</small>
              {on && <i className="gm-eq" aria-hidden="true"><b /><b /><b /><b /></i>}
            </button>
          )
        })}
      </div>

      <form className="gm-mu-add" onSubmit={submit}>
        <input type="text" inputMode="url" value={link} placeholder={t.ph} aria-label={t.ph} onChange={(e) => { setLink(e.target.value); setWhy('') }} />
        <button className="gm-btn" type="submit" disabled={!link.trim()}>{t.add}</button>
      </form>
      {why && <p className="gm-mu-err" role="alert">{t.why[why] || t.why.bad}</p>}

      <ul className="gm-mu-list" aria-label={t.list}>
        {mu.list.length === 0 && <li className="none">{t.empty}</li>}
        {mu.list.map((x, i) => {
          const on = same(x, cur)
          return (
            <li key={`${x.ty}-${x.s}`} className={on ? 'on' : ''}>
              <button className="gm-mu-row" onClick={() => (on ? mu.toggle() : mu.playTrack(x))} title={titleOf(x, t, gm)}>
                <i className={`gm-mu-k ${x.ty}`} title={t.kinds[x.ty]}>{ICON[x.ty]}</i>
                <span>{titleOf(x, t, gm)}</span>
                {on && st === 'play' && <em className="gm-eq" aria-hidden="true"><b /><b /><b /><b /></em>}
              </button>
              {i > 0 && <button className="gm-mu-b" onClick={() => mu.up(i)} aria-label={t.up} title={t.up}>↑</button>}
              <button className="gm-mu-b" onClick={() => mu.del(x)} aria-label={`${t.del}: ${titleOf(x, t, gm)}`} title={t.del}>✕</button>
            </li>
          )
        })}
      </ul>

      <div className="gm-mu-ctl">
        <button onClick={() => mu.step(-1)} disabled={!mu.list.length} aria-label={t.prev} title={t.prev}>⏮</button>
        <button className="big" onClick={mu.toggle} disabled={!cur && !mu.list.length} aria-label={st === 'play' ? t.pause : t.play} title={st === 'play' ? t.pause : t.play}>{st === 'play' ? '❚❚' : '▶'}</button>
        <button onClick={() => mu.step(1)} disabled={!mu.list.length} aria-label={t.next} title={t.next}>⏭</button>
        <button onClick={mu.stop} disabled={!cur} aria-label={t.stop} title={t.stop}>■</button>
        <button onClick={() => mu.setMode(mode[1])} aria-label={t.modes[mu.mode]} title={t.modes[mu.mode]}>{mode[0]}</button>
        <input type="range" min="0" max="1" step="0.05" value={mu.vol} aria-label={t.volume} title={t.volume} onChange={(e) => mu.setVol(Number(e.target.value))} />
      </div>
      <Progress mu={mu} t={t} />

      <div className={`gm-mu-share${mu.share && room ? ' on' : ''}`}>
        <label className="gm-check">
          <input type="checkbox" checked={mu.share} onChange={(e) => mu.setShare(e.target.checked)} /> 🌐 {t.share}
        </label>
        {mu.share && (room ? <small>{t.shareOn(online)}</small> : <small>{t.shareNo} <button onClick={onRoom}>{t.open}</button></small>)}
      </div>
      <p className="gm-now" aria-live="polite">{mu.err ? `⚠ ${t.err[mu.err]}` : cur ? `${ICON[cur.ty]} ${cur.now || titleOf(cur, t, gm)}${st === 'load' ? ` · ${t.loading}` : ''}` : t.idle}</p>
    </div>
  )
}

// Плаваюче віконце з відео: YouTube і SoundCloud вимагають, щоб програвач було видно. Можна згорнути до мініатюри.
export function MusicDock({ hostRef, tr, l, label, children }) {
  const t = T[l]
  const [min, setMin] = useState(true) // спершу мініатюра: карта важливіша
  const show = !!tr && tr.ty !== 'amb' && tr.ty !== 'file'
  return (
    <div className={`gm-mu-dock${show ? ' show' : ''}${min ? ' min' : ''}${children ? ' with' : ''}`} aria-hidden={!show && !children}>
      <div className="gm-mu-video" ref={hostRef} />
      <div className="gm-mu-cap">
        <span>{label}</span>
        {show && <button onClick={() => setMin((v) => !v)} aria-label={min ? t.max : t.min} title={min ? t.max : t.min}>{min ? '▴' : '▾'}</button>}
      </div>
      {children}
    </div>
  )
}

// ───────────── Гравець ─────────────
// msg — останнє повідомлення Майстра: { tr, n, on, pos, li, at } (at — коли воно прийшло)
export function GuestMusic({ msg, l, gm }) {
  const t = T[l]
  const [vol, setVol] = useState(() => Math.min(1, Math.max(0, Number(read(PKEY, 0.6)) || 0)))
  const [quiet, setQuiet] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [err, setErr] = useState('')
  const [st, setSt] = useState('stop')
  const host = useRef(null)
  const eng = useRef(null)
  const now = useRef({ tr: null, on: false })
  const tr = useMemo(() => cleanTrack(msg?.tr), [msg])

  useEffect(() => {
    eng.current = createLinkPlayer(host.current, musicFiles, {
      onState: (s) => {
        setSt(s)
        if (s === 'play') setBlocked(false)
      },
      onEnd: () => {},
      onTitle: () => {},
      onBlocked: () => setBlocked(true),
      onError: setErr,
    })
    return () => eng.current.destroy()
  }, [])
  useEffect(() => {
    write(PKEY, vol)
    eng.current.setVolume(quiet ? 0 : vol)
  }, [vol, quiet])

  const where = useCallback(() => (Number(msg?.pos) || 0) + (msg?.on ? (Date.now() - msg.at) / 1000 : 0), [msg])
  useEffect(() => {
    if (!msg) return
    const E = eng.current
    const N = now.current
    if (!tr) {
      if (N.tr) E.stop()
      now.current = { tr: null, on: false }
      return
    }
    const on = !!msg.on
    const li = Math.max(0, Math.min(500, msg.li | 0))
    if (!same(tr, N.tr) || (tr.ty === 'ytl' && li !== E.time().li && st !== 'load')) {
      E.setVolume(quiet ? 0 : vol)
      E.load(tr, { pos: where(), li, play: on })
    } else {
      if (on !== N.on) (on ? E.play : E.pause)()
      const p = E.time()
      if (tr.ty !== 'amb' && (p.d || p.t) && Math.abs(p.t - where()) > 3) E.seek(where())
    }
    now.current = { tr, on }
    // реагуємо саме на нові повідомлення, а не на власну гучність
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msg])

  const unlock = () => {
    setBlocked(false)
    setErr('')
    eng.current.load(tr, { pos: where(), li: msg.li | 0, play: true })
  }
  const name = tr ? (tr.ty === 'amb' ? gm.tracks[tr.s] : (typeof msg.n === 'string' && msg.n.slice(0, 120)) || t.kinds[tr.ty]) : ''
  return (
    <MusicDock hostRef={host} tr={tr} l={l} label={tr ? `${ICON[tr.ty]} ${name}` : ''}>
      {tr && (
        <div className="gm-mu-guest">
          {blocked && msg.on && (
            <button className="gm-btn gold" onClick={unlock}>🔊 {t.unlock}</button>
          )}
          {err && <p className="gm-mu-err">{t.err[err]}</p>}
          <div className="gm-mu-gv">
            <button onClick={() => setQuiet((v) => !v)} aria-pressed={quiet} aria-label={quiet ? t.unmute : t.mute} title={quiet ? t.unmute : t.mute}>{quiet || !vol ? '🔇' : '🔊'}</button>
            <input type="range" min="0" max="1" step="0.05" value={vol} aria-label={t.volume} onChange={(e) => { setVol(Number(e.target.value)); setQuiet(false) }} />
            <small>{msg.on ? t.from : t.pause}</small>
          </div>
        </div>
      )}
    </MusicDock>
  )
}

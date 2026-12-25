// Онлайн-кімната, сторона Майстра: хто підключився, хто яким персонажем керує, розсилка карти гравцям.
import { useCallback, useEffect, useRef, useState } from 'react'
import { MAX_PLAYERS, cleanName, hostRoom, newCode, roomLink, validCode } from './gmNet'

const KEY = 'dnd-gm-room'
const remembered = () => {
  try {
    const c = localStorage.getItem(KEY)
    return validCode(c) ? c : null
  } catch {
    return null
  }
}
const remember = (c) => {
  try {
    localStorage.setItem(KEY, c)
  } catch {
    // не страшно: наступного разу буде новий код
  }
}

// Лише те, що гравцям потрібно знати про шар (без прихованих і службових полів)
const pub = (L) => ({ uid: L.uid, kind: L.kind, ref: L.ref, x: L.x, y: L.y, size: L.size, n: L.n, color: L.color, name: L.name, opacity: L.opacity, icon: L.icon, locked: L.locked })

// scene, world — поточна карта Майстра; cfg — вигляд (сітка, підписи…); netLib — картинки «своїх» персонажів і монстрів;
// isChar(ref) — чи існує такий персонаж; onMove(гравець, {world, ref, x, y}) — Майстер застосовує хід.
// strokes, dkey — малюнки олівця на поточній карті; onDraw / onUndraw — гравець намалював або стер свою лінію.
// music — { rev, get() }: що зараз грає в Майстра; rev змінюється, коли гравцям треба про це сказати.
export function useRoomHost({ scene, world, cfg, netLib, isChar, onMove, strokes, dkey, onDraw, onUndraw, music }) {
  const [room, setRoom] = useState(null) // null або { code, status: 'starting' | 'open' | 'error', err }
  const [players, setPlayers] = useState([]) // [{ pid, name, ref, online }]
  const R = useRef({ host: null, pl: new Map(), ver: 0, lib: null, draw: { k: '', list: [], v: 0 } })
  const live = useRef(null)
  useEffect(() => {
    live.current = { scene, world, cfg, netLib, isChar, onMove, onDraw, onUndraw, players, music }
  })

  const sync = useCallback(() => setPlayers([...R.current.pl.values()].map(({ pid, name, ref, online }) => ({ pid, name, ref, online }))), [])

  // малюнки цілком: новому гравцеві або тому, хто пропустив зміну
  const pushDraw = useCallback((pl) => {
    const D = R.current.draw
    if (!pl.conn?.open || pl.dv === D.v) return
    pl.dv = D.v
    pl.conn.send({ t: 'draw', k: D.k, v: D.v, full: D.list })
  }, [])

  const pushMusic = useCallback((pl) => {
    if (pl.conn?.open) pl.conn.send({ t: 'music', ...(live.current.music?.get() || { tr: null }) })
  }, [])
  // нова пісня, пауза чи перемотка — одразу; решту часу раз на 12 с звіряємо місце, щоб усі чули те саме
  const rev = music?.rev
  useEffect(() => {
    if (room?.status !== 'open') return
    const all = () => R.current.pl.forEach((pl) => pl.online && pushMusic(pl))
    all()
    const id = setInterval(all, 12000)
    return () => clearInterval(id)
  }, [room?.status, rev, pushMusic])

  const push = useCallback((pl) => {
    const L = live.current
    if (!L || !pl.conn?.open) return
    const msg = {
      t: 'state',
      world: L.world,
      loc: L.scene.loc,
      cfg: L.cfg,
      layers: L.scene.layers.filter((x) => !x.hidden).map(pub),
      roster: [...R.current.pl.values()].map(({ pid, name, ref, online }) => ({ pid, name, ref, online })),
      lv: R.current.ver,
      dv: R.current.draw.v,
    }
    const lib = pl.lv !== R.current.ver
    pl.lv = R.current.ver
    // програма 1.0.0 чекає на картинки разом із картою; новим гравцям карта йде одразу, а картинки слідом
    if (lib && !pl.v2) msg.lib = L.netLib
    try {
      pl.conn.send(msg)
      if (lib && pl.v2) pl.conn.send({ t: 'lib', lv: pl.lv, lib: L.netLib })
    } catch {
      // зв’язок урвався, гравець повернеться сам
    }
  }, [])
  const pushAll = useCallback(() => R.current.pl.forEach((pl) => pl.online && push(pl)), [push])

  // нова версія карти, зображень чи складу гравців — розсилаємо всім (з невеликою паузою, щоб не засипати під час перетягування)
  useEffect(() => {
    if (room?.status !== 'open') return
    if (R.current.lib !== netLib) {
      R.current.lib = netLib
      R.current.ver++
    }
    const id = setTimeout(pushAll, 40)
    return () => clearTimeout(id)
  }, [room?.status, scene, world, cfg, netLib, players, pushAll])

  // олівець: розсилаємо лише зміни (додані й стерті лінії), а після зміни карти — усе заново
  useEffect(() => {
    const D = R.current.draw
    if (D.list === strokes && D.k === dkey) return
    const had = new Set(D.list.map((s) => s.id))
    const has = new Set(strokes.map((s) => s.id))
    const msg = { t: 'draw', k: dkey, v: D.v + 1, from: D.v, add: strokes.filter((s) => !had.has(s.id)), del: D.list.filter((s) => !has.has(s.id)).map((s) => s.id) }
    R.current.draw = { k: dkey, list: strokes, v: D.v + 1 }
    R.current.pl.forEach((pl) => {
      if (!pl.online || !pl.conn?.open) return
      if (D.k === dkey && pl.dv === D.v) {
        pl.dv = D.v + 1
        pl.conn.send(msg)
      } else pushDraw(pl)
    })
  }, [strokes, dkey, pushDraw])

  const onData = useCallback(
    (conn, d) => {
      const Rr = R.current
      if (!d || typeof d !== 'object') return
      if (d.t === 'hello') {
        const pid = typeof d.pid === 'string' && /^[a-z0-9]{8,40}$/.test(d.pid) ? d.pid : null
        if (!pid) return
        let pl = Rr.pl.get(pid)
        if (!pl) {
          if (Rr.pl.size >= MAX_PLAYERS) {
            try {
              conn.send({ t: 'full' })
              setTimeout(() => conn.close(), 400)
            } catch {
              // уже закрито
            }
            return
          }
          pl = { pid, name: '', ref: null, online: false, conn: null, page: '', v2: false, lv: -1, dv: -1, at: 0 }
          Rr.pl.set(pid, pl)
        }
        if (pl.conn && pl.conn !== conn) {
          try {
            pl.conn.close()
          } catch {
            // уже закрито
          }
        }
        // Та сама вкладка вітається ще раз (зв’язок моргнув): картинки в неї вже є, вистачить свіжої карти.
        // Стара програма вітається на кожен відгук Майстра, тож і їй усе спочатку шлемо не частіше, ніж раз на хвилину.
        const page = d.v === 2 && typeof d.sid === 'string' ? d.sid.split('.')[0] : ''
        const same = page ? pl.page === page : pl.online && pl.conn === conn && Date.now() - pl.at < 60000
        pl.conn = conn
        pl.online = true
        pl.v2 = d.v === 2
        pl.page = page
        if (!same) {
          pl.lv = -1
          pl.dv = -1
          pl.at = Date.now()
        }
        pl.name = cleanName(d.name, '?')
        conn.__pid = pid
        sync()
        push(pl)
        pushDraw(pl)
        pushMusic(pl)
        return
      }
      const pl = conn.__pid && Rr.pl.get(conn.__pid)
      if (!pl || pl.conn !== conn) return
      if (d.t === 'claim') {
        const ref = typeof d.ref === 'string' ? d.ref : null
        if (ref && !live.current.isChar(ref)) return
        const taken = ref && [...Rr.pl.values()].some((o) => o !== pl && o.ref === ref)
        if (!taken) pl.ref = ref
        sync()
        push(pl)
      } else if (d.t === 'move') live.current.onMove({ pid: pl.pid, name: pl.name, ref: pl.ref }, d)
      else if (d.t === 'draw') live.current.onDraw({ pid: pl.pid, name: pl.name }, d)
      else if (d.t === 'undraw') live.current.onUndraw({ pid: pl.pid, name: pl.name }, d)
      else if (d.t === 'redraw') {
        pl.dv = -1
        pushDraw(pl)
      } else if (d.t === 'relib') {
        pl.lv = -1
        push(pl)
      }
    },
    [push, pushDraw, pushMusic, sync]
  )

  const onConn = useCallback(
    (conn) => {
      conn.on('data', (d) => onData(conn, d))
      conn.on('close', () => {
        for (const pl of R.current.pl.values()) {
          if (pl.conn === conn) {
            pl.conn = null
            pl.online = false
          }
        }
        sync()
      })
      conn.on('error', () => {})
    },
    [onData, sync]
  )

  const stop = useCallback(() => {
    R.current.host?.close()
    R.current.host = null
    R.current.pl.clear()
    setPlayers([])
    setRoom(null)
  }, [])

  const start = useCallback(() => {
    R.current.host?.close()
    R.current.pl.clear()
    setPlayers([])
    const attempt = (code) => {
      R.current.host = hostRoom(code, {
        onConn,
        onState: (st, why) => {
          if (st === 'starting') setRoom({ code, status: 'starting' })
          else if (st === 'open') {
            remember(code)
            setRoom({ code, status: 'open' })
          } else setRoom({ code, status: 'error', err: why })
        },
      })
    }
    attempt(remembered() || newCode())
  }, [onConn])

  const assign = useCallback(
    (pid, ref) => {
      const pl = R.current.pl.get(pid)
      if (!pl) return
      for (const o of R.current.pl.values()) if (o !== pl && ref && o.ref === ref) o.ref = null
      pl.ref = ref || null
      sync()
    },
    [sync]
  )
  const kick = useCallback(
    (pid) => {
      const pl = R.current.pl.get(pid)
      if (!pl) return
      try {
        pl.conn?.send({ t: 'kick' })
        const c = pl.conn
        setTimeout(() => c?.close(), 300)
      } catch {
        // уже закрито
      }
      R.current.pl.delete(pid)
      sync()
    },
    [sync]
  )
  useEffect(() => () => R.current.host?.close(), [])

  return { room, players, start, stop, assign, kick, online: players.filter((p) => p.online).length }
}

// Вікно «Онлайн-кімната»
// sites — адреси сайту на вибір (лише в програмі): [{ name, url }]
export function NetModal({ t, l, room, players, chars, onStart, onStop, onAssign, onKick, copied, onCopy, sites }) {
  const n = t.online
  const [site, setSite] = useState(0)
  const link = room?.status === 'open' ? roomLink(room.code, sites?.[site]?.url) : ''
  const err = room?.status === 'error' ? (room.err === 'network' ? n.errNet : room.err === 'load' ? n.errLoad : n.errOther) : null
  return (
    <div className="gm-net">
      {!room && (
        <>
          <p>{n.intro}</p>
          <button className="gm-btn primary" onClick={onStart}>🌐 {n.create}</button>
        </>
      )}
      {room?.status === 'starting' && <p className="gm-net-wait" role="status">{n.starting}</p>}
      {err && (
        <>
          <p className="gm-net-err" role="alert">{err}</p>
          <button className="gm-btn primary" onClick={onStart}>{n.retry}</button>
        </>
      )}
      {room?.status === 'open' && (
        <>
          <div className="gm-net-l">{n.code}</div>
          <button className="gm-net-big" onClick={() => onCopy(room.code)} title={n.copy}>
            {room.code.slice(0, 4)} {room.code.slice(4)}
            <small>{copied === room.code ? n.copied : n.copy}</small>
          </button>
          <p className="gm-net-keep">{n.how}</p>
          <label className="gm-net-l" htmlFor="gm-net-link">{n.link}</label>
          {sites && (
            <span className="gm-net-sites" role="group" aria-label={n.link}>
              {sites.map((s, i) => (
                <button key={s.url} className="gm-obtn" aria-pressed={site === i} onClick={() => setSite(i)}>{s.name}</button>
              ))}
            </span>
          )}
          <div className="gm-net-link">
            <input id="gm-net-link" type="text" readOnly value={link} onFocus={(e) => e.target.select()} />
            <button className="gm-btn" onClick={() => onCopy(link)}>{copied === link ? n.copied : n.copy}</button>
          </div>
          <div className="gm-net-l">{n.players} · {players.filter((p) => p.online).length}/{players.length}</div>
          {players.length === 0 && <p className="gm-net-none">{n.none}</p>}
          <ul className="gm-net-list">
            {players.map((p) => (
              <li key={p.pid} className={p.online ? 'on' : ''}>
                <i className="gm-net-dot" title={p.online ? n.on : n.off} />
                <b>{p.name}</b>
                <select value={p.ref || ''} onChange={(e) => onAssign(p.pid, e.target.value)} aria-label={`${n.control}: ${p.name}`}>
                  <option value="">{n.nobody}</option>
                  {chars.map((c) => (
                    <option key={c.id} value={c.id}>{c[l].name}</option>
                  ))}
                </select>
                <button className="gm-net-x" onClick={() => onKick(p.pid)} title={n.kick} aria-label={`${n.kick}: ${p.name}`}>✕</button>
              </li>
            ))}
          </ul>
          <p className="gm-net-keep">{n.keep}</p>
          <button className="gm-btn danger" onClick={onStop}>{n.stop}</button>
        </>
      )}
    </div>
  )
}

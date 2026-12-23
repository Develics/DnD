// Вікно казино: п’ять ігор за одним столом. Вантажиться лише тоді, коли його відкривають.
import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useDialog } from './useDialog'
import { ModalTools } from './modalView'
import { reduced } from './fxKit'
import Die3D from './Die3D'
import { BetBar, Card, changeGold, Coin, CT, draw, GAMES, money, mult, Outcome, setMute, snd, useMute, usePurse } from './casinoKit'

let uid = 0
const outcome = (kind, n = 0, text = '') => ({ id: ++uid, kind, n, text })
const pay = (n) => changeGold(n)
// Виплата: золото повертається в гаманець, звук залежить від того, наскільки вдало
const settle = (setRes, bet, back, text = '') => {
  if (back > 0) pay(back)
  const kind = back > bet ? 'win' : back === bet ? 'back' : 'lose'
  if (kind === 'win') (back >= bet * 4 ? snd.big : snd.win)()
  else if (kind === 'lose') snd.lose()
  else snd.chip()
  setRes(kind === 'lose' && back > 0 ? { ...outcome('part', back, text) } : outcome(kind, kind === 'win' ? back - bet : back, text))
}
const wait = (ms) => new Promise((r) => setTimeout(r, reduced() ? Math.min(ms, 60) : ms))
// Щоб відкладені кроки не спрацьовували після закриття вікна
const useAlive = () => {
  const live = useRef(true)
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])
  return live
}

/* ==================== Колесо Фортуни ==================== */
const SEG = [8, 0, 1.5, 0, 2, 0, 1, 0, 4, 0, 0.5, 0, 'f', 0, 1.5, 0, 2, 0, 1, 0, 0.5, 0, 1, 0]
const SEG_C = { 0: ['#1b1230', '#231840'], 0.5: '#4a5470', 1: '#2f7d55', 1.5: '#1f7f8c', 2: '#2f5fb8', 4: '#7a3cc0', 8: '#d8922a', f: '#b8406a' }
const STEP = 360 / SEG.length
const polar = (a, r) => [Math.sin((a * Math.PI) / 180) * r, -Math.cos((a * Math.PI) / 180) * r]
const wedge = (i, r0, r1) => {
  const [a, b] = [i * STEP, (i + 1) * STEP]
  const p = [polar(a, r1), polar(b, r1), polar(b, r0), polar(a, r0)].map((x) => x.map((v) => v.toFixed(2)).join(' '))
  return `M${p[0]}A${r1} ${r1} 0 0 1 ${p[1]}L${p[2]}A${r0} ${r0} 0 0 0 ${p[3]}Z`
}
function Wheel({ l, bet, setBet, busy, setBusy }) {
  const t = CT[l]
  const [res, setRes] = useState(null)
  const [hit, setHit] = useState(null)
  const disc = useRef(null)
  const flap = useRef(null)
  const ang = useRef(0)
  const raf = useRef(0)
  const live = useAlive()
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const spin = (free) => {
    if (busy && !free) return
    if (!free) pay(-bet)
    setBusy(true)
    setRes(null)
    setHit(null)
    const i = Math.floor(Math.random() * SEG.length)
    const from = ang.current
    const off = (Math.random() - 0.5) * STEP * 0.78
    const to = from + 360 * 6 + ((((-(i + 0.5) * STEP - off - from) % 360) + 360) % 360)
    const T = reduced() ? 300 : 6400
    const t0 = performance.now()
    let peg = Math.floor(from / STEP)
    let kick = 0
    const end = () => {
      const v = SEG[i]
      setHit(i)
      if (v === 'f') {
        snd.win()
        setRes(outcome('note', 0, t.wheel.free))
        setTimeout(() => live.current && spin(true), 1100)
        return
      }
      settle(setRes, bet, Math.round(bet * v), mult(v))
      setBusy(false)
    }
    const step = (now) => {
      const k = Math.min(1, (now - t0) / T)
      // розгін короткий, гальмування довге; наприкінці колесо ледь перевалюється через кілочок
      const e = 1 - (1 - k) ** 3.6
      const a = from + (to - from) * e
      ang.current = a
      if (disc.current) disc.current.style.transform = `rotate(${a}deg)`
      const p = Math.floor(a / STEP)
      if (p !== peg) {
        peg = p
        kick = 1
        snd.tick()
      }
      kick *= 0.82
      const near = 1 - Math.min(1, (((-a % STEP) + STEP) % STEP) / (STEP * 0.3))
      if (flap.current) flap.current.style.transform = `rotate(${-Math.max(kick * 24, k > 0.7 ? near * 16 : 0)}deg)`
      if (k < 1) raf.current = requestAnimationFrame(step)
      else {
        if (flap.current) flap.current.style.transform = ''
        end()
      }
    }
    raf.current = requestAnimationFrame(step)
  }

  return (
    <>
      <div className="k-table k-felt-wine">
        <div className={`kw${busy ? ' run' : ''}${hit != null ? ' done' : ''}`}>
          <svg className="kw-svg" viewBox="-230 -230 460 460" role="img" aria-label={t.wheel.name}>
            <defs>
              <radialGradient id="kw-shade">
                <stop offset="0" stopColor="#fff" stopOpacity=".22" />
                <stop offset=".6" stopColor="#fff" stopOpacity="0" />
                <stop offset="1" stopColor="#000" stopOpacity=".42" />
              </radialGradient>
              <linearGradient id="kw-rim" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ffe9a8" />
                <stop offset=".45" stopColor="#b9801f" />
                <stop offset="1" stopColor="#5e3b0c" />
              </linearGradient>
              <radialGradient id="kw-hub" cx=".36" cy=".3">
                <stop offset="0" stopColor="#fff3c4" />
                <stop offset=".5" stopColor="#e0a53a" />
                <stop offset="1" stopColor="#6e460f" />
              </radialGradient>
            </defs>
            <circle r="222" fill="#2c170b" stroke="#120803" strokeWidth="3" />
            <circle r="214" fill="none" stroke="url(#kw-rim)" strokeWidth="15" />
            {Array.from({ length: 24 }, (_, i) => {
              const [x, y] = polar(i * 15 + 7.5, 214)
              return <circle key={i} className="kw-bulb" cx={x} cy={y} r="4.6" style={{ '--n': i }} />
            })}
            <g ref={disc} className="kw-disc">
              {SEG.map((v, i) => {
                const [x, y] = polar((i + 0.5) * STEP, 162)
                return (
                  <g key={i} className={hit === i ? 'kw-hit' : undefined}>
                    <path d={wedge(i, 44, 205)} fill={v === 0 ? SEG_C[0][((i - 1) / 2) % 2] : SEG_C[v]} stroke="#e7b85a" strokeOpacity=".55" strokeWidth="1.4" />
                    <text x={x} y={y} transform={`rotate(${(i + 0.5) * STEP} ${x} ${y})`} className={`kw-t${v === 8 || v === 4 ? ' big' : ''}`}>
                      {v === 'f' ? '↻' : v === 0 ? '·' : mult(v)}
                    </text>
                  </g>
                )
              })}
              <circle r="205" fill="url(#kw-shade)" pointerEvents="none" />
              {SEG.map((_, i) => {
                const [x, y] = polar(i * STEP, 200)
                return <circle key={i} cx={x} cy={y} r="4" fill="url(#kw-hub)" stroke="#4a2d08" strokeWidth=".8" />
              })}
              <circle r="45" fill="#1a0f08" stroke="url(#kw-rim)" strokeWidth="6" />
              {Array.from({ length: 9 }, (_, i) => (
                <path key={i} d="M-5 -14h10L0-33z" transform={`rotate(${i * 40})`} fill={i === 6 ? '#3a2510' : '#e8b650'} />
              ))}
              <circle r="15" fill="url(#kw-hub)" />
            </g>
            <g ref={flap} className="kw-flap">
              <path d="M-13-236h26l-4 24L0-184l-9-28z" fill="url(#kw-rim)" stroke="#3a2206" strokeWidth="1.6" strokeLinejoin="round" />
              <circle cy="-224" r="5.5" fill="#a5182b" stroke="#ffd9a0" strokeWidth="1.2" />
            </g>
          </svg>
        </div>
        <Outcome l={l} res={res} />
      </div>
      <BetBar l={l} bet={bet} setBet={setBet} lock={busy}>
        <button className="k-go" disabled={busy || !bet} onClick={() => spin(false)}>
          {t.wheel.go}
        </button>
      </BetBar>
    </>
  )
}

/* ==================== Вище чи нижче ==================== */
const EDGE = 0.97
const odds = (v) => {
  const up = (14 - v) / 12
  const f = (p) => (p > 0 ? Math.max(1, Math.round((EDGE / p) * 100) / 100) : 0)
  return { hi: f(up), lo: f(1 - up) }
}
function HiLo({ l, bet, setBet, busy, setBusy }) {
  const t = CT[l]
  const g = t.hilo
  const [cards, setCards] = useState([])
  const [pot, setPot] = useState(0)
  const [chain, setChain] = useState(0)
  const [res, setRes] = useState(null)
  const [hold, setHold] = useState(false) // поки карта летить
  const live = useAlive()
  const top = cards[cards.length - 1]
  const od = top ? odds(top.v) : { hi: 0, lo: 0 }

  const start = () => {
    pay(-bet)
    setBusy(true)
    setRes(null)
    setPot(bet)
    setChain(0)
    // перша карта не крайня: інакше вибору немає
    let c = draw()
    while (c.v < 4 || c.v > 12) c = draw()
    setCards([c])
    snd.card()
  }
  const guess = async (dir) => {
    if (hold) return
    setHold(true)
    const c = draw()
    snd.card()
    setCards((x) => [...x.slice(-5), c])
    await wait(720)
    if (!live.current) return
    setHold(false)
    if (c.v === top.v) {
      setRes(outcome('note', 0, g.tie))
      return
    }
    if (c.v > top.v === (dir === 'hi')) {
      snd.shine()
      setPot((p) => Math.round(p * od[dir]))
      setChain((n) => n + 1)
      setRes(null)
    } else {
      setPot(0)
      settle(setRes, bet, 0, g.wrong)
      setBusy(false)
    }
  }
  const take = () => {
    settle(setRes, bet, pot)
    setPot(0)
    setBusy(false)
  }

  return (
    <>
      <div className="k-table k-felt-blue">
        <div className="kh">
          <div className="kh-row">
            {cards.map((c, i) => (
              <div key={c.id} className={`kh-slot${i === cards.length - 1 ? ' cur' : ''}`}>
                <Card c={c} glow={i === cards.length - 1 && !busy && res?.kind === 'lose' ? 'bad' : ''} />
              </div>
            ))}
            {!cards.length && <span className="k-ghost" />}
          </div>
          <p className="kh-pot" aria-live="polite">
            {busy ? (
              <>
                {g.chain}: <b>{chain}</b> · {t.win}: <motion.b key={pot} className="gold" initial={{ scale: 1.5 }} animate={{ scale: 1 }}>{money(pot)}</motion.b> {t.gp}
              </>
            ) : (
              ' '
            )}
          </p>
        </div>
        <Outcome l={l} res={res} />
      </div>
      <BetBar l={l} bet={bet} setBet={setBet} lock={busy}>
        {busy ? (
          <>
            <button className="k-go up" disabled={hold || !od.hi} onClick={() => guess('hi')}>
              ▲ {g.hi} <small>{od.hi ? mult(od.hi) : '—'}</small>
            </button>
            <button className="k-go down" disabled={hold || !od.lo} onClick={() => guess('lo')}>
              ▼ {g.lo} <small>{od.lo ? mult(od.lo) : '—'}</small>
            </button>
            <button className="k-btn" disabled={hold || !chain} onClick={take}>
              {g.take}
            </button>
          </>
        ) : (
          <button className="k-go" disabled={!bet} onClick={start}>
            {g.go}
          </button>
        )}
      </BetBar>
    </>
  )
}

/* ==================== Блекджек ==================== */
const points = (cs) => {
  let s = cs.reduce((a, c) => a + (c.v === 14 ? 11 : Math.min(10, c.v)), 0)
  let aces = cs.filter((c) => c.v === 14).length
  while (s > 21 && aces--) s -= 10
  return s
}
const natural = (cs) => cs.length === 2 && points(cs) === 21
function Blackjack({ l, bet, setBet, busy, setBusy }) {
  const t = CT[l]
  const g = t.blackjack
  const purse = usePurse()
  const [me, setMe] = useState([])
  const [he, setHe] = useState([])
  const [stake, setStake] = useState(0)
  const [turn, setTurn] = useState('idle') // idle | deal | me | dealer
  const [res, setRes] = useState(null)
  const live = useAlive()
  const hidden = turn === 'deal' || turn === 'me'

  const finish = (mine, his, st) => {
    const a = points(mine)
    const b = points(his)
    if (a > 21) settle(setRes, st, 0, g.bust)
    else if (natural(mine) && !natural(his)) settle(setRes, st, Math.round(st * 2.5), g.bj)
    else if (natural(his) && !natural(mine)) settle(setRes, st, 0, g.lose)
    else if (b > 21) settle(setRes, st, st * 2, g.dbust)
    else if (a > b) settle(setRes, st, st * 2, g.won)
    else if (a < b) settle(setRes, st, 0, g.lose)
    else settle(setRes, st, st, g.push)
    setTurn('idle')
    setBusy(false)
  }
  const dealer = async (mine, his, st) => {
    setTurn('dealer')
    snd.card()
    await wait(700)
    let hand = his
    while (points(mine) <= 21 && !natural(mine) && points(hand) < 17) {
      if (!live.current) return
      hand = [...hand, draw()]
      snd.card()
      setHe(hand)
      await wait(760)
    }
    if (live.current) finish(mine, hand, st)
  }
  const deal = async () => {
    pay(-bet)
    setBusy(true)
    setRes(null)
    setStake(bet)
    const a = [draw(), draw()]
    const b = [draw(), draw()]
    setMe(a)
    setHe(b)
    setTurn('deal')
    ;[0, 0.13, 0.26, 0.39].forEach((x) => snd.card(x))
    await wait(1050)
    if (!live.current) return
    if (natural(a) || natural(b)) dealer(a, b, bet)
    else setTurn('me')
  }
  const hit = async (st = stake, last = false) => {
    const a = [...me, draw()]
    setMe(a)
    snd.card()
    if (points(a) > 21) {
      setTurn('dealer')
      await wait(620)
      if (live.current) finish(a, he, st)
    } else if (last || points(a) === 21) {
      setTurn('deal')
      await wait(620)
      if (live.current) dealer(a, he, st)
    }
  }
  const dbl = () => {
    pay(-stake)
    setStake(stake * 2)
    hit(stake * 2, true)
  }
  const row = (cs, who, hide) => (
    <div className="kb-hand">
      <span className="kb-who">
        {who}
        {cs.length > 0 && <b>{hide ? points([cs[0]]) : points(cs)}</b>}
      </span>
      <div className="kb-cards">
        {cs.length ? cs.map((c, i) => <Card key={c.id} c={c} i={i < 2 ? i * 2 : 0} hidden={hide && i === 1} />) : [0, 1].map((i) => <span key={i} className="k-ghost" />)}
      </div>
    </div>
  )

  return (
    <>
      <div className="k-table k-felt-green">
        <div className="kb">
          {row(he, g.dealer, hidden)}
          {row(me, g.you, false)}
        </div>
        <Outcome l={l} res={res} />
      </div>
      <BetBar l={l} bet={busy ? stake : bet} setBet={setBet} lock={busy}>
        {turn === 'me' ? (
          <>
            <button className="k-go" onClick={() => hit()}>
              {g.hit}
            </button>
            <button className="k-btn" onClick={() => dealer(me, he, stake)}>
              {g.stand}
            </button>
            {me.length === 2 && purse >= stake && (
              <button className="k-btn" onClick={dbl}>
                {g.dbl}
              </button>
            )}
          </>
        ) : (
          <button className="k-go" disabled={busy || !bet} onClick={deal}>
            {g.go}
          </button>
        )}
      </BetBar>
    </>
  )
}

/* ==================== Рулетка ==================== */
const NUMS = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
const colorOf = (i) => (i === 0 ? 'zero' : i % 2 ? 'red' : 'black')
const SECT = (Math.PI * 2) / NUMS.length
// Нерухома частина й барабан малюються один раз, далі лише обертаються
function rouletteArt(px) {
  const mk = () => {
    const c = document.createElement('canvas')
    c.width = c.height = px
    const x = c.getContext('2d')
    x.scale(px / 400, px / 400)
    x.translate(200, 200)
    return [c, x]
  }
  const [bowl, b] = mk()
  let g = b.createRadialGradient(-40, -60, 60, 0, 0, 198)
  g.addColorStop(0, '#8a4f22')
  g.addColorStop(0.72, '#5a2f12')
  g.addColorStop(0.94, '#3a1c09')
  g.addColorStop(1, '#1d0d04')
  b.fillStyle = g
  b.beginPath()
  b.arc(0, 0, 197, 0, 7)
  b.fill()
  for (let i = 0; i < 60; i++) {
    b.strokeStyle = `rgba(20,8,2,${0.06 + ((i * 7) % 5) * 0.02})`
    b.lineWidth = 1
    b.beginPath()
    b.arc(0, 0, 150 + i * 0.78, i * 1.7, i * 1.7 + 2.2)
    b.stroke()
  }
  const ring = (r, w, x = b) => {
    const m = x.createLinearGradient(-r, -r, r, r)
    m.addColorStop(0, '#fff0b8')
    m.addColorStop(0.4, '#c08a2a')
    m.addColorStop(0.62, '#7a4f12')
    m.addColorStop(1, '#e8bf62')
    x.strokeStyle = m
    x.lineWidth = w
    x.beginPath()
    x.arc(0, 0, r, 0, 7)
    x.stroke()
  }
  ring(195, 4)
  ring(150, 3)
  for (let i = 0; i < 8; i++) {
    b.save()
    b.rotate((i * Math.PI) / 4)
    b.translate(0, -166)
    b.rotate(i % 2 ? Math.PI / 2 : 0)
    b.fillStyle = '#f2d387'
    b.strokeStyle = '#6a430e'
    b.beginPath()
    b.moveTo(0, -10)
    b.lineTo(5, 0)
    b.lineTo(0, 10)
    b.lineTo(-5, 0)
    b.closePath()
    b.fill()
    b.stroke()
    b.restore()
  }
  const [disc, d] = mk()
  NUMS.forEach((n, i) => {
    const a0 = (i - 0.5) * SECT - Math.PI / 2
    const k = colorOf(i)
    const [c1, c2] = k === 'red' ? ['#c22336', '#7a0f1e'] : k === 'black' ? ['#2b2433', '#0c0910'] : ['#23935a', '#0d4a2a']
    for (const [r0, r1, dark] of [[112, 148, 0], [84, 112, 1]]) {
      const f = d.createRadialGradient(0, 0, r0, 0, 0, r1)
      f.addColorStop(0, dark ? '#0a0508' : c2)
      f.addColorStop(1, dark ? c2 : c1)
      d.fillStyle = f
      d.beginPath()
      d.arc(0, 0, r1, a0, a0 + SECT)
      d.arc(0, 0, r0, a0 + SECT, a0, true)
      d.closePath()
      d.fill()
      d.strokeStyle = '#e2b85c'
      d.lineWidth = dark ? 1.6 : 0.8
      d.stroke()
    }
    d.save()
    d.rotate(i * SECT)
    d.fillStyle = '#fff4d8'
    d.font = "400 15px Forum, Georgia, serif"
    d.textAlign = 'center'
    d.fillText(String(n), 0, -125)
    d.restore()
  })
  ring(112, 1.6, d)
  ring(84, 3, d)
  g = d.createRadialGradient(-24, -30, 6, 0, 0, 84)
  g.addColorStop(0, '#a8682e')
  g.addColorStop(0.6, '#6a3a16')
  g.addColorStop(1, '#331806')
  d.fillStyle = g
  d.beginPath()
  d.arc(0, 0, 82, 0, 7)
  d.fill()
  for (let i = 0; i < 4; i++) {
    d.save()
    d.rotate((i * Math.PI) / 2)
    const m = d.createLinearGradient(-6, 0, 6, 0)
    m.addColorStop(0, '#8a5a16')
    m.addColorStop(0.45, '#fff0b8')
    m.addColorStop(1, '#8a5a16')
    d.fillStyle = m
    d.fillRect(-3.5, -56, 7, 56)
    d.beginPath()
    d.arc(0, -58, 9, 0, 7)
    d.fill()
    d.restore()
  }
  g = d.createRadialGradient(-7, -9, 2, 0, 0, 24)
  g.addColorStop(0, '#fff8dc')
  g.addColorStop(0.5, '#d9a441')
  g.addColorStop(1, '#6e460f')
  d.fillStyle = g
  d.beginPath()
  d.arc(0, 0, 22, 0, 7)
  d.fill()
  return { bowl, disc }
}
const PAY = { red: 2, black: 2, zero: 36 }
function Roulette({ l, bet, setBet, busy, setBusy }) {
  const t = CT[l]
  const g = t.roulette
  const purse = usePurse()
  const [on, setOn] = useState(['black'])
  const [res, setRes] = useState(null)
  const [hist, setHist] = useState([])
  const [last, setLast] = useState(null)
  const cv = useRef(null)
  const S = useRef({ wa: 0, wv: 0.35, ball: null })
  const live = useAlive()
  const total = bet * on.length

  useEffect(() => {
    const el = cv.current
    const x = el.getContext('2d')
    const px = Math.round(Math.min(2, window.devicePixelRatio || 1) * 400)
    el.width = el.height = px
    let art = rouletteArt(px)
    document.fonts?.ready.then(() => {
      art = rouletteArt(px)
    })
    let raf = 0
    let prev = performance.now()
    const frame = (now) => {
      const s = S.current
      const dt = Math.min(0.05, (now - prev) / 1000)
      prev = now
      if (!reduced() || s.ball?.t0) s.wa += s.wv * dt
      s.wv += ((s.ball?.t0 ? 1.15 : 0.22) - s.wv) * dt * (s.ball?.t0 ? 2.5 : 0.7)
      x.setTransform(px / 400, 0, 0, px / 400, 0, 0)
      x.clearRect(0, 0, 400, 400)
      x.drawImage(art.bowl, 0, 0, 400, 400)
      x.save()
      x.translate(200, 200)
      x.rotate(s.wa)
      x.drawImage(art.disc, -200, -200, 400, 400)
      if (s.glow != null) {
        x.globalAlpha = 0.35 + 0.25 * Math.sin(now / 160)
        x.fillStyle = '#ffe9a0'
        x.beginPath()
        x.arc(0, 0, 148, (s.glow - 0.5) * SECT - Math.PI / 2, (s.glow + 0.5) * SECT - Math.PI / 2)
        x.arc(0, 0, 84, (s.glow + 0.5) * SECT - Math.PI / 2, (s.glow - 0.5) * SECT - Math.PI / 2, true)
        x.fill()
      }
      x.restore()
      const b = s.ball
      if (b) {
        const k = b.t0 ? Math.min(1, (now - b.t0) / b.T) : 1
        // кут кульки відносно барабана: багато обертів проти руху, наприкінці точно в лунку
        const rel = b.end + (1 - k) ** 2.6 * -Math.PI * 2 * 11
        const fall = Math.max(0, Math.min(1, (k - 0.6) / 0.4))
        const hop = fall > 0 ? Math.abs(Math.cos(fall * Math.PI * 3.5)) * (1 - fall) ** 1.5 * 26 : 0
        const r = 174 - (174 - 98) * Math.min(1, fall * 1.9) ** 1.6 + (fall > 0.52 ? hop : 0)
        const n = Math.floor(fall * 3.5 + 0.5)
        if (n !== b.n && fall > 0.4 && k < 1) {
          b.n = n
          snd.ball()
        }
        const a = s.wa + rel - Math.PI / 2
        const bx = 200 + Math.cos(a) * r
        const by = 200 + Math.sin(a) * r
        x.fillStyle = 'rgba(0,0,0,.45)'
        x.beginPath()
        x.ellipse(bx + 3 + hop * 0.2, by + 4 + hop * 0.3, 7, 6, 0, 0, 7)
        x.fill()
        const m = x.createRadialGradient(bx - 2.6, by - 3, 0.5, bx, by, 7.6)
        m.addColorStop(0, '#ffffff')
        m.addColorStop(0.5, '#e8ecf4')
        m.addColorStop(1, '#8b93a6')
        x.fillStyle = m
        x.beginPath()
        x.arc(bx, by - hop * 0.12, 7.4 + hop * 0.05, 0, 7)
        x.fill()
        if (k >= 1 && b.t0) {
          b.t0 = 0
          b.done()
        }
      }
      // світло згори
      const li = x.createRadialGradient(130, 90, 10, 200, 200, 215)
      li.addColorStop(0, 'rgba(255,240,200,.16)')
      li.addColorStop(0.5, 'rgba(255,240,200,0)')
      li.addColorStop(1, 'rgba(0,0,0,.32)')
      x.fillStyle = li
      x.beginPath()
      x.arc(200, 200, 197, 0, 7)
      x.fill()
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])

  const spin = () => {
    pay(-total)
    setBusy(true)
    setRes(null)
    setLast(null)
    const i = Math.floor(Math.random() * NUMS.length)
    const k = colorOf(i)
    const back = on.includes(k) ? bet * PAY[k] : 0
    S.current.glow = null
    S.current.ball = {
      t0: performance.now(),
      T: reduced() ? 300 : 6000,
      end: i * SECT,
      n: 0,
      done: () => {
        if (!live.current) return
        S.current.glow = i
        snd.knock(0.6)
        setLast({ n: NUMS[i], k })
        setHist((h) => [{ n: NUMS[i], k, id: ++uid }, ...h].slice(0, 12))
        settle(setRes, total, back, `${NUMS[i]} · ${g[k]}`)
        setBusy(false)
      },
    }
    // стук кульки по борту, поки вона біжить
    for (let j = 0; j < 9; j++) setTimeout(() => live.current && snd.ball(), 180 + j * j * 34)
  }
  const flip = (k) => {
    if (busy) return
    snd.chip()
    setOn((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]))
  }

  return (
    <>
      <div className="k-table k-felt-green">
        <div className="kr">
          <canvas ref={cv} className="kr-cv" aria-hidden="true" />
          <div className="kr-side">
            <div className="kr-fields" role="group">
              {['black', 'zero', 'red'].map((k) => (
                <button key={k} className={`kr-f ${k}${on.includes(k) ? ' on' : ''}${last?.k === k ? ' hit' : ''}`} aria-pressed={on.includes(k)} disabled={busy} onClick={() => flip(k)}>
                  <b>{g[k]}</b>
                  <small>{mult(PAY[k])}</small>
                  {on.includes(k) && bet > 0 && <span className="kr-chip">{money(bet)}</span>}
                </button>
              ))}
            </div>
            <div className="kr-hist" aria-label={g.hist}>
              {hist.map((h) => (
                <motion.i key={h.id} className={h.k} layout initial={{ scale: 0 }} animate={{ scale: 1 }}>
                  {h.n}
                </motion.i>
              ))}
            </div>
          </div>
        </div>
        <Outcome l={l} res={res} />
      </div>
      <BetBar l={l} bet={bet} setBet={setBet} lock={busy}>
        <button className="k-go" disabled={busy || !total || total > purse} onClick={spin}>
          {on.length ? g.go : g.pick}
        </button>
      </BetBar>
    </>
  )
}

/* ==================== Спуск у підземелля ==================== */
const FLOORS = [20, 12, 10, 8, 6, 4].map((d) => ({ d, m: Math.round(((0.985 * d) / (d - 1.5)) * 100) / 100 }))
function Dungeon({ l, bet, setBet, busy, setBusy }) {
  const t = CT[l]
  const g = t.dungeon
  const [floor, setFloor] = useState(0) // на якому поверсі стоїть герой (0 — вхід)
  const [pot, setPot] = useState(0)
  const [die, setDie] = useState({ sides: 20, value: 20, id: 0, tone: '' })
  const [log, setLog] = useState({}) // поверх → 'ok' | 'gem' | 'trap'
  const [res, setRes] = useState(null)
  const [hold, setHold] = useState(false)
  const live = useAlive()

  const start = () => {
    pay(-bet)
    setBusy(true)
    setRes(null)
    setPot(bet)
    setFloor(0)
    setLog({})
    setDie((d) => ({ sides: 20, value: 20, id: d.id, tone: '' }))
    snd.knock()
  }
  const roll = async () => {
    if (hold) return
    setHold(true)
    setRes(null)
    const f = FLOORS[floor]
    const v = 1 + Math.floor(Math.random() * f.d)
    const kind = v <= 2 ? 'trap' : v === f.d ? 'gem' : 'ok'
    setDie((d) => ({ sides: f.d, value: v, id: d.id + 1, tone: kind === 'trap' ? 'fail' : kind === 'gem' ? 'crit' : '' }))
    await wait(1500)
    if (!live.current) return
    setLog((x) => ({ ...x, [floor]: kind }))
    setHold(false)
    if (kind === 'trap') {
      snd.boom()
      setPot(0)
      settle(setRes, bet, 0, g.trap)
      setBusy(false)
      return
    }
    const next = Math.round(pot * f.m * (kind === 'gem' ? 1.5 : 1))
    setPot(next)
    if (kind === 'gem') {
      snd.big()
      setRes(outcome('note', 0, g.gem))
    } else snd.shine()
    if (floor === FLOORS.length - 1) {
      settle(setRes, bet, next, g.end)
      setFloor(FLOORS.length)
      setBusy(false)
    } else setFloor(floor + 1)
  }
  const take = () => {
    settle(setRes, bet, pot)
    setPot(0)
    setBusy(false)
  }
  const deep = floor / FLOORS.length

  return (
    <>
      <div className="k-table kd-table" style={{ '--deep': deep }}>
        <div className="kd">
          <ol className="kd-floors">
            {FLOORS.map((f, i) => (
              <li key={f.d} className={`${busy && i === floor ? 'now' : ''} ${log[i] || ''}`}>
                <span className="kd-die">d{f.d}</span>
                <span className="kd-n">
                  {g.floor} {i + 1}
                </span>
                <b>{mult(f.m)}</b>
                <i aria-hidden="true">{log[i] === 'trap' ? '💀' : log[i] === 'gem' ? '💎' : log[i] === 'ok' ? '✓' : ''}</i>
              </li>
            ))}
          </ol>
          <div className={`kd-pit${log[floor] === 'trap' ? ' boom' : ''}`}>
            <span className="kd-torch l" aria-hidden="true" />
            <span className="kd-torch r" aria-hidden="true" />
            <Die3D sides={die.sides} value={die.value} rollId={die.id} tone={die.tone} idle dur={1350} room={1.75} onHit={(n) => snd.knock(1 / n)} />
            <p className="kd-pot" aria-live="polite">
              {pot > 0 ? (
                <>
                  <Coin />
                  <motion.b key={pot} initial={{ scale: 1.5 }} animate={{ scale: 1 }}>
                    {money(pot)}
                  </motion.b>{' '}
                  {t.gp}
                </>
              ) : (
                ' '
              )}
            </p>
          </div>
        </div>
        <Outcome l={l} res={res} />
      </div>
      <BetBar l={l} bet={bet} setBet={setBet} lock={busy}>
        {busy ? (
          <>
            <button className="k-go" disabled={hold} onClick={roll}>
              {g.roll} d{FLOORS[Math.min(floor, 5)].d}
            </button>
            <button className="k-btn" disabled={hold || floor === 0} onClick={take}>
              {g.take}
            </button>
          </>
        ) : (
          <button className="k-go" disabled={!bet} onClick={start}>
            {g.go}
          </button>
        )}
      </BetBar>
    </>
  )
}

const PLAY = { wheel: Wheel, hilo: HiLo, blackjack: Blackjack, roulette: Roulette, dungeon: Dungeon }
const ICON = {
  wheel: <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v18M3 12h18M5.6 5.600l12.8 12.800M18.4 5.6 5.6 18.4" />,
  hilo: <path d="M8 3 5 7m3-4 3 4M8 3v12M16 21l3-4m-3 4-3-4m3 4V9" />,
  blackjack: <path d="M5 6.5 13 4l4.5 13-8 2.500zM15 6h5v13h-4" />,
  roulette: <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v6M12 15v6M3 12h6M15 12h6" />,
  dungeon: <path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7zM12 7l5 8H7zM12 2.500V7M3.5 17 7 15M20.5 17 17 15" />,
}

export default function CasinoWindow({ l, game, setGame, onClose }) {
  const t = CT[l]
  const g = t[game]
  const Play = PLAY[game]
  const purse = usePurse()
  const mute = useMute()
  const [bet, setBet] = useState(50)
  const [busy, setBusy] = useState(false)
  const box = useRef(null)
  useDialog(box, true)

  const close = useCallback(() => onClose(), [onClose])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [close])

  return (
    <motion.div className="g-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
      <motion.div
        ref={box}
        tabIndex={-1}
        className="g-modal k-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`${t.title}: ${g.name}`}
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="g-close" onClick={close} aria-label={t.close}>
          ✕
        </button>
        <ModalTools />
        <div className="k-body">
          <header className="k-head">
            <div>
              <h3>{g.name}</h3>
              <p className="g-role">{g.tag}</p>
            </div>
            <div className="k-wallet" aria-live="polite">
              <Coin />
              <span>
                <small>{t.purse}</small>
                <motion.b key={purse} initial={{ scale: 1.18, color: '#fff1c4' }} animate={{ scale: 1, color: '#ffd879' }} transition={{ duration: 0.35 }}>
                  {money(purse)}
                </motion.b>
              </span>
              <button className="k-mute" onClick={() => setMute(!mute)} aria-pressed={!mute} aria-label={t.sound} title={t.sound}>
                {mute ? '🔇' : '🔊'}
              </button>
            </div>
          </header>
          <div className="k-games" role="tablist" aria-label={t.games}>
            {GAMES.map((k) => (
              <button key={k} role="tab" aria-selected={k === game} className={k === game ? 'on' : ''} disabled={busy && k !== game} onClick={() => setGame(k)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {ICON[k]}
                </svg>
                {t[k].name}
              </button>
            ))}
          </div>
          <Play key={game} l={l} bet={Math.min(bet, busy ? bet : purse)} setBet={setBet} busy={busy} setBusy={setBusy} />
          <p className="k-rule">{g.rule}</p>
        </div>
      </motion.div>
    </motion.div>
  )
}

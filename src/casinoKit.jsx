// Спільне для ігор казино: гаманець із золотом, ставка, гральні карти, звуки й тексти.
import { useSyncExternalStore } from 'react'
import { motion } from 'framer-motion'

/* ---------- гаманець (ігрове золото, запам’ятовується в браузері) ---------- */
const KEY = 'dnd-purse'
const START = 1000
const read = () => {
  try {
    const n = JSON.parse(localStorage.getItem(KEY))
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : START
  } catch {
    return START
  }
}
let gold = typeof window === 'undefined' ? START : read()
const subs = new Set()
export const changeGold = (d) => {
  gold = Math.max(0, Math.round(gold + d))
  try {
    localStorage.setItem(KEY, JSON.stringify(gold))
  } catch {
    // не страшно: просто не запам’ятається
  }
  subs.forEach((f) => f())
}
export const usePurse = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => gold
  )
export const LOAN = 500

/* ---------- звуки: маленькі синтезовані, без файлів ---------- */
let ac = null
let mute = false
try {
  mute = localStorage.getItem('dnd-casino-mute') === '1'
} catch {
  // без звукових налаштувань
}
const msubs = new Set()
export const useMute = () =>
  useSyncExternalStore(
    (f) => {
      msubs.add(f)
      return () => msubs.delete(f)
    },
    () => mute
  )
export const setMute = (v) => {
  mute = v
  try {
    localStorage.setItem('dnd-casino-mute', v ? '1' : '0')
  } catch {
    // нічого
  }
  msubs.forEach((f) => f())
}
const audio = () => {
  if (mute) return null
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)()
    if (ac.state === 'suspended') ac.resume()
    return ac
  } catch {
    return null
  }
}
function tone(f, len, type = 'sine', vol = 0.06, at = 0, to = f) {
  const a = audio()
  if (!a) return
  const t = a.currentTime + at
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + len + 0.02)
}
let hiss = null
function noise(len, freq, vol = 0.1, at = 0, q = 0.9) {
  const a = audio()
  if (!a) return
  if (!hiss) {
    hiss = a.createBuffer(1, a.sampleRate, a.sampleRate)
    const d = hiss.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const t = a.currentTime + at
  const s = a.createBufferSource()
  const f = a.createBiquadFilter()
  const g = a.createGain()
  s.buffer = hiss
  f.type = 'bandpass'
  f.frequency.value = freq
  f.Q.value = q
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  s.connect(f).connect(g).connect(a.destination)
  s.start(t, Math.random() * 0.5, len + 0.02)
}
export const snd = {
  tick: () => tone(1500, 0.035, 'triangle', 0.05, 0, 900),
  card: (at = 0) => noise(0.09, 3200, 0.16, at, 0.7),
  chip: () => (tone(2600, 0.05, 'sine', 0.05), tone(3400, 0.06, 'sine', 0.035, 0.03)),
  knock: (k = 1) => (noise(0.07, 420, 0.32 * k, 0, 1.2), tone(170, 0.09, 'triangle', 0.12 * k, 0, 90)),
  gavel: () => (noise(0.05, 900, 0.4), tone(230, 0.16, 'triangle', 0.24, 0, 110), noise(0.06, 700, 0.22, 0.2), tone(210, 0.16, 'triangle', 0.15, 0.2, 100)),
  ball: () => noise(0.03, 2600, 0.09, 0, 3),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.24, 'triangle', 0.07, i * 0.085)),
  big: () => [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => (tone(f, 0.42, 'triangle', 0.075, i * 0.09), tone(f * 2, 0.3, 'sine', 0.025, i * 0.09 + 0.03))),
  lose: () => (tone(300, 0.24, 'triangle', 0.06, 0, 210), tone(215, 0.36, 'triangle', 0.06, 0.17, 130)),
  shine: () => [1318, 1760, 2349].forEach((f, i) => tone(f, 0.3, 'sine', 0.035, i * 0.05)),
  boom: () => (noise(0.6, 130, 0.5, 0, 0.6), tone(88, 0.7, 'sine', 0.22, 0, 36)),
}

/* ---------- тексти ---------- */
export const CT = {
  uk: {
    title: 'Казино', name: 'Щасливий дракон', sub: 'Ставки лише ігровим золотом: справжніх грошей тут немає', open: 'За стіл', gp: 'зм', purse: 'Твоє золото', close: 'Закрити',
    loan: `Взяти ${LOAN} зм у шинкаря`, broke: 'Кишені порожні. Шинкар дивиться з розумінням.', sound: 'Звук', bet: 'Ставка', clear: 'Скинути', all: 'Усе', x2: '×2', win: 'Виграш', lost: 'Ставка згоріла', back: 'Ставка повернулась', again: 'Ще раз', games: 'Ігри',
    wheel: { name: 'Колесо Фортуни', tag: 'Крути й дивись, де спиниться', rule: 'Ставка множиться на число сектора. Порожній сектор забирає її, «Ще раз» крутить колесо безкоштовно.', go: 'Крутити', free: 'Ще раз!' },
    hilo: { name: 'Вище чи нижче', tag: 'Карти: вгадай наступну й вчасно зупинись', rule: 'Вгадай, чи наступна карта буде старша чи молодша. Кожен здогад множить виграш, а помилка забирає все. Однакова карта нічого не змінює. Туз — найстарший.', go: 'Почати', hi: 'Вище', lo: 'Нижче', take: 'Забрати', tie: 'Така сама. Тягнемо далі.', chain: 'Вгадано поспіль', wrong: 'Не вгадав' },
    blackjack: { name: 'Блекджек', tag: 'Набери 21, але не більше', rule: 'Збери більше за дилера, але не більше 21. Картинки по 10, туз 1 або 11. Дилер бере до 17. Блекджек (туз і десятка з роздачі) платить 3 до 2.', go: 'Роздати', hit: 'Ще карту', stand: 'Досить', dbl: 'Подвоїти', you: 'Ти', dealer: 'Дилер', bust: 'Перебір', bj: 'Блекджек!', push: 'Нічия', won: 'Твоя взяла', lose: 'Дилер переміг', dbust: 'Дилер перебрав' },
    roulette: { name: 'Рулетка', tag: 'Чорне, червоне або зеро', rule: 'Вибери одне чи кілька полів: ставка йде на кожне. Чорне й червоне платять ×2, зеро ×36.', go: 'Запустити кульку', red: 'Червоне', black: 'Чорне', zero: 'Зеро', pick: 'Вибери поле', hist: 'Останні' },
    dungeon: { name: 'Спуск у підземелля', tag: 'Шість поверхів, на кожному інша кістка', rule: 'Кидай кістку поверху. 1 або 2 — пастка, ставка згоріла. Найбільше число — скарб: виграш ще ×1,5. Решта — спускаєшся далі. Піти із золотом можна після будь-якого поверху.', go: 'Увійти', roll: 'Кинути', take: 'Піти із золотом', floor: 'Поверх', trap: 'Пастка!', gem: 'Скарб! Виграш ×1,5', ok: 'Пройшов', end: 'Ти пройшов підземелля!', gate: 'Вхід' },
  },
  ru: {
    title: 'Казино', name: 'Счастливый дракон', sub: 'Ставки только игровым золотом: настоящих денег здесь нет', open: 'За стол', gp: 'зм', purse: 'Твоё золото', close: 'Закрыть',
    loan: `Взять ${LOAN} зм у трактирщика`, broke: 'Карманы пусты. Трактирщик смотрит с пониманием.', sound: 'Звук', bet: 'Ставка', clear: 'Сбросить', all: 'Всё', x2: '×2', win: 'Выигрыш', lost: 'Ставка сгорела', back: 'Ставка вернулась', again: 'Ещё раз', games: 'Игры',
    wheel: { name: 'Колесо Фортуны', tag: 'Крути и смотри, где остановится', rule: 'Ставка умножается на число сектора. Пустой сектор забирает её, «Ещё раз» крутит колесо бесплатно.', go: 'Крутить', free: 'Ещё раз!' },
    hilo: { name: 'Выше или ниже', tag: 'Карты: угадай следующую и вовремя остановись', rule: 'Угадай, будет следующая карта старше или младше. Каждая догадка умножает выигрыш, а ошибка забирает всё. Одинаковая карта ничего не меняет. Туз — самый старший.', go: 'Начать', hi: 'Выше', lo: 'Ниже', take: 'Забрать', tie: 'Такая же. Тянем дальше.', chain: 'Угадано подряд', wrong: 'Не угадал' },
    blackjack: { name: 'Блэкджек', tag: 'Набери 21, но не больше', rule: 'Собери больше дилера, но не больше 21. Картинки по 10, туз 1 или 11. Дилер берёт до 17. Блэкджек (туз и десятка с раздачи) платит 3 к 2.', go: 'Раздать', hit: 'Ещё карту', stand: 'Хватит', dbl: 'Удвоить', you: 'Ты', dealer: 'Дилер', bust: 'Перебор', bj: 'Блэкджек!', push: 'Ничья', won: 'Твоя взяла', lose: 'Дилер победил', dbust: 'Дилер перебрал' },
    roulette: { name: 'Рулетка', tag: 'Чёрное, красное или зеро', rule: 'Выбери одно или несколько полей: ставка идёт на каждое. Чёрное и красное платят ×2, зеро ×36.', go: 'Запустить шарик', red: 'Красное', black: 'Чёрное', zero: 'Зеро', pick: 'Выбери поле', hist: 'Последние' },
    dungeon: { name: 'Спуск в подземелье', tag: 'Шесть этажей, на каждом другая кость', rule: 'Бросай кость этажа. 1 или 2 — ловушка, ставка сгорела. Самое большое число — сокровище: выигрыш ещё ×1,5. Остальное — спускаешься дальше. Уйти с золотом можно после любого этажа.', go: 'Войти', roll: 'Бросить', take: 'Уйти с золотом', floor: 'Этаж', trap: 'Ловушка!', gem: 'Сокровище! Выигрыш ×1,5', ok: 'Прошёл', end: 'Ты прошёл подземелье!', gate: 'Вход' },
  },
}
export const GAMES = ['wheel', 'hilo', 'blackjack', 'roulette', 'dungeon']
export const money = (n) => Math.round(n).toLocaleString('uk-UA').replace(/[\u00a0\u202f]/g, '\u2009')
export const mult = (m) => `×${String(Math.round(m * 100) / 100).replace('.', ',')}`

/* ---------- ставка ---------- */
const CHIPS = [10, 50, 100, 500]
export const Coin = () => (
  <svg className="k-coin" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#d9a441" stroke="#8a5f16" strokeWidth="1.2" />
    <circle cx="12" cy="12" r="7.2" fill="#f2cf73" stroke="#a87a28" strokeWidth=".9" />
    <path d="M12 6.8l1.4 3.6 3.8.2-3 2.4 1 3.7-3.2-2.1-3.2 2.1 1-3.7-3-2.4 3.8-.2z" fill="#9a6f22" />
  </svg>
)
// lock — поки триває раунд, ставку міняти не можна
export function BetBar({ l, bet, setBet, lock, children }) {
  const t = CT[l]
  const purse = usePurse()
  const set = (n) => {
    snd.chip()
    setBet(Math.max(0, Math.min(purse, Math.round(n))))
  }
  return (
    <div className="k-bar">
      {purse < 10 && !lock ? (
        <div className="k-loan">
          <span>{t.broke}</span>
          <button
            className="k-btn"
            onClick={() => {
              snd.win()
              changeGold(LOAN)
              setBet(50)
            }}
          >
            {t.loan}
          </button>
        </div>
      ) : (
        <div className="k-bet" aria-disabled={lock}>
          <p className="k-bet-n">
            {t.bet} <b>{money(Math.min(bet, lock ? bet : purse))}</b> {t.gp}
          </p>
          <div className="k-chips">
            {CHIPS.map((c) => (
              <button key={c} className={`k-chip c${c}`} disabled={lock || bet >= purse} onClick={() => set(bet + c)} aria-label={`+${c} ${t.gp}`}>
                {c}
              </button>
            ))}
            <span className="k-mini">
              <button disabled={lock || !bet} onClick={() => set(bet * 2)}>{t.x2}</button>
              <button disabled={lock} onClick={() => set(purse)}>{t.all}</button>
              <button disabled={lock || !bet} onClick={() => set(0)}>{t.clear}</button>
            </span>
          </div>
        </div>
      )}
      <div className="k-acts">{children}</div>
    </div>
  )
}

// Підсумок раунду поверх столу
export function Outcome({ l, res }) {
  const t = CT[l]
  if (!res) return <p className="k-out" aria-live="polite" />
  return (
    <motion.p key={res.id} className={`k-out ${res.kind}`} aria-live="polite" initial={{ opacity: 0, scale: 0.7, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 17 }}>
      {res.text && <span>{res.text}</span>}
      {res.kind === 'win' ? (
        <b>
          +{money(res.n)} {t.gp}
        </b>
      ) : res.kind === 'lose' ? (
        <b>{t.lost}</b>
      ) : res.kind === 'back' ? (
        <b>{t.back}</b>
      ) : res.kind === 'part' ? (
        <b>
          {t.back}: {money(res.n)} {t.gp}
        </b>
      ) : null}
    </motion.p>
  )
}

/* ---------- карти ---------- */
export const SUITS = {
  s: { c: '#1b1426', d: 'M12 2C8 7 3 9.6 3 14a4.2 4.2 0 0 0 7.4 2.7C10.2 19.4 9.3 21 8 22h8c-1.3-1-2.2-2.6-2.4-5.300A4.2 4.2 0 0 0 21 14C21 9.6 16 7 12 2z' },
  h: { c: '#a5182b', d: 'M12 21.500C5.5 16.5 2.5 13 2.5 8.800A5 5 0 0 1 12 6.600a5 5 0 0 1 9.5 2.200c0 4.2-3 7.7-9.5 12.700z' },
  d: { c: '#a5182b', d: 'M12 2l7.5 10L12 22 4.5 12z' },
  c: { c: '#1b1426', d: 'M12 2.200a4.5 4.5 0 0 1 3.9 6.700A4.5 4.5 0 1 1 13.6 16c.1 2.7 1 4.7 2.4 6H8c1.4-1.3 2.3-3.3 2.4-6A4.5 4.5 0 1 1 8.1 8.9 4.5 4.5 0 0 1 12 2.200z' },
}
const FACE = { 11: 'В', 12: 'Д', 13: 'К', 14: 'Т' }
export const label = (v) => FACE[v] || String(v)
export const draw = () => ({ v: 2 + Math.floor(Math.random() * 13), s: 'shdc'[Math.floor(Math.random() * 4)], id: Math.random().toString(36).slice(2) })
const Pip = ({ s, ...p }) => (
  <svg viewBox="0 0 24 24" {...p}>
    <path d={SUITS[s].d} fill="currentColor" />
  </svg>
)
// Картинки: меч для валета, келих для дами, корона для короля, сонце з дев’ятьма променями для туза
const ART = {
  11: <path d="M50 10l6 9v44h10v7H54v13h-8V70H34v-7h10V19z" />,
  12: <path d="M27 14h46c1 20-5 33-19 37v15l15 8v6H31v-6l15-8V51C32 47 26 34 27 14zm8 8c1 11 5 19 15 21 10-2 14-10 15-21z" fillRule="evenodd" />,
  13: <path d="M16 66l-6-40 20 16 20-28 20 28 20-16-6 40zm1 6h66v9H17z" />,
  14: (
    <g>
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d="M46 28h8L50 8z" transform={`rotate(${i * 40} 50 46)`} />
      ))}
      <circle cx="50" cy="46" r="15" />
    </g>
  ),
}
export function Card({ c, hidden = false, i = 0, from = { x: 240, y: -160 }, glow = '' }) {
  return (
    <motion.div
      className={`k-card${glow ? ` ${glow}` : ''}`}
      style={{ '--suit': SUITS[c.s].c }}
      initial={{ ...from, rotate: 24, opacity: 0 }}
      animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
      transition={{ duration: 0.42, delay: i * 0.13, ease: [0.2, 0.7, 0.2, 1] }}
      aria-label={hidden ? undefined : `${label(c.v)}`}
    >
      <motion.div className="k-flip" initial={{ rotateY: 180 }} animate={{ rotateY: hidden ? 180 : 0 }} transition={{ duration: 0.45, delay: i * 0.13 + 0.16, ease: 'easeInOut' }}>
        <div className="k-front">
          <span className="k-idx">
            {label(c.v)}
            <Pip s={c.s} />
          </span>
          {c.v > 10 ? (
            <svg className="k-face" viewBox="0 0 100 92" aria-hidden="true" fill="currentColor">
              {ART[c.v]}
            </svg>
          ) : (
            <Pip s={c.s} className="k-big" />
          )}
          <span className="k-idx low">
            {label(c.v)}
            <Pip s={c.s} />
          </span>
        </div>
        <div className="k-backside" />
      </motion.div>
    </motion.div>
  )
}

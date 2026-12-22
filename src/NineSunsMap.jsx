import { useEffect, useMemo, useRef, useState } from 'react'
import { SPRITES, MAP_W, MAP_H } from './mapSprites'
import baseImg from './assets/map/nine-suns-base.webp'
import seaMask from './assets/map/nine-suns-sea.webp'
import './nineSunsMap.css'

// «Дев’ять Великих Сонць» — жива карта.
// Ілюстрація лишається піксель-в-піксель, а поверх неї — векторні шари з анімацією:
// кораблі, морський змій, дим і лава вулкана, блиск моря, туман, птахи, сяйво сонць і компаса.
// Кораблі та змій вирізані з основи як окремі спрайти, тож рухаються самі, а не «привидами».

const rnd = (seed) => {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

// дрейф кожного корабля: [спрайт, dx, dy, період бобіння, фаза]
const SHIPS = [
  ['s1', 7, -2, 6.2, 0],
  ['s2', 8, 1, 7.4, -2],
  ['s3', 6, -2, 6.8, -4],
  ['s4', -8, 2, 8.4, -1],
  ['s5', -7, -1, 7.1, -3],
  ['s6', -4, 3, 6.4, -5],
]

const CRATERS = [
  [2225, 1222],
  [2314, 1214],
  [2306, 1265],
  [2396, 1179],
]

// кільця на воді навколо змія
const RINGS = [
  [1715, 1196, 120],
  [1835, 1166, 92],
  [1990, 1152, 92],
  [2110, 1092, 70],
]

const SUNS = [
  { x: 180, y: 165, r: 120 },
  { x: 2610, y: 135, r: 100 },
]

// children — мітки міст поверх карти (кнопки з координатами у відсотках)
export default function NineSunsMap({ alt, children }) {
  const ref = useRef(null)
  const [live, setLive] = useState(true)

  // не крутимо анімацію, поки карта поза екраном
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { threshold: 0 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const fx = useMemo(() => {
    const r = rnd(20260101)
    const sparkles = Array.from({ length: 90 }, () => ({
      x: 90 + r() * (MAP_W - 180),
      y: 90 + r() * (MAP_H - 180),
      w: 8 + r() * 16,
      d: 2.4 + r() * 3.6,
      o: -r() * 6,
    }))
    const embers = Array.from({ length: 22 }, (_, i) => {
      const [cx, cy] = CRATERS[i % CRATERS.length]
      return { x: cx + (r() - 0.5) * 22, y: cy - 4 + r() * 6, dx: (r() - 0.5) * 40, h: 38 + r() * 46, d: 2.2 + r() * 2.6, o: -r() * 5, s: 1.1 + r() * 1.6 }
    })
    const birds = Array.from({ length: 7 }, (_, i) => ({
      y: 150 + r() * 1100,
      s: 0.7 + r() * 0.7,
      d: 70 + r() * 60,
      o: -r() * 120,
      f: 0.55 + r() * 0.3,
      up: i % 2 ? 1 : -1,
    }))
    return { sparkles, embers, birds }
  }, [])

  const sp = (k) => SPRITES[k]

  return (
    <div className={`nsm${live ? '' : ' paused'}`} ref={ref}>
      <img className="nsm-base" src={baseImg} alt={alt} draggable={false} />
      <svg className="nsm-fx" viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <mask id="nsm-sea" maskUnits="userSpaceOnUse" x="0" y="0" width={MAP_W} height={MAP_H}>
            <image href={seaMask} x="0" y="0" width={MAP_W} height={MAP_H} preserveAspectRatio="none" />
          </mask>
          <filter id="nsm-b4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" /></filter>
          <filter id="nsm-b10" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
          <filter id="nsm-b30" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="30" /></filter>
          <radialGradient id="nsm-lava">
            <stop offset="0" stopColor="#fff1b0" stopOpacity=".95" />
            <stop offset=".25" stopColor="#ffa028" stopOpacity=".75" />
            <stop offset=".6" stopColor="#ff4a10" stopOpacity=".25" />
            <stop offset="1" stopColor="#ff3000" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="nsm-sun">
            <stop offset="0" stopColor="#ffe9a0" stopOpacity=".55" />
            <stop offset=".5" stopColor="#ffbe45" stopOpacity=".28" />
            <stop offset="1" stopColor="#ffb030" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="nsm-sheen" x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".5" stopColor="#fff6cf" stopOpacity=".5" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="nsm-fog">
            <stop offset="0" stopColor="#e9eef0" stopOpacity=".55" />
            <stop offset="1" stopColor="#e9eef0" stopOpacity="0" />
          </radialGradient>
          <pattern id="nsm-wave1" width="260" height="90" patternUnits="userSpaceOnUse">
            <path d="M0 22 Q32 6 65 22 T130 22 T195 22 T260 22" fill="none" stroke="#dff3f0" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M-40 70 Q-10 56 20 70 T80 70 T140 70 T200 70 T260 70" fill="none" stroke="#dff3f0" strokeWidth="1.8" strokeLinecap="round" />
          </pattern>
          <pattern id="nsm-wave2" width="340" height="120" patternUnits="userSpaceOnUse">
            <path d="M0 40 Q42 20 85 40 T170 40 T255 40 T340 40" fill="none" stroke="#bfe6e8" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M-60 96 Q-20 78 20 96 T100 96 T180 96 T260 96 T340 96" fill="none" stroke="#bfe6e8" strokeWidth="1.6" strokeLinecap="round" />
          </pattern>
        </defs>

        {/* ——— Море: біжучі хвилі, блиски, туман (тільки над водою) ——— */}
        <g mask="url(#nsm-sea)">
          <g className="nsm-wavefield w1" opacity=".1">
            <rect x="-300" y="-100" width={MAP_W + 600} height={MAP_H + 200} fill="url(#nsm-wave1)" />
          </g>
          <g className="nsm-wavefield w2" opacity=".08">
            <rect x="-400" y="-100" width={MAP_W + 800} height={MAP_H + 200} fill="url(#nsm-wave2)" />
          </g>
          <g className="nsm-blend-screen">
            {fx.sparkles.map((s, i) => (
              <ellipse key={i} className="nsm-spark" cx={s.x} cy={s.y} rx={s.w} ry={s.w * 0.14} fill="#f4fffb" style={{ '--d': `${s.d}s`, '--o': `${s.o}s` }} />
            ))}
          </g>
          <g filter="url(#nsm-b30)" opacity=".5">
            <ellipse className="nsm-fog f1" cx="700" cy="760" rx="520" ry="70" fill="url(#nsm-fog)" />
            <ellipse className="nsm-fog f2" cx="1700" cy="420" rx="620" ry="80" fill="url(#nsm-fog)" />
            <ellipse className="nsm-fog f3" cx="2100" cy="1380" rx="560" ry="70" fill="url(#nsm-fog)" />
            <ellipse className="nsm-fog f4" cx="1200" cy="1100" rx="480" ry="60" fill="url(#nsm-fog)" />
          </g>
        </g>

        {/* ——— Кільця на воді навколо змія ——— */}
        <g fill="none" stroke="#e8fbff" strokeLinecap="round">
          {RINGS.map(([x, y, w], i) =>
            [0, 1, 2].map((k) => (
              <ellipse key={`${i}-${k}`} className="nsm-ring" cx={x} cy={y} rx={w} ry={w * 0.26} strokeWidth="3" style={{ '--o': `${-(k * 1.6 + i * 0.5)}s` }} />
            )),
          )}
        </g>

        {/* ——— Корабель: хвилі за кормою та сам спрайт ——— */}
        {SHIPS.map(([k, dx, dy, per, ph]) => {
          const s = sp(k)
          return (
            <g key={k} className="nsm-ship" style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, '--per': `${per}s`, '--o': `${ph}s` }}>
              <ellipse className="nsm-wake" cx={s.x + s.w / 2} cy={s.y + s.h * 0.93} rx={s.w * 0.5} ry="5" fill="#f2fdff" filter="url(#nsm-b4)" />
              <image className="nsm-bob" href={s.src} x={s.x} y={s.y} width={s.w} height={s.h} />
            </g>
          )
        })}

        {/* ——— Морський змій ——— */}
        <image className="nsm-serp sh" href={sp('h').src} x={sp('h').x} y={sp('h').y} width={sp('h').w} height={sp('h').h} />
        <image className="nsm-serp sa" href={sp('a').src} x={sp('a').x} y={sp('a').y} width={sp('a').w} height={sp('a').h} />
        <image className="nsm-serp st" href={sp('t').src} x={sp('t').x} y={sp('t').y} width={sp('t').w} height={sp('t').h} />

        {/* ——— Вулкани: дим, лава, іскри ——— */}
        <g filter="url(#nsm-b10)">
          {[
            [2310, 1205, -34, 0],
            [2310, 1205, -34, -3.2],
            [2310, 1205, -34, -6.4],
            [2396, 1172, -18, -1.5],
            [2396, 1172, -18, -4.7],
            [2225, 1215, -20, -2.2],
          ].map(([x, y, dx, o], i) => (
            <ellipse key={i} className="nsm-smoke" cx={x} cy={y} rx="22" ry="17" fill="#d9d9d4" style={{ '--dx': `${dx}px`, '--o': `${o}s` }} />
          ))}
        </g>
        <g className="nsm-blend-screen">
          {CRATERS.map(([x, y], i) => (
            <circle key={i} className="nsm-lava" cx={x} cy={y} r="30" fill="url(#nsm-lava)" style={{ '--o': `${-i * 0.7}s` }} />
          ))}
          {fx.embers.map((e, i) => (
            <circle key={i} className="nsm-ember" cx={e.x} cy={e.y} r={e.s} fill="#ffb347" style={{ '--dx': `${e.dx}px`, '--h': `${-e.h}px`, '--d': `${e.d}s`, '--o': `${e.o}s` }} />
          ))}
        </g>

        {/* ——— Сонця: сяйво, змах блиску ——— */}
        <g className="nsm-blend-screen">
          {SUNS.map((s, i) => (
            <g key={i}>
              <circle className="nsm-glow" cx={s.x} cy={s.y} r={s.r * 1.5} fill="url(#nsm-sun)" style={{ '--o': `${-i * 2}s` }} />
              <g className="nsm-spin" style={{ transformOrigin: `${s.x}px ${s.y}px`, '--o': `${-i * 5}s` }}>
                {[0, 45, 90, 135].map((a) => (
                  <rect key={a} x={s.x - s.r * 1.25} y={s.y - 2} width={s.r * 2.5} height="4" fill="url(#nsm-sheen)" transform={`rotate(${a} ${s.x} ${s.y})`} opacity=".55" />
                ))}
              </g>
            </g>
          ))}
          {/* компас */}
          <circle className="nsm-glow" cx="153" cy="1290" r="120" fill="url(#nsm-sun)" style={{ '--o': '-1s' }} />
          {[
            [88, 108],
            [272, 88],
            [320, 232],
            [110, 262],
            [2520, 60],
            [2700, 70],
            [2690, 205],
            [2540, 205],
          ].map(([x, y], i) => (
            <path key={i} className="nsm-twinkle" d={`M${x} ${y - 13} L${x + 2.5} ${y - 2.5} L${x + 13} ${y} L${x + 2.5} ${y + 2.5} L${x} ${y + 13} L${x - 2.5} ${y + 2.5} L${x - 13} ${y} L${x - 2.5} ${y - 2.5}Z`} fill="#fff7d6" style={{ '--o': `${-i * 0.9}s` }} />
          ))}
        </g>

        {/* ——— Птахи ——— */}
        {fx.birds.map((b, i) => (
          <g key={i} className="nsm-bird" style={{ '--d': `${b.d}s`, '--o': `${b.o}s`, '--y': `${b.y}px`, '--up': `${b.up * 40}px` }}>
            <g transform={`scale(${b.s})`}>
              <path className="nsm-wing" d="M-16 0 Q-8 -9 0 0 Q8 -9 16 0 Q8 -3 0 3 Q-8 -3 -16 0Z" fill="#f4ecd8" stroke="#2b2a2a" strokeWidth="1.4" strokeLinejoin="round" style={{ animationDuration: `${b.f}s` }} />
            </g>
          </g>
        ))}
      </svg>
      {children}
    </div>
  )
}

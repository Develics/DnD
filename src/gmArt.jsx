// Малюнки локацій, анімовані ефекти, Сонце, Велике сплетіння сфер і смуга між ними — усе малюється в SVG/CSS, без файлів.
import { memo, useMemo } from 'react'
import { LOC_BY_ID, BOARD_W, BOARD_H } from './gmData'
import { worldImgs } from './gmShared'

const W = BOARD_W
const H = BOARD_H

// Детермінований «випадковий» генератор: малюнок локації однаковий щоразу
const mul = (a) => () => {
  a |= 0
  a = (a + 0x6d2b79f5) | 0
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const pick = (arr, r) => arr[Math.floor(r() * arr.length)]
const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

// Органічна пляма (острів, калюжа, сніговий замет)
const blob = (cx, cy, rad, r, k = 0.22, pts = 14, flat = 0.82) => {
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28]
  const P = range(pts, (i) => {
    const t = (i / pts) * 6.2832
    const rr = rad * (1 + k * (Math.sin(3 * t + ph[0]) * 0.6 + Math.sin(5 * t + ph[1]) * 0.3 + Math.sin(2 * t + ph[2]) * 0.5))
    return [cx + Math.cos(t) * rr, cy + Math.sin(t) * rr * flat]
  })
  let d = `M${f(mid(P[0], P[1]))}`
  for (let i = 1; i <= pts; i++) d += `Q${f(P[i % pts])} ${f(mid(P[i % pts], P[(i + 1) % pts]))}`
  return `${d}Z`
}
// Кутаста грань (камінь, крижина)
const facet = (cx, cy, rad, r, n = 7) =>
  `M${range(n, (i) => {
    const t = (i / n) * 6.2832 + r() * 0.5
    const rr = rad * (0.62 + r() * 0.5)
    return `${(cx + Math.cos(t) * rr).toFixed(1)} ${(cy + Math.sin(t) * rr * 0.85).toFixed(1)}`
  }).join('L')}Z`
const crack = (x, y, r, len = 6, step = 26) => {
  let d = `M${x.toFixed(1)} ${y.toFixed(1)}`
  let a = r() * 6.28
  for (let i = 0; i < len; i++) {
    a += (r() - 0.5) * 1.3
    x += Math.cos(a) * step * (0.6 + r() * 0.8)
    y += Math.sin(a) * step * (0.6 + r() * 0.8)
    d += `L${x.toFixed(1)} ${y.toFixed(1)}`
  }
  return d
}

const Svg = ({ children }) => (
  <svg className="gm-art-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
    {children}
  </svg>
)
const Vignette = ({ id, o = 0.5 }) => (
  <>
    <defs>
      <radialGradient id={id} cx=".5" cy=".5" r=".75">
        <stop offset=".55" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity={o} />
      </radialGradient>
    </defs>
    <rect width={W} height={H} fill={`url(#${id})`} />
  </>
)

// ───────────── Локації ─────────────
function ImgArt({ name, pos = '50% 50%', alt }) {
  const src = worldImgs[name]
  return (
    <div className="gm-art-img-wrap">
      {src ? <img className="gm-art-img" src={src} alt={alt} draggable={false} style={{ objectPosition: pos }} /> : <div className="gm-art-fallback" />}
    </div>
  )
}

const Meadow = memo(function Meadow() {
  const d = useMemo(() => {
    const r = mul(11)
    return {
      hills: range(8, () => ({ cx: r() * W, cy: r() * H, rx: 150 + r() * 230, ry: 55 + r() * 90, light: r() < 0.5, o: 0.1 + r() * 0.12 })),
      tufts: range(170, () => ({ x: r() * W, y: r() * H, h: 7 + r() * 10, s: 0.7 + r() * 0.7 })),
      flowers: range(110, () => ({ x: r() * W, y: r() * H, r: 1.8 + r() * 2.6, c: pick(['#fff3a8', '#ff9fc0', '#ffffff', '#c7a6ff', '#ffd27a', '#ff8a6a'], r) })),
    }
  }, [])
  return (
    <Svg>
      <defs>
        <linearGradient id="mw-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9e176" />
          <stop offset=".55" stopColor="#7db649" />
          <stop offset="1" stopColor="#4d8a33" />
        </linearGradient>
        <radialGradient id="mw-sun" cx=".22" cy=".06" r=".8">
          <stop offset="0" stopColor="#fff8c0" stopOpacity=".6" />
          <stop offset="1" stopColor="#fff8c0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#mw-bg)" />
      {d.hills.map((h, i) => (
        <ellipse key={i} cx={h.cx} cy={h.cy} rx={h.rx} ry={h.ry} fill={h.light ? '#e1f59a' : '#2f6a2a'} opacity={h.o} />
      ))}
      <path d="M-30 640 C 240 540 380 720 640 610 S 1040 460 1310 520" fill="none" stroke="#b78f55" strokeWidth="70" strokeLinecap="round" opacity=".42" />
      <path d="M-30 640 C 240 540 380 720 640 610 S 1040 460 1310 520" fill="none" stroke="#e0c288" strokeWidth="44" strokeLinecap="round" opacity=".33" />
      {d.tufts.map((t, i) => (
        <path
          key={i}
          d={`M${t.x} ${t.y}q${-3 * t.s} ${-t.h / 2} ${-5 * t.s} ${-t.h}M${t.x} ${t.y}q0 ${-t.h / 2} 1 ${-t.h * 1.15}M${t.x} ${t.y}q${3 * t.s} ${-t.h / 2} ${6 * t.s} ${-t.h * 0.9}`}
          fill="none" stroke="#2f6a2a" strokeWidth="1.6" opacity=".5"
        />
      ))}
      {d.flowers.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={p.c} opacity=".92" />
      ))}
      <rect width={W} height={H} fill="url(#mw-sun)" />
      <Vignette id="mw-v" o={0.35} />
    </Svg>
  )
})

const Island = memo(function Island() {
  const d = useMemo(() => {
    const r = mul(23)
    const cx = 640
    const cy = 420
    // всі шари острова від одного «зерна», тому форма однакова, а розмір різний
    const base = (rad, k = 0.2) => blob(cx, cy, rad, mul(23), k, 16)
    return {
      shallow: base(285),
      sand: base(238),
      grass: base(190),
      deep: base(120, 0.2),
      foam: base(244),
      islets: [blob(150, 160, 70, mul(4), 0.3, 11), blob(1120, 650, 86, mul(8), 0.3, 11), blob(1130, 150, 46, mul(15), 0.3, 10)],
      palms: range(8, (i) => {
        const a = (i / 8) * 6.28 + 0.3
        const rr = 120 + r() * 70
        return { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr * 0.8, a: r() * 360, s: 0.8 + r() * 0.5 }
      }),
      rocks: range(12, () => ({ x: 120 + r() * 1040, y: 90 + r() * 620, rx: 6 + r() * 12 })),
    }
  }, [])
  return (
    <Svg>
      <defs>
        <radialGradient id="is-bg" cx=".5" cy=".52" r=".75">
          <stop offset="0" stopColor="#3ed1cf" />
          <stop offset=".5" stopColor="#1a8fc0" />
          <stop offset="1" stopColor="#09468a" />
        </radialGradient>
        <filter id="is-soft"><feGaussianBlur stdDeviation="9" /></filter>
      </defs>
      <rect width={W} height={H} fill="url(#is-bg)" />
      <path d={d.shallow} fill="#7ff0df" opacity=".42" filter="url(#is-soft)" />
      {d.islets.map((p, i) => (
        <g key={i}>
          <path d={p} fill="#8ff2e2" opacity=".4" transform="scale(1.0)" filter="url(#is-soft)" />
          <path d={p} fill="#e9d79b" />
          <path d={p} fill="#68ad49" transform-origin="center" style={{ transform: 'scale(.62)', transformBox: 'fill-box' }} />
        </g>
      ))}
      <path d={d.sand} fill="#ecd9a0" />
      <path d={d.sand} fill="none" stroke="#c9b178" strokeWidth="2" opacity=".7" />
      <path d={d.grass} fill="#6aae4a" />
      <path d={d.deep} fill="#4f9a3d" />
      <path d={d.foam} className="gm-foam" fill="none" stroke="#fff" strokeWidth="3.5" strokeDasharray="14 18" strokeLinecap="round" opacity=".7" />
      {d.rocks.map((p, i) => (
        <ellipse key={i} cx={p.x} cy={p.y} rx={p.rx} ry={p.rx * 0.72} fill="#6d7783" stroke="#cfd6dc" strokeWidth="1.2" opacity=".85" />
      ))}
      {d.palms.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) scale(${p.s})`}>
          <ellipse cx="5" cy="9" rx="30" ry="9" fill="#000" opacity=".2" />
          <path d="M0 6 Q6 -10 2 -24" stroke="#7a5a35" strokeWidth="4" fill="none" strokeLinecap="round" />
          {range(7, (k) => (
            <ellipse key={k} cx="2" cy="-30" rx="21" ry="5" fill={k % 2 ? '#3f9a3a' : '#2e8231'} transform={`rotate(${k * 51 + p.a} 2 -26)`} />
          ))}
          <circle cx="2" cy="-26" r="3.5" fill="#5a3b1d" />
        </g>
      ))}
      <Vignette id="is-v" o={0.38} />
    </Svg>
  )
})

const Water = memo(function Water() {
  const d = useMemo(() => {
    const r = mul(31)
    return {
      caustics: range(16, () => ({ x: r() * W, y: r() * H, rx: 70 + r() * 150, ry: 30 + r() * 70, dl: r() * -14, du: 9 + r() * 10 })),
      ripples: range(9, () => ({ x: 80 + r() * (W - 160), y: 70 + r() * (H - 140), dl: r() * -9 })),
      pads: range(14, () => ({ x: r() < 0.5 ? r() * 190 : W - r() * 190, y: r() * H, r: 11 + r() * 15, a: r() * 360 })),
      reeds: range(40, () => ({ x: r() < 0.5 ? r() * 90 : W - r() * 90, y: r() * H, h: 22 + r() * 22 })),
    }
  }, [])
  return (
    <Svg>
      <defs>
        <radialGradient id="wt-bg" cx=".5" cy=".4" r=".85">
          <stop offset="0" stopColor="#2f8fd0" />
          <stop offset=".6" stopColor="#14609f" />
          <stop offset="1" stopColor="#08305f" />
        </radialGradient>
        <radialGradient id="wt-c">
          <stop offset="0" stopColor="#9fe6ff" stopOpacity=".5" />
          <stop offset="1" stopColor="#9fe6ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#wt-bg)" />
      {d.caustics.map((c, i) => (
        <ellipse key={i} className="gm-caustic" cx={c.x} cy={c.y} rx={c.rx} ry={c.ry} fill="url(#wt-c)" style={{ animationDelay: `${c.dl}s`, animationDuration: `${c.du}s` }} />
      ))}
      {d.ripples.map((p, i) => (
        <circle key={i} className="gm-ripple" cx={p.x} cy={p.y} r="60" fill="none" stroke="#d8f6ff" strokeWidth="2" style={{ animationDelay: `${p.dl}s` }} />
      ))}
      {d.reeds.map((p, i) => (
        <path key={i} d={`M${p.x} ${p.y}q3 ${-p.h / 2} 0 ${-p.h}`} stroke="#6b9a4a" strokeWidth="2" fill="none" opacity=".75" />
      ))}
      {d.pads.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.a})`}>
          <circle r={p.r} fill="#3d9a5a" stroke="#256a3b" strokeWidth="1.4" />
          <path d={`M0 0L${p.r} -3`} stroke="#14502a" strokeWidth="1.6" />
          {i % 4 === 0 && <circle r="4" cx="2" cy="1" fill="#ffd1e6" />}
        </g>
      ))}
      <Vignette id="wt-v" o={0.4} />
    </Svg>
  )
})

const Forest = memo(function Forest() {
  const d = useMemo(() => {
    const r = mul(41)
    const trees = []
    while (trees.length < 78) {
      const x = r() * W
      const y = r() * H
      const dx = (x - W / 2) / 360
      const dy = (y - H / 2) / 230
      if (dx * dx + dy * dy < 1 && r() < 0.92) continue // галявина посередині
      trees.push({ x, y, s: 0.8 + r() * 0.9, g: Math.floor(r() * 3) })
    }
    trees.sort((a, b) => a.y - b.y)
    return {
      trees,
      shrubs: range(70, () => ({ x: r() * W, y: r() * H, r: 6 + r() * 9 })),
      shrooms: range(14, () => ({ x: r() * W, y: r() * H })),
      logs: range(4, () => ({ x: 200 + r() * 880, y: 120 + r() * 560, a: r() * 180, w: 70 + r() * 40 })),
    }
  }, [])
  const greens = [['#1f5230', '#2b6c3b', '#3c8a49'], ['#1b4a2c', '#27663a', '#36824a'], ['#235a2a', '#327436', '#47934a']]
  return (
    <Svg>
      <defs>
        <radialGradient id="fo-bg" cx=".5" cy=".5" r=".7">
          <stop offset="0" stopColor="#5a8f3e" />
          <stop offset=".6" stopColor="#2f6a35" />
          <stop offset="1" stopColor="#173b21" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#fo-bg)" />
      {d.logs.map((l, i) => (
        <rect key={i} x={l.x} y={l.y} width={l.w} height="14" rx="7" fill="#6a4a2b" stroke="#3d2a17" strokeWidth="1.5" transform={`rotate(${l.a} ${l.x} ${l.y})`} />
      ))}
      {d.shrubs.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#2f7a3d" opacity=".75" />
      ))}
      {d.shrooms.map((s, i) => (
        <g key={i}>
          <rect x={s.x - 1.5} y={s.y} width="3" height="6" fill="#efe3c8" />
          <ellipse cx={s.x} cy={s.y} rx="6" ry="4" fill="#c4473a" />
          <circle cx={s.x - 2} cy={s.y - 1} r="1" fill="#fff" />
          <circle cx={s.x + 2} cy={s.y} r="1" fill="#fff" />
        </g>
      ))}
      {d.trees.map((t, i) => {
        const [a, b, c] = greens[t.g]
        return (
          <g key={i} transform={`translate(${t.x} ${t.y}) scale(${t.s})`}>
            <ellipse cx="9" cy="14" rx="38" ry="22" fill="#000" opacity=".28" />
            <circle cx="0" cy="0" r="34" fill={a} />
            <circle cx="-10" cy="-8" r="25" fill={b} />
            <circle cx="9" cy="-12" r="19" fill={c} />
            <circle cx="-6" cy="-16" r="8" fill="#9ed36a" opacity=".45" />
          </g>
        )
      })}
      <Vignette id="fo-v" o={0.5} />
    </Svg>
  )
})

const Mountains = memo(function Mountains() {
  const d = useMemo(() => {
    const r = mul(53)
    return {
      facets: range(70, (i) => ({ p: facet(r() * W, r() * H, 70 + r() * 110, r, 6), c: i % 2 ? '#8a8076' : '#4d463f', o: 0.14 + r() * 0.16 })),
      snow: range(8, () => ({ p: blob(r() * W, r() < 0.6 ? r() * 200 : 600 + r() * 200, 60 + r() * 100, r, 0.35, 11), o: 0.5 + r() * 0.3 })),
      boulders: range(30, () => ({ x: r() * W, y: r() * H, rx: 9 + r() * 20, a: r() * 360 })),
      cracks: range(14, () => crack(r() * W, r() * H, r, 6, 28)),
      scree: range(160, () => ({ x: r() * W, y: r() * H, r: 0.8 + r() * 1.6 })),
    }
  }, [])
  return (
    <Svg>
      <defs>
        <linearGradient id="mo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b8176" />
          <stop offset="1" stopColor="#4a433c" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#mo-bg)" />
      {d.facets.map((q, i) => (
        <path key={i} d={q.p} fill={q.c} opacity={q.o} />
      ))}
      {d.cracks.map((q, i) => (
        <path key={i} d={q} fill="none" stroke="#1f1b17" strokeWidth="2" opacity=".5" strokeLinejoin="round" />
      ))}
      {d.scree.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={p.r} fill="#2b2622" opacity=".5" />
      ))}
      {d.snow.map((s, i) => (
        <path key={i} d={s.p} fill="#f4f8fb" opacity={s.o} />
      ))}
      {d.boulders.map((b, i) => (
        <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${b.a})`}>
          <ellipse cx="4" cy="5" rx={b.rx} ry={b.rx * 0.7} fill="#000" opacity=".3" />
          <ellipse rx={b.rx} ry={b.rx * 0.74} fill="#8f8780" stroke="#3a342e" strokeWidth="1.4" />
          <ellipse cx={-b.rx * 0.25} cy={-b.rx * 0.22} rx={b.rx * 0.4} ry={b.rx * 0.22} fill="#c7c1b8" opacity=".5" />
        </g>
      ))}
      <Vignette id="mo-v" o={0.5} />
    </Svg>
  )
})

const Desert = memo(function Desert() {
  const d = useMemo(() => {
    const r = mul(67)
    const dunes = range(9, (i) => {
      const y = 40 + i * 92 + r() * 20
      let p = `M-20 ${y}`
      for (let x = 0; x <= W + 120; x += 160) p += `Q${x + 80} ${y + (r() - 0.5) * 90} ${x + 160} ${y + (r() - 0.5) * 30}`
      return { p: `${p}L${W + 40} ${H + 40}L-20 ${H + 40}Z`, light: i % 2 === 0 }
    })
    return {
      dunes,
      ripples: range(46, () => {
        const y = r() * H
        const x = r() * W
        return `M${x} ${y}q40 ${-6 - r() * 6} 80 0t80 0`
      }),
      cacti: range(7, () => ({ x: 60 + r() * (W - 120), y: 60 + r() * (H - 120), s: 0.8 + r() * 0.5 })),
      rocks: range(16, () => ({ x: r() * W, y: r() * H, rx: 6 + r() * 14 })),
      shrubs: range(28, () => ({ x: r() * W, y: r() * H })),
      bones: range(4, () => ({ x: 100 + r() * (W - 200), y: 100 + r() * (H - 200), a: r() * 180 })),
    }
  }, [])
  return (
    <Svg>
      <defs>
        <linearGradient id="de-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#efd18a" />
          <stop offset="1" stopColor="#c99a4b" />
        </linearGradient>
        <radialGradient id="de-sun" cx=".8" cy=".08" r=".7">
          <stop offset="0" stopColor="#fff5c8" stopOpacity=".75" />
          <stop offset="1" stopColor="#fff5c8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#de-bg)" />
      {d.dunes.map((q, i) => (
        <path key={i} d={q.p} fill={q.light ? '#f6dfa0' : '#b9873f'} opacity=".34" />
      ))}
      {d.ripples.map((q, i) => (
        <path key={i} d={q} fill="none" stroke="#a97a37" strokeWidth="1.4" opacity=".4" />
      ))}
      {d.shrubs.map((s, i) => (
        <path key={i} d={`M${s.x} ${s.y}l-8 -8m8 8l0 -12m0 12l8 -8`} stroke="#7a5a2a" strokeWidth="1.6" fill="none" opacity=".7" />
      ))}
      {d.rocks.map((s, i) => (
        <ellipse key={i} cx={s.x} cy={s.y} rx={s.rx} ry={s.rx * 0.7} fill="#9a7b52" stroke="#5f4526" strokeWidth="1.2" />
      ))}
      {d.bones.map((b, i) => (
        <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${b.a})`} opacity=".85">
          <path d="M-18 0Q0 -10 18 0M-14 6Q0 -2 14 6M-10 12Q0 5 10 12" stroke="#f0e6cf" strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
      ))}
      {d.cacti.map((c, i) => (
        <g key={i} transform={`translate(${c.x} ${c.y}) scale(${c.s})`}>
          <ellipse cx="6" cy="22" rx="20" ry="7" fill="#000" opacity=".2" />
          <rect x="-6" y="-26" width="12" height="48" rx="6" fill="#4f9a4a" stroke="#2c6a2d" strokeWidth="1.4" />
          <path d="M-6 -2h-9a4 4 0 0 1 -4 -4v-14a4 4 0 0 1 8 0v10h5z" fill="#4f9a4a" stroke="#2c6a2d" strokeWidth="1.2" />
          <path d="M6 6h9a4 4 0 0 0 4 -4v-14a4 4 0 0 0 -8 0v10h-5z" fill="#4f9a4a" stroke="#2c6a2d" strokeWidth="1.2" />
          <circle cx="0" cy="-27" r="2.4" fill="#ff8fb3" />
        </g>
      ))}
      <rect width={W} height={H} fill="url(#de-sun)" />
      <Vignette id="de-v" o={0.32} />
    </Svg>
  )
})

const Swamp = memo(function Swamp() {
  const d = useMemo(() => {
    const r = mul(79)
    return {
      mud: range(8, () => blob(r() * W, r() * H, 70 + r() * 90, r, 0.3, 11)),
      pools: range(8, () => {
        const cx = 90 + r() * (W - 180)
        const cy = 80 + r() * (H - 160)
        const rad = 60 + r() * 90
        return { p: blob(cx, cy, rad, mul(Math.floor(cx)), 0.28, 13), cx, cy, rad }
      }),
      pads: range(60, () => ({ x: r() * W, y: r() * H, r: 4 + r() * 6 })),
      trees: range(8, () => ({ x: 80 + r() * (W - 160), y: 80 + r() * (H - 160), s: 0.8 + r() * 0.6, a: r() * 360 })),
      reeds: range(55, () => ({ x: r() * W, y: r() * H, h: 18 + r() * 22, cat: r() < 0.3 })),
    }
  }, [])
  return (
    <Svg>
      <defs>
        <linearGradient id="sw-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4d5a28" />
          <stop offset="1" stopColor="#262f1a" />
        </linearGradient>
        <radialGradient id="sw-w" cx=".4" cy=".35" r=".8">
          <stop offset="0" stopColor="#4d8a78" />
          <stop offset="1" stopColor="#173e3a" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#sw-bg)" />
      {d.mud.map((p, i) => (
        <path key={i} d={p} fill="#4a3a22" opacity=".5" />
      ))}
      {d.pools.map((p, i) => (
        <g key={i}>
          <path d={p.p} fill="#1a2a1a" transform="translate(3 4)" opacity=".5" />
          <path d={p.p} fill="url(#sw-w)" stroke="#6b7d3a" strokeWidth="3" />
          <ellipse cx={p.cx - p.rad * 0.25} cy={p.cy - p.rad * 0.22} rx={p.rad * 0.35} ry={p.rad * 0.12} fill="#b6e6d0" opacity=".25" />
        </g>
      ))}
      {d.pads.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={p.r} fill="#86ad3c" opacity=".75" />
      ))}
      {d.reeds.map((p, i) => (
        <g key={i}>
          <path d={`M${p.x} ${p.y}q4 ${-p.h / 2} 0 ${-p.h}M${p.x + 4} ${p.y}q-3 ${-p.h / 2} 2 ${-p.h * 0.8}`} stroke="#b4a85a" strokeWidth="1.8" fill="none" />
          {p.cat && <ellipse cx={p.x} cy={p.y - p.h - 3} rx="2.6" ry="6" fill="#6a4a2b" />}
        </g>
      ))}
      {d.trees.map((t, i) => (
        <g key={i} transform={`translate(${t.x} ${t.y}) scale(${t.s})`} stroke="#15120c" strokeWidth="5" strokeLinecap="round" fill="none">
          <ellipse cx="8" cy="10" rx="26" ry="9" fill="#000" stroke="none" opacity=".25" />
          <path d="M0 8L0 -26M0 -10L-18 -26M0 -18L16 -34M-18 -26L-26 -34M16 -34L26 -36" />
          {range(5, (k) => (
            <circle key={k} cx={-20 + k * 9} cy={-34 + (k % 2) * 6} r="1.2" fill="#8aa84a" stroke="none" opacity=".5" />
          ))}
        </g>
      ))}
      <Vignette id="sw-v" o={0.55} />
    </Svg>
  )
})

const Arctic = memo(function Arctic() {
  const d = useMemo(() => {
    const r = mul(83)
    return {
      floes: range(11, () => ({ p: facet(100 + r() * (W - 200), 80 + r() * (H - 160), 130 + r() * 120, r, 9), l: r() < 0.5 })),
      cracks: range(18, () => crack(r() * W, r() * H, r, 5, 30)),
      drifts: range(10, () => blob(r() * W, r() * H, 40 + r() * 70, r, 0.4, 11, 0.5)),
      spikes: range(16, () => ({ x: r() * W, y: r() * H, h: 14 + r() * 18 })),
    }
  }, [])
  return (
    <Svg>
      <defs>
        <linearGradient id="ar-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3f8fbf" />
          <stop offset="1" stopColor="#1d5f93" />
        </linearGradient>
        <linearGradient id="ar-ice" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f2fbff" />
          <stop offset="1" stopColor="#b9e0f3" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#ar-bg)" />
      {d.floes.map((q, i) => (
        <g key={i}>
          <path d={q.p} fill="#0d3a63" opacity=".35" transform="translate(6 8)" />
          <path d={q.p} fill="url(#ar-ice)" stroke="#9fd0ea" strokeWidth="3" opacity={q.l ? 1 : 0.92} />
        </g>
      ))}
      {d.drifts.map((p, i) => (
        <path key={i} d={p} fill="#fff" opacity=".7" />
      ))}
      {d.cracks.map((q, i) => (
        <path key={i} d={q} fill="none" stroke="#6aa7cc" strokeWidth="1.8" opacity=".6" strokeLinejoin="round" />
      ))}
      {d.spikes.map((s, i) => (
        <path key={i} d={`M${s.x - 5} ${s.y}L${s.x} ${s.y - s.h}L${s.x + 5} ${s.y}Z`} fill="#dff3ff" stroke="#8cc3e0" strokeWidth="1.2" opacity=".9" />
      ))}
      <Vignette id="ar-v" o={0.28} />
    </Svg>
  )
})

export const TORCHES = [
  [70, 70], [W - 70, 70], [70, H - 70], [W - 70, H - 70], [W / 2, 44], [W / 2, H - 44],
]

const Dungeon = memo(function Dungeon() {
  const d = useMemo(() => {
    const r = mul(97)
    const tiles = []
    for (let y = 0; y < H; y += 80) for (let x = 0; x < W; x += 80) tiles.push({ x, y, c: 64 + Math.floor(r() * 22) })
    return {
      tiles,
      cracks: range(16, () => crack(r() * W, r() * H, r, 5, 24)),
      rubble: range(60, () => ({ x: r() * W, y: r() * H, r: 2 + r() * 4 })),
      pillars: [[240, 240], [1040, 240], [240, 560], [1040, 560]],
      bones: range(5, () => ({ x: 120 + r() * (W - 240), y: 120 + r() * (H - 240), a: r() * 180 })),
    }
  }, [])
  return (
    <Svg>
      <rect width={W} height={H} fill="#3c3832" />
      {d.tiles.map((t, i) => (
        <g key={i}>
          <rect x={t.x + 1.5} y={t.y + 1.5} width="77" height="77" fill={`rgb(${t.c + 12},${t.c + 6},${t.c - 2})`} />
          <path d={`M${t.x + 1.5} ${t.y + 78}V${t.y + 1.5}H${t.x + 78}`} fill="none" stroke="#7a736a" strokeWidth="1.2" opacity=".5" />
          <path d={`M${t.x + 78} ${t.y + 2}V${t.y + 78}H${t.x + 2}`} fill="none" stroke="#1a1713" strokeWidth="1.5" opacity=".55" />
        </g>
      ))}
      {d.cracks.map((q, i) => (
        <path key={i} d={q} fill="none" stroke="#14110e" strokeWidth="1.8" opacity=".6" strokeLinejoin="round" />
      ))}
      {d.rubble.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={p.r} fill="#6f685d" opacity=".7" />
      ))}
      {d.bones.map((b, i) => (
        <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${b.a})`} opacity=".8">
          <path d="M-14 0H14" stroke="#e6dcc4" strokeWidth="4" strokeLinecap="round" />
          <circle cx="-15" cy="-3" r="3" fill="#e6dcc4" />
          <circle cx="-15" cy="3" r="3" fill="#e6dcc4" />
          <circle cx="15" cy="-3" r="3" fill="#e6dcc4" />
          <circle cx="15" cy="3" r="3" fill="#e6dcc4" />
        </g>
      ))}
      {d.pillars.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x + 8} cy={y + 10} r="36" fill="#000" opacity=".35" />
          <circle cx={x} cy={y} r="34" fill="#2a2723" stroke="#12100d" strokeWidth="3" />
          <circle cx={x} cy={y} r="24" fill="#4a463f" stroke="#6a655b" strokeWidth="1.5" />
          <circle cx={x - 6} cy={y - 6} r="8" fill="#6c675d" opacity=".5" />
        </g>
      ))}
      <rect width={W} height="40" fill="#1b1815" />
      <rect y={H - 40} width={W} height="40" fill="#1b1815" />
      <rect width="40" height={H} fill="#1b1815" />
      <rect x={W - 40} width="40" height={H} fill="#1b1815" />
      {range(33, (i) => (
        <path key={i} d={`M${i * 40} 0V40M${i * 40} ${H - 40}V${H}`} stroke="#2e2a25" strokeWidth="2" />
      ))}
      <Vignette id="du-v" o={0.78} />
    </Svg>
  )
})

const Ruins = memo(function Ruins() {
  const d = useMemo(() => {
    const r = mul(103)
    return {
      moss: range(16, () => blob(r() * W, r() * H, 70 + r() * 110, r, 0.35, 11)),
      slabs: range(48, () => ({ x: 60 + r() * (W - 120), y: 60 + r() * (H - 120), w: 40 + r() * 60, h: 30 + r() * 40, a: (r() - 0.5) * 24 })),
      walls: range(9, () => {
        const x = 100 + r() * (W - 280)
        const y = 80 + r() * (H - 200)
        const horiz = r() < 0.5
        const parts = []
        let k = 0
        while (k < 6) {
          if (r() > 0.28) parts.push({ x: horiz ? x + k * 34 : x, y: horiz ? y : y + k * 34 })
          k++
        }
        return parts
      }),
      pillars: range(8, () => ({ x: 80 + r() * (W - 160), y: 80 + r() * (H - 160), broken: r() < 0.5 })),
      fallen: range(3, () => ({ x: 200 + r() * 880, y: 120 + r() * 560, a: r() * 180 })),
    }
  }, [])
  return (
    <Svg>
      <defs>
        <linearGradient id="ru-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5b7c45" />
          <stop offset="1" stopColor="#3b5530" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#ru-bg)" />
      {d.slabs.map((s, i) => (
        <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx="3" fill={i % 3 ? '#a39e8a' : '#8c8774'} stroke="#5d594b" strokeWidth="1.5" opacity=".78" transform={`rotate(${s.a} ${s.x + s.w / 2} ${s.y + s.h / 2})`} />
      ))}
      {d.moss.map((p, i) => (
        <path key={i} d={p} fill="#3f7a35" opacity=".45" />
      ))}
      {d.walls.flat().map((p, i) => (
        <g key={i}>
          <rect x={p.x + 3} y={p.y + 4} width="32" height="32" fill="#000" opacity=".3" />
          <rect x={p.x} y={p.y} width="32" height="32" rx="2" fill="#b3ad98" stroke="#5d594b" strokeWidth="2" />
          <path d={`M${p.x + 4} ${p.y + 10}h18M${p.x + 10} ${p.y + 22}h18`} stroke="#8c8774" strokeWidth="1.5" />
        </g>
      ))}
      {d.fallen.map((f, i) => (
        <g key={i} transform={`translate(${f.x} ${f.y}) rotate(${f.a})`}>
          <rect x="-48" y="-12" width="96" height="24" rx="10" fill="#b8b29d" stroke="#5d594b" strokeWidth="2" />
          {[-30, -10, 10, 30].map((x) => (
            <path key={x} d={`M${x} -12V12`} stroke="#8c8774" strokeWidth="2" />
          ))}
        </g>
      ))}
      {d.pillars.map((p, i) => (
        <g key={i}>
          <circle cx={p.x + 6} cy={p.y + 8} r="26" fill="#000" opacity=".3" />
          <circle cx={p.x} cy={p.y} r="24" fill="#c2bca6" stroke="#5d594b" strokeWidth="2.5" />
          <circle cx={p.x} cy={p.y} r="15" fill="#a8a28d" stroke="#7a7563" strokeWidth="1.5" />
          {p.broken && <path d={`M${p.x - 24} ${p.y}L${p.x - 8} ${p.y - 6}L${p.x - 2} ${p.y + 6}L${p.x + 12} ${p.y - 3}L${p.x + 24} ${p.y + 2}`} fill="none" stroke="#3a3830" strokeWidth="2.2" />}
        </g>
      ))}
      <Vignette id="ru-v" o={0.5} />
    </Svg>
  )
})

const Volcano = memo(function Volcano() {
  const d = useMemo(() => {
    const r = mul(113)
    const river = (y0) => {
      let p = `M-30 ${y0}`
      for (let x = 0; x < W + 120; x += 150) p += `Q${x + 75} ${y0 + (r() - 0.5) * 220} ${x + 150} ${y0 + (r() - 0.5) * 110}`
      return p
    }
    return {
      rocks: range(60, (i) => ({ p: facet(r() * W, r() * H, 30 + r() * 80, r, 6), c: i % 2 ? '#2b221e' : '#150f0d', o: 0.5 })),
      rivers: [river(180), river(430), river(660)],
      pool: blob(980, 220, 120, r, 0.2, 14),
      cracks: range(16, () => crack(r() * W, r() * H, r, 5, 26)),
      boulders: range(16, () => ({ x: r() * W, y: r() * H, rx: 8 + r() * 15 })),
    }
  }, [])
  return (
    <Svg>
      <defs>
        <linearGradient id="vo-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a1f1b" />
          <stop offset="1" stopColor="#120c0b" />
        </linearGradient>
        <filter id="vo-blur"><feGaussianBlur stdDeviation="9" /></filter>
        <radialGradient id="vo-pool" cx=".5" cy=".5" r=".6">
          <stop offset="0" stopColor="#fff2a0" />
          <stop offset=".45" stopColor="#ff8a1f" />
          <stop offset="1" stopColor="#c8300d" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#vo-bg)" />
      {d.rocks.map((q, i) => (
        <path key={i} d={q.p} fill={q.c} opacity={q.o} />
      ))}
      <g className="gm-lava">
        {d.rivers.map((p, i) => (
          <g key={i}>
            <path d={p} fill="none" stroke="#ff5a1f" strokeWidth="64" strokeLinecap="round" opacity=".45" filter="url(#vo-blur)" />
            <path d={p} fill="none" stroke="#3a1a10" strokeWidth="40" strokeLinecap="round" />
            <path d={p} fill="none" stroke="#ff5a1f" strokeWidth="26" strokeLinecap="round" />
            <path d={p} fill="none" stroke="#ffd24a" strokeWidth="9" strokeLinecap="round" strokeDasharray="30 22" className="gm-lava-flow" />
          </g>
        ))}
        <path d={d.pool} fill="#ff5a1f" opacity=".5" filter="url(#vo-blur)" />
        <path d={d.pool} fill="url(#vo-pool)" stroke="#3a1a10" strokeWidth="8" />
        {d.cracks.map((q, i) => (
          <path key={i} d={q} fill="none" stroke="#ff8a1f" strokeWidth="2.2" opacity=".75" strokeLinejoin="round" />
        ))}
      </g>
      {d.boulders.map((b, i) => (
        <g key={i}>
          <ellipse cx={b.x} cy={b.y} rx={b.rx} ry={b.rx * 0.75} fill="#201815" stroke="#ff6a2a" strokeWidth="1.2" opacity=".95" />
          <ellipse cx={b.x - b.rx * 0.3} cy={b.y - b.rx * 0.25} rx={b.rx * 0.35} ry={b.rx * 0.18} fill="#5a463d" opacity=".6" />
        </g>
      ))}
      <Vignette id="vo-v" o={0.6} />
    </Svg>
  )
})

const Void = memo(function Void() {
  const d = useMemo(() => {
    const r = mul(127)
    return {
      neb: range(7, (i) => ({ x: r() * W, y: r() * H, rx: 140 + r() * 220, ry: 90 + r() * 140, c: ['#7a3fe0', '#d04fc0', '#3f8fe0', '#5a2fa8'][i % 4], dl: r() * -20, du: 22 + r() * 18 })),
      shards: range(11, () => ({ p: facet(60 + r() * (W - 120), 60 + r() * (H - 120), 28 + r() * 56, r, 6), dl: r() * -10 })),
      arcs: range(7, (i) => {
        const y = 90 + i * 100
        return `M-20 ${y}C${W * 0.25} ${y - 140 + r() * 80} ${W * 0.7} ${y + 140 - r() * 80} ${W + 20} ${y}`
      }),
    }
  }, [])
  return (
    <Svg>
      <defs>
        <radialGradient id="vd-bg" cx=".5" cy=".5" r=".8">
          <stop offset="0" stopColor="#24124d" />
          <stop offset=".7" stopColor="#0c0720" />
          <stop offset="1" stopColor="#04020c" />
        </radialGradient>
        <filter id="vd-blur"><feGaussianBlur stdDeviation="46" /></filter>
        <linearGradient id="vd-arc" x1="0" x2="1">
          <stop offset="0" stopColor="#8fe3ff" stopOpacity="0" />
          <stop offset=".5" stopColor="#b79bff" stopOpacity=".85" />
          <stop offset="1" stopColor="#ff7bd0" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#vd-bg)" />
      <g filter="url(#vd-blur)">
        {d.neb.map((n, i) => (
          <ellipse key={i} className="gm-neb" cx={n.x} cy={n.y} rx={n.rx} ry={n.ry} fill={n.c} opacity=".5" style={{ animationDelay: `${n.dl}s`, animationDuration: `${n.du}s` }} />
        ))}
      </g>
      {d.arcs.map((p, i) => (
        <path key={i} className="gm-arc" d={p} fill="none" stroke="url(#vd-arc)" strokeWidth="1.6" style={{ animationDelay: `${-i * 1.7}s` }} />
      ))}
      {d.shards.map((q, i) => (
        <g key={i} className="gm-shard" style={{ animationDelay: `${q.dl}s` }}>
          <path d={q.p} fill="#1b1040" stroke="#a47bff" strokeWidth="1.6" opacity=".92" />
          <path d={q.p} fill="none" stroke="#8fe3ff" strokeWidth=".8" opacity=".5" transform="translate(-2 -2)" />
        </g>
      ))}
      <Vignette id="vd-v" o={0.5} />
    </Svg>
  )
})

const ART = {
  glade: () => <ImgArt name="arena-forest" pos="50% 62%" />,
  weave: () => <ImgArt name="sphere-weave" pos="50% 40%" />,
  meadow: Meadow,
  island: Island,
  water: Water,
  forest: Forest,
  mountains: Mountains,
  desert: Desert,
  swamp: Swamp,
  arctic: Arctic,
  dungeon: Dungeon,
  ruins: Ruins,
  volcano: Volcano,
  void: Void,
}
export const LocationArt = memo(function LocationArt({ id }) {
  const A = ART[id] || ART.glade
  return <A />
})

// ───────────── Анімовані ефекти ─────────────
const Particles = memo(function Particles({ n, seed, cls }) {
  const items = useMemo(() => {
    const r = mul(seed)
    return range(n, () => ({ x: r() * 100, y: r() * 100, s: r(), d: r(), l: r() }))
  }, [n, seed])
  return items.map((p, i) => <i key={i} className={`gm-p ${cls}`} style={{ '--x': `${p.x}%`, '--y': `${p.y}%`, '--s': p.s, '--d': p.d, '--l': p.l }} />)
})
const Many = ({ n, cls }) => range(n, (i) => <b key={i} className={cls} style={{ '--i': i }} />)

const FxKind = memo(function FxKind({ k }) {
  switch (k) {
    case 'motes': return <Particles n={28} seed={3} cls="motes" />
    case 'stars': return <Particles n={90} seed={5} cls="stars" />
    case 'snow': return <Particles n={80} seed={7} cls="snow" />
    case 'bubbles': return <Particles n={18} seed={9} cls="bubbles" />
    case 'ember': return <Particles n={38} seed={13} cls="ember" />
    case 'dust': return <Particles n={36} seed={17} cls="dust" />
    case 'sand': return <Particles n={30} seed={19} cls="sand" />
    case 'beams': return <div className="gm-beams"><Many n={5} cls="gm-beam" /></div>
    case 'cloud': return <Many n={3} cls="gm-cloudsh" />
    case 'fog': return <Many n={5} cls="gm-fogb" />
    case 'aurora': return <div className="gm-aurora"><Many n={3} cls="gm-aur" /></div>
    case 'lava': return <div className="gm-lavapulse" />
    case 'torch': return TORCHES.map(([x, y], i) => <b key={i} className="gm-torch" style={{ left: x, top: y, '--i': i }} />)
    case 'waves':
      return range(6, (i) => (
        <svg key={i} className="gm-wave" style={{ '--i': i }} viewBox="0 0 2560 40" preserveAspectRatio="none" aria-hidden="true">
          <path d={`M0 20${'q40 -18 80 0t80 0'.repeat(1)}${range(15, () => 't80 0 80 0').join('')}${range(16, () => 't80 0').join('')}`} fill="none" stroke="#e8fbff" strokeWidth="2.4" />
        </svg>
      ))
    default: return null
  }
})

export const Fx = memo(function Fx({ kinds }) {
  return (
    <div className="gm-fx" aria-hidden="true">
      {kinds.map((k) => (
        <FxKind key={k} k={k} />
      ))}
    </div>
  )
})

// Карта світу на все полотно: малюнок локації + ефекти + легке забарвлення світу (Сонце — тепле, Сплетіння — фіолетове)
export const Zone = memo(function Zone({ world, loc, fx }) {
  const info = LOC_BY_ID[loc] || LOC_BY_ID.glade
  return (
    <div className={`gm-zone ${world}`}>
      <LocationArt id={loc} />
      {fx && <Fx kinds={info.fx} />}
      <div className="gm-zone-tint" />
    </div>
  )
})

// ───────────── Сонце та Велике сплетіння сфер ─────────────
export const SunEmblem = memo(function SunEmblem({ size }) {
  return (
    <div className="gm-sun" style={{ width: size, height: size, '--sz': `${size}px` }}>
      <div className="gm-sun-halo" />
      <div className="gm-sun-rays" />
      <div className="gm-sun-rays r2" />
      <div className="gm-sun-ring" />
      <div className="gm-sun-orbit">
        {range(9, (i) => (
          <i key={i} style={{ '--a': `${i * 40}deg` }} />
        ))}
      </div>
      <div className="gm-sun-core" />
    </div>
  )
})

export const WeaveEmblem = memo(function WeaveEmblem({ size }) {
  const nodes = useMemo(() => {
    const out = []
    for (const a of [0, 60, 120]) {
      for (const t of [0.4, 2.3, 4.2]) {
        const x = 104 * Math.cos(t)
        const y = 40 * Math.sin(t)
        const ar = (a * Math.PI) / 180
        out.push([x * Math.cos(ar) - y * Math.sin(ar), x * Math.sin(ar) + y * Math.cos(ar)])
      }
    }
    return out
  }, [])
  return (
    <div className="gm-weave" style={{ width: size, height: size }}>
      <svg viewBox="-120 -120 240 240" aria-hidden="true">
        <defs>
          <linearGradient id="gw-a" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#8fe3ff" />
            <stop offset=".5" stopColor="#a47bff" />
            <stop offset="1" stopColor="#ff7bd0" />
          </linearGradient>
          <radialGradient id="gw-core" cx=".4" cy=".35">
            <stop offset="0" stopColor="#fff" />
            <stop offset=".4" stopColor="#b79bff" />
            <stop offset="1" stopColor="#3a1f8a" />
          </radialGradient>
          <radialGradient id="gw-glow">
            <stop offset="0" stopColor="#a47bff" stopOpacity=".6" />
            <stop offset="1" stopColor="#a47bff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle r="118" fill="url(#gw-glow)" className="gm-weave-glow" />
        <g className="gm-weave-spin a">
          {[0, 60, 120].map((a) => (
            <ellipse key={a} rx="104" ry="40" transform={`rotate(${a})`} fill="none" stroke="url(#gw-a)" strokeWidth="2.2" />
          ))}
          {nodes.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="4.6" fill="#fff" className="gm-weave-node" style={{ animationDelay: `${-i * 0.37}s` }} />
          ))}
        </g>
        <g className="gm-weave-spin b">
          {[30, 90, 150].map((a) => (
            <ellipse key={a} rx="86" ry="30" transform={`rotate(${a})`} fill="none" stroke="url(#gw-a)" strokeWidth="1.4" opacity=".7" />
          ))}
        </g>
        <circle r="24" fill="url(#gw-core)" className="gm-weave-core" />
      </svg>
    </div>
  )
})

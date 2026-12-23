// Живий дим головного екрана: кубик підсвічує його зсередини, а кидок пускає крізь нього хвилю світла.
// Малюється в чверть роздільної здатності, тільки поки екран видно. Без WebGL лишається звичайний фон.
import { useEffect, useRef } from 'react'
import { reduced } from './fxKit'
import { makeGL, NOISE } from './glKit'

const FS = `
uniform float t, asp, wave, pow_; uniform vec2 ptr, die; uniform vec3 hue;
in vec2 v; out vec4 o;
${NOISE}
float spark(vec2 q, float k, float sp){ q = q*k+vec2(sin(t*.35+k+q.y*2.)*.35,t*sp); vec2 i=floor(q), f=fract(q)-.5; float a=h(i), b=h(i+7.7); vec2 c=(vec2(b,h(i+3.1))-.5)*.7; return (1.-smoothstep(0.,.07*b+.02,length(f-c)))*step(.72,a)*(.55+.45*sin(t*(2.+a*5.)+b*6.3)); }
void main(){
  vec2 p = v, m = ptr*.02, q = vec2(p.x*asp,p.y);
  float n1 = fbm(q*1.5+vec2(t*.022,-t*.04)+m), n = fbm(q*2.1+n1*1.9+vec2(-t*.035,t*.014)+m*2.5), n3 = fbm(q*4.6-n*1.6+vec2(t*.05,-t*.07)+m*5.);
  n = clamp((n-.2)*1.6,0.,1.);
  vec2 L = (p-die)*vec2(asp,1.); float d = length(L), a = atan(L.y,L.x);
  vec3 violet = vec3(.2,.1,.4), wine = vec3(.32,.05,.11);
  vec3 c = mix(violet,wine,smoothstep(.1,1.05,p.y+.5*(n1-.5)-p.x*.35))*n*n*.52;
  float fl = .92+.05*sin(t*2.3)+.03*sin(t*7.1+n1*4.);
  c += hue*exp(-d*3.1)*fl*(.05+n*.27+n3*.1)*(1.+pow_*.9);
  float ray = pow(ns(vec2(a*3.1+t*.06,t*.09))*.6+ns(vec2(a*7.3-t*.05,4.))*.4,3.)*exp(-d*1.7)*smoothstep(.05,.3,d);
  c += hue*ray*(.42+pow_*.8)*(.4+n*.9);
  // хвиля від кидка
  float w = (d-wave*1.7)*7.; c += hue*exp(-w*w)*(1.-wave)*(.08+n*.4)*step(.001,wave);
  c += mix(violet,hue,.35)*smoothstep(.55,1.,p.y)*n3*n*.34;
  c += vec3(1.,.62,.3)*(spark(q,7.,.45)*.5+spark(q+2.7,13.,.75)*.3)*(.35+n);
  c = clamp(c*(1.-smoothstep(.74,1.,p.y))*smoothstep(-.02,.1,p.y),0.,1.);
  o = vec4(c,max(c.r,max(c.g,c.b)));
}`

export default function HeroFog() {
  const ref = useRef(null)
  useEffect(() => {
    if (reduced()) return
    // щоразу нове полотно: у StrictMode ефект запускається двічі, а вимкнений WebGL на старому полотні вже не оживає
    const cv = document.createElement('canvas')
    cv.className = 'hero-fog'
    ref.current.append(cv)
    const G = makeGL(cv, FS, { alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' })
    if (!G) {
      cv.remove()
      return
    }
    const { gl, u } = G
    let k = 0.5
    let raf = 0
    let seen = true
    let last = 0
    let slow = 0
    let from = 0 // коли пішла хвиля
    let pow = 0
    let hue = [1, 0.7, 0.32]
    let want = hue
    const P = { x: 0, y: 0, tx: 0, ty: 0 }
    const fit = () => {
      const W = cv.clientWidth
      const H = cv.clientHeight
      cv.width = Math.max(2, Math.round(W * k))
      cv.height = Math.max(2, Math.round(H * k))
      gl.viewport(0, 0, cv.width, cv.height)
      const b = cv.getBoundingClientRect()
      const d = document.querySelector('.hero .d20')?.getBoundingClientRect()
      gl.uniform1f(u('asp'), W / H)
      gl.uniform2f(u('die'), d ? (d.left + d.width / 2 - b.left) / W : 0.68, d ? (d.top + d.height / 2 - b.top) / H : 0.42)
    }
    const frame = (now) => {
      raf = 0
      if (!seen || document.hidden) return
      raf = requestAnimationFrame(frame)
      const dt = now - last
      if (dt < 30) return // 30 кадрів на секунду вистачає
      last = now
      if (dt < 400) {
        slow = slow * 0.94 + (dt > 70 ? 0.06 : 0)
        if (slow > 0.5) {
          slow = 0
          if (k > 0.2) {
            k *= 0.55
            fit()
          } else {
            // дуже слабкий пристрій: лишаємо нерухомий дим
            cancelAnimationFrame(raf)
            raf = -1
          }
        }
      }
      const age = from ? (now - from) / 1000 : 9
      pow += ((age < 0.5 ? 1 : 0) - pow) * 0.08
      hue = hue.map((x, i) => x + (want[i] - x) * 0.05)
      if (age > 3.4) want = [1, 0.7, 0.32]
      P.x += (P.tx - P.x) * 0.04
      P.y += (P.ty - P.y) * 0.04
      gl.uniform1f(u('t'), now / 1000)
      gl.uniform1f(u('pow_'), pow)
      gl.uniform1f(u('wave'), age < 1.5 ? age / 1.5 : 0)
      gl.uniform2f(u('ptr'), P.x, P.y)
      gl.uniform3fv(u('hue'), hue)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    const wake = () => {
      if (raf === 0) raf = requestAnimationFrame(frame)
    }
    fit()
    wake()
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      if (seen) wake()
    })
    io.observe(cv)
    const ro = new ResizeObserver(fit)
    ro.observe(cv)
    const move = (e) => {
      P.tx = (e.clientX / window.innerWidth - 0.5) * 2
      P.ty = (e.clientY / window.innerHeight - 0.5) * 2
    }
    // кубик ліг: 20 — золотий спалах, 1 — червоний, решта — звичайна хвиля
    const hit = (e) => {
      from = performance.now()
      want = e.detail === 20 ? [1, 0.86, 0.42] : e.detail === 1 ? [1, 0.16, 0.12] : [1, 0.7, 0.32]
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('d20', hit)
    document.addEventListener('visibilitychange', wake)
    requestAnimationFrame(() => cv.classList.add('on'))
    return () => {
      cancelAnimationFrame(raf)
      raf = -1
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('pointermove', move)
      window.removeEventListener('d20', hit)
      document.removeEventListener('visibilitychange', wake)
      cv.remove()
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [])
  return <div ref={ref} style={{ display: 'contents' }} aria-hidden="true" />
}

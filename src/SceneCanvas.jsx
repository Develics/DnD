import { useEffect, useRef, useState } from 'react'
import { clamp, reduced } from './fxKit'
import { makeGL, NOISE, texture } from './glKit'
import { PLAIN } from './sceneLook'
import './classfx.css'

/* Малює сцену {dur, draw(ctx, t)} на весь екран один раз і прибирає себе. Спільне для класів і богів.
   Сцена малюється на звичайному полотні, а WebGL додає кіно: дим, який вона освітлює, сяйво, проміння, порошинки й удари камери.
   Без WebGL грає сама сцена. Клік або клавіша пропускає решту. */
const FS = `
uniform sampler2D S; uniform float t, asp, veil, burn, hit, zoom, rays, all; uniform vec2 shake, light, seed; uniform vec3 tint, warm;
in vec2 v; out vec4 o;
${NOISE}
vec3 soft(vec2 p, float l){ vec2 s = exp2(l)*.55/vec2(textureSize(S,0)); return (textureLod(S,p+s*vec2(.9,.4),l).rgb+textureLod(S,p+s*vec2(-.4,.9),l).rgb+textureLod(S,p+s*vec2(-.9,-.4),l).rgb+textureLod(S,p+s*vec2(.4,-.9),l).rgb)*.25; }
float dust(vec2 q, float k, float sp){ q = q*k+vec2(sin(t*.2+k)*.5,t*sp); vec2 i=floor(q), f=fract(q)-.5; float a=h(i), b=h(i+9.1); vec2 c=(vec2(b,h(i+4.7))-.5)*.7; return smoothstep(.1*b+.02,0.,length(f-c))*step(.62,a)*(.5+.5*sin(t*(1.5+a*4.)+b*6.3)); }
void main(){
  vec2 p = (v-.5)/zoom+.5+shake, d = p-.5;
  vec4 s = texture(S,p);
  if (hit>.02) { float c = hit*.011; s.r = texture(S,p+d*c).r; s.b = texture(S,p-d*c).b; }
  vec3 b2 = soft(p,2.), b4 = soft(p,4.), b6 = soft(p,6.), b7 = soft(p,7.6);
  vec3 bloom = b2*.22+b4*.34+b6*.42;
  vec2 q = vec2(p.x*asp,p.y);
  vec2 qs = q+seed; float n1 = fbm(qs*2.1+vec2(t*.06,-t*.09)), n = fbm(qs*2.5+n1*1.7+vec2(-t*.08,t*.05)); n = clamp((n-.18)*1.55,0.,1.);
  vec2 L = light-p; vec3 ray = vec3(0.); float w = 1.; vec2 r = p, st = L/13.;
  for (int i=0;i<12;i++){ r += st; ray += textureLod(S,r,3.6).rgb*w; w *= .88; }
  ray *= rays*.115*(.35+n1);
  float far = length(L*vec2(asp,1.));
  vec3 lit = b6*.9+b7*1.7, smoke = tint*(.04+.36*n*n)+tint*exp(-far*2.1)*(.14+.42*n)+lit*(.05+.62*n)*(1.-lit*.45);
  float edge = dot(d,d);
  float a = veil*mix(.9,.985,clamp(edge*2.6+n*.35,0.,1.));
  a *= smoothstep(burn*1.35-.32,burn*1.35,n*.8+edge*.35+.02);
  smoke *= 1.-edge*.9;
  vec3 c = smoke*a;
  float rim = burn>0. ? smoothstep(.0,.5,a/max(veil,.01))*smoothstep(1.,.5,a/max(veil,.01)) : 0.;
  c += warm*rim*.35*veil;
  c = c*(1.-s.a*.94)+s.rgb*.95;
  // сяйво лягає навколо яскравих речей, а не поверх них
  c += max(bloom-.03,0.)*(.72+hit*.9)*(1.-s.a*.86)+ray*(1.-s.a*.7);
  c += warm*(dust(q,9.,.35)*.5+dust(q+3.3,17.,.6)*.35)*(.25+b7.g*2.+n*.5)*max(veil,.35)*(1.-s.a);
  c += warm*hit*hit*.045*veil;
  // м’яка межа яскравості: колір не вибілюється
  float m = max(max(c.r,c.g),max(c.b,.001)), m2 = m<.62 ? m : .62+.38*(1.-exp((.62-m)/.38)); c *= m2/m;
  float al = clamp(max(a+s.a*(1.-a),max(c.r,max(c.g,c.b))),0.,1.);
  o = vec4(c,al)*all;
}`

let shared
export const kit = () => {
  if (shared !== undefined) return shared
  const cv = document.createElement('canvas')
  cv.className = 'cl-intro'
  shared = makeGL(cv, FS, { alpha: true, premultipliedAlpha: true }, () => (shared = null))
  if (shared) shared.gl.pixelStorei(shared.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  return shared
}
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// Один кадр кіно: намальоване полотно src → екран. Окремо, щоб сцени можна було перевіряти покадрово.
export function cinema(G, src, look, t, dur, all = 1) {
  const { gl, u, cv } = G
  gl.viewport(0, 0, cv.width, cv.height)
  G.tex = texture(gl, src, { tex: G.tex })
  const hit = look.hits.reduce((m, [at, k]) => (t >= at ? m + k * Math.exp((at - t) * 5.5) : m), 0)
  gl.uniform1f(u('t'), t)
  gl.uniform1f(u('asp'), src.width / src.height)
  gl.uniform1f(u('veil'), smooth(0, 0.35, t) * 0.98)
  gl.uniform1f(u('burn'), smooth(dur - 1.15, dur - 0.05, t))
  gl.uniform1f(u('hit'), hit)
  gl.uniform1f(u('zoom'), 1 + 0.055 * (1 - (1 - t / dur) ** 2) + hit * 0.014)
  gl.uniform1f(u('rays'), look.rays)
  gl.uniform1f(u('all'), all)
  gl.uniform2f(u('shake'), Math.sin(t * 83) * hit * 0.006, Math.cos(t * 67) * hit * 0.008)
  gl.uniform2f(u('seed'), G.seed || 0, (G.seed || 0) * 0.7)
  gl.uniform2fv(u('light'), look.light)
  gl.uniform3fv(u('tint'), look.tint)
  gl.uniform3fv(u('warm'), look.warm)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
}

export default function SceneCanvas({ make, look = PLAIN }) {
  const ref = useRef(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!make || reduced()) {
      setDone(true)
      return undefined
    }
    const box = ref.current
    const W = window.innerWidth
    const H = window.innerHeight
    const k = Math.min(1.5, window.devicePixelRatio || 1, 1920 / W)
    const cv = document.createElement('canvas')
    cv.className = 'cl-intro'
    cv.width = Math.round(W * k)
    cv.height = Math.round(H * k)
    const ctx = cv.getContext('2d')
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0)
    const scene = make(W, H)
    let G = kit()
    if (G) {
      G.cv.width = cv.width
      G.cv.height = cv.height
      G.seed = Math.random() * 40 // дим щоразу інший
    }
    box.append(G ? G.cv : cv)
    let raf
    let t0
    let prev = 0
    let slow = 0
    let skip = 0
    const frame = (now) => {
      if (t0 === undefined) t0 = now
      const t = (now - t0) / 1000
      const out = skip ? clamp(1 - (now - skip) / 280) : clamp((scene.dur - t) / 0.4)
      if (t >= scene.dur || !out) {
        setDone(true)
        return
      }
      ctx.save()
      ctx.clearRect(0, 0, W, H)
      scene.draw(ctx, t)
      ctx.restore()
      if (G) cinema(G, cv, look, t, scene.dur, out)
      else cv.style.opacity = String(out) // м’яке згасання наприкінці
      // слабка відеокарта: спершу дрібніше, потім зовсім без кіно
      const dt = now - prev
      prev = now
      if (G && t > 0.25 && dt < 500) {
        slow = slow * 0.86 + (dt > 55 ? 0.14 : 0)
        if (slow > 0.55) {
          slow = 0
          if (G.cv.width > cv.width * 0.6) {
            G.cv.width = Math.round(cv.width * 0.5)
            G.cv.height = Math.round(cv.height * 0.5)
          } else {
            G.cv.replaceWith(cv)
            G = null
          }
        }
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    const cut = () => {
      skip ||= performance.now()
    }
    // перший клік — це той, яким відкрили вікно, тому слухаємо трохи згодом
    const late = setTimeout(() => {
      window.addEventListener('pointerdown', cut)
      window.addEventListener('wheel', cut, { passive: true })
      window.addEventListener('keydown', cut)
    }, 350)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(late)
      window.removeEventListener('pointerdown', cut)
      window.removeEventListener('wheel', cut)
      window.removeEventListener('keydown', cut)
      G?.cv.remove()
      cv.remove()
    }
  }, [make, look])

  if (done) return null
  return <div ref={ref} className="cl-intro" aria-hidden="true" />
}

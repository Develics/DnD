// «Жива» картинка: персонаж дихає, рухає крилами, волоссям і тканиною, а фон позаду пливе окремо.
// Один спільний WebGL малює всі картки по черзі, тому їх може бути скільки завгодно. Без WebGL лишається звичайна картинка.
import { useEffect, useRef } from 'react'
import { LIVE } from './livePics'
import { reduced } from './fxKit'
import { makeGL, NOISE, texture } from './glKit'
import { imageMap } from './assetMap'

const maps = imageMap(import.meta.glob('./assets/live/*', { eager: true, query: '?url', import: 'default' }))
const MAX = 12

const FS = `
uniform sampler2D I, M, B; uniform vec4 crop; uniform float t, asp, par, solid_; uniform vec2 ptr, lift; uniform int n;
uniform vec4 A[${MAX}], P[${MAX}], D[${MAX}]; uniform float K[${MAX}];
uniform vec4 br; uniform float brA; uniform vec4 bgm, aura, glow, fog; uniform float fogY;
in vec2 v; out vec4 o;
${NOISE}
vec2 disp(vec2 p, float L){
  vec2 s = vec2(0.);
  for (int i=0;i<n;i++){
    if (P[i].w<1.5 && P[i].w!=L) continue;
    float r = length((p-A[i].xy)/A[i].zw); if (r>=1.) continue;
    float w = smoothstep(1.,.3,r), a = t*D[i].z+D[i].w; vec2 u = (p-P[i].xy)*vec2(asp,1.);
    if (K[i]<.5) { float an=P[i].z*sin(a), c=cos(an), q=sin(an); s += (((mat2(c,q,-q,c)*u)-u)/vec2(asp,1.) + D[i].xy*sin(a*1.13+1.1))*w; }
    else { float d=length(u); s += D[i].xy*sin(a-d*K[i])*w*smoothstep(0.,.22,d); }
  }
  return s;
}
void main(){
  vec2 p = crop.xy+v*crop.zw;
  vec2 f = p - disp(p,0.); float w = smoothstep(1.,.2,length((p-br.xy)/br.zw)); f -= (p-br.xy)*brA*sin(t*1.45)*w; f -= lift*vec2(sin(t*.6),sin(t*.9));
  float dep = texture(M, clamp(f,.002,.998)).g; f += ptr*(dep*.02+.004)*par; f = clamp(f,.002,.998);
  vec3 m = texture(M,f).rgb, c = texture(I,f).rgb; float gl = m.b;
  if (solid_<.5){
    vec2 b = (p-.5)*(1.-bgm.z*(.55+.45*sin(t*.19)))+.5; b += bgm.xy*vec2(sin(t*.16),cos(t*.12)); b += (vec2(fbm(p*5.+t*.12),fbm(p*5.+20.-t*.1))-.5)*bgm.w*2.;
    b = clamp(b - disp(p,1.) - ptr*.012*par,.002,.998);
    vec3 mb = texture(M,b).rgb; float under = smoothstep(.01,.22,max(mb.r,textureLod(M,b,2.).r));
    vec3 cb = mix(texture(I,b).rgb, texture(B,b).rgb, under);
    float fg = fbm(p*vec2(3.2*asp,3.)+vec2(t*.09,-t*.035)); float fy = mix(1., smoothstep(fogY-.25,fogY+.3,p.y), step(.01,fogY));
    cb = mix(cb, fog.rgb*(.35+fg), fog.a*fg*fy);
    float far = textureLod(M,f,4.6).r, near = textureLod(M,f,3.).r; cb += aura.rgb*aura.a*(far*.6+near*.5)*(.55+.45*sin(t*1.25))*(.45+.9*fbm(vec2(p.x*6.*asp,p.y*6.+t*.55)));
    gl = mix(mb.b*(1.-under), m.b, m.r); c = mix(cb, c, m.r);
    float ed = clamp(m.r-textureLod(M,f,2.6).r,0.,1.); c += aura.rgb*aura.a*ed*.5*(.6+.4*sin(t*1.25));
    c = mix(c, fog.rgb*(.4+fg), fog.a*.35*fg*smoothstep(.72,1.05,p.y)*step(.01,fogY));
  } else {
    float fg = fbm(p*3.+vec2(t*.07,-t*.03)); c += fog.rgb*fog.a*fg*fg;
  }
  float fl = .5+.5*sin(t*glow.y+ns(p*3.)*6.)*(.6+.4*ns(vec2(t*glow.y*1.7,2.))); float wv = glow.z>0. ? smoothstep(.35,.85,ns(vec2(p.x*glow.z*asp+sin(t*.4),p.y*glow.z-t*.9))) : .5;
  c += c*gl*glow.x*mix(fl, wv, glow.w>.5 ? .75 : .3);
  o = vec4(c,1.);
}`

/* ---------- спільний рендер ---------- */
let G = null
function start() {
  if (G !== null) return G
  const cv = document.createElement('canvas')
  const K = makeGL(cv, FS, { powerPreference: 'low-power' }, () => {
    G?.views?.forEach((v) => v.off())
    G = false
  })
  if (!K) return (G = false)
  ;['I', 'M', 'B'].forEach((k, i) => K.gl.uniform1i(K.u(k), i))
  G = { ...K, views: new Set(), raf: 0, last: 0, slow: 0, dpr: Math.min(1.5, window.devicePixelRatio || 1), cur: '' }
  return G
}
const image = (src) =>
  new Promise((ok, bad) => {
    const im = new Image()
    im.decoding = 'async'
    im.onload = () => ok(im)
    im.onerror = bad
    im.src = src
  })
const texs = new Map()
function textures(id, src) {
  const key = `${id}|${src}`
  if (!texs.has(key))
    texs.set(
      key,
      Promise.all([image(src), image(maps[id])]).then(([pic, map]) => {
        const [w, h] = LIVE[id].size
        if (pic.naturalWidth !== w || pic.naturalHeight !== h) throw new Error('інша картинка')
        const { gl } = G
        const half = (y) => {
          const c = document.createElement('canvas')
          c.width = map.naturalWidth
          c.height = map.naturalHeight / 2
          c.getContext('2d').drawImage(map, 0, -y * c.height)
          return c
        }
        return [texture(gl, pic), texture(gl, half(0)), texture(gl, half(1), { mip: false })]
      })
    )
  return texs.get(key)
}
const flat = {}
const pack = (id) => {
  if (flat[id]) return flat[id]
  const L = LIVE[id]
  const f = (k) => {
    const a = new Float32Array(MAX * 4)
    L.bones.forEach((b, i) => a.set(k(b), i * 4))
    return a
  }
  return (flat[id] = {
    A: f((b) => b.slice(1, 5)),
    P: f((b) => [b[5], b[6], (b[7] * Math.PI) / 180, b[0]]),
    D: f((b) => [b[8], b[9], b[10], b[11]]),
    K: Float32Array.from({ length: MAX }, (_, i) => L.bones[i]?.[12] || 0),
  })
}
function draw(v, t) {
  const { gl, u, cv } = G
  const L = LIVE[v.id]
  const cw = Math.max(1, v.el.clientWidth)
  const ch = Math.max(1, v.el.clientHeight)
  const w = Math.round(cw * G.dpr)
  const h = Math.round(ch * G.dpr)
  if (cv.width < w || cv.height < h) {
    cv.width = Math.max(cv.width, w)
    cv.height = Math.max(cv.height, h)
  }
  if (v.el.width !== w || v.el.height !== h) {
    v.el.width = w
    v.el.height = h
  }
  gl.viewport(0, 0, w, h)
  v.tex.forEach((x, i) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, x)
  })
  // так само, як object-fit: cover з object-position
  const asp = L.size[0] / L.size[1]
  const box = cw / ch
  const zw = box > asp ? 1 : box / asp
  const zh = box > asp ? asp / box : 1
  gl.uniform4f(u('crop'), (1 - zw) * v.fx, (1 - zh) * v.fy, zw, zh)
  if (G.cur !== v.id) {
    G.cur = v.id
    const F = pack(v.id)
    gl.uniform1i(u('n'), Math.min(MAX, L.bones.length))
    gl.uniform4fv(u('A[0]'), F.A)
    gl.uniform4fv(u('P[0]'), F.P)
    gl.uniform4fv(u('D[0]'), F.D)
    gl.uniform1fv(u('K[0]'), F.K)
    gl.uniform1f(u('asp'), asp)
    gl.uniform1f(u('par'), L.par)
    gl.uniform1f(u('solid_'), L.solid ? 1 : 0)
    gl.uniform2fv(u('lift'), L.lift)
    gl.uniform4fv(u('br'), L.breath.slice(0, 4))
    gl.uniform1f(u('brA'), L.breath[4])
    gl.uniform4fv(u('bgm'), L.drift)
    gl.uniform4fv(u('fog'), L.fog.slice(0, 4))
    gl.uniform1f(u('fogY'), L.fog[4])
    gl.uniform4fv(u('aura'), L.aura)
    gl.uniform4fv(u('glow'), L.glow)
  }
  // картинка повільно похитується сама, на мишку не реагує
  gl.uniform2f(u('ptr'), Math.sin(t * 0.43 + v.seed) * 0.35, Math.cos(t * 0.37 + v.seed) * 0.22)
  gl.uniform1f(u('t'), t + v.seed * 7)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  v.ctx.drawImage(cv, 0, cv.height - h, w, h, 0, 0, w, h)
}
function loop(now) {
  if (!G) return
  const live = [...G.views].filter((v) => v.seen && v.tex)
  if (!live.length || document.hidden) {
    G.raf = 0
    return
  }
  G.raf = requestAnimationFrame(loop)
  const dt = now - G.last
  if (dt < 26) return // ~36 кадрів на секунду вистачає
  // слабка відеокарта: малюємо дрібніше
  if (dt < 400) {
    G.slow = G.slow * 0.94 + (dt > 60 ? 0.06 : 0)
    if (G.slow > 0.5 && G.dpr > 0.7) {
      G.dpr = Math.max(0.7, G.dpr * 0.75)
      G.slow = 0
    }
  }
  G.last = now
  for (const v of live) {
    draw(v, now / 1000)
    if (!v.shown) {
      v.shown = true
      v.el.classList.add('on')
    }
  }
}
const wake = () => {
  if (G && !G.raf) {
    G.last = 0
    G.raf = requestAnimationFrame(loop)
  }
}

export default function LivePic({ id, src, focus = '50% 50%' }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!LIVE[id] || !maps[id] || reduced() || !start()) return
    const [fx, fy] = focus.split(' ').map((x) => parseFloat(x) / 100)
    const v = { id, el, ctx: el.getContext('2d'), fx, fy, tex: null, seen: false, shown: false, seed: (id.length * 3.7) % 6, off: () => el.classList.remove('on') }
    G.views.add(v)
    const io = new IntersectionObserver(
      ([e]) => {
        v.seen = e.isIntersecting
        if (!v.seen) return
        if (!v.tex)
          textures(id, src).then(
            (x) => {
              v.tex = x
              wake()
            },
            () => {}
          )
        else wake()
      },
      { rootMargin: '120px' }
    )
    io.observe(el)
    document.addEventListener('visibilitychange', wake)
    return () => {
      io.disconnect()
      if (G) G.views.delete(v)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [id, src, focus])
  return <canvas ref={ref} className="cl-live" aria-hidden="true" />
}

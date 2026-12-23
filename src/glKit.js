// Маленька обгортка над WebGL2 для ефектів, що малюють один повноекранний трикутник (LivePic.jsx, SceneCanvas.jsx).
const VS = `#version 300 es
in vec2 a; out vec2 v; void main(){ v = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a,0.,1.); }`

// шум для туману й диму
export const NOISE = `
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
float fbm(vec2 p){ return ns(p)*.55+ns(p*2.03+7.)*.28+ns(p*4.1+3.)*.17; }`

export function makeGL(canvas, frag, opts = {}, onLost) {
  try {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, ...opts })
    if (!gl) return null
    const mk = (type, src) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
      return s
    }
    const pr = gl.createProgram()
    gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS))
    gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;\n${frag}`))
    gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr))
    gl.useProgram(pr)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const a = gl.getAttribLocation(pr, 'a')
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
    const loc = {}
    const u = (k) => (k in loc ? loc[k] : (loc[k] = gl.getUniformLocation(pr, k)))
    // відеокарта забрала контекст: браузер показав би біле полотно, тому ховаємо його
    canvas.addEventListener('webglcontextlost', () => {
      canvas.style.display = 'none'
      onLost?.()
    })
    return { cv: canvas, gl, u }
  } catch (e) {
    console.warn('WebGL', e)
    return null
  }
}

// Текстура з картинки або полотна
export function texture(gl, img, { mip = true, tex = null } = {}) {
  const t = tex || gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
  if (mip) gl.generateMipmap(gl.TEXTURE_2D)
  if (!tex) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
  return t
}

// 3D-фігурки з простих примітивів (low-poly). Бібліотека three підвантажується окремо
// (import('three')) і передається сюди як T, тому цей файл сам нічого не імпортує.

const mat = (T, color, o = {}) =>
  new T.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.08, flatShading: true, ...o })
const glow = (c) => ({ emissive: c, emissiveIntensity: 0.9 })

const kit = (T) => {
  const put = (p, m, x = 0, y = 0, z = 0) => {
    m.position.set(x, y, z)
    p.add(m)
    return m
  }
  const mesh = (geo, c, o) => new T.Mesh(geo, mat(T, c, o))
  return {
    group: (p, x, y, z) => put(p, new T.Group(), x, y, z),
    box: (p, w, h, d, c, x, y, z, o) => put(p, mesh(new T.BoxGeometry(w, h, d), c, o), x, y, z),
    cyl: (p, rt, rb, h, c, x, y, z, o) => put(p, mesh(new T.CylinderGeometry(rt, rb, h, 14), c, o), x, y, z),
    sph: (p, r, c, x, y, z, o) => put(p, mesh(new T.SphereGeometry(r, 16, 12), c, o), x, y, z),
    cone: (p, r, h, c, x, y, z, o) => put(p, mesh(new T.ConeGeometry(r, h, 10), c, o), x, y, z),
    ring: (p, r, t, c, x, y, z, o, arc = Math.PI * 2) => put(p, mesh(new T.TorusGeometry(r, t, 8, 24, arc), c, o), x, y, z),
  }
}

// Base body: legs, torso, head, arms. Hands are empty groups where weapons are attached.
function humanoid(T, k, { skin = 0xe8b890, body, legs, sleeves, scale = 1 }) {
  const g = new T.Group()
  k.cyl(g, 0.12, 0.12, 0.7, legs, -0.17, 0.35, 0)
  k.cyl(g, 0.12, 0.12, 0.7, legs, 0.17, 0.35, 0)
  k.box(g, 0.34, 0.1, 0.3, 0x3a2a1c, -0.17, 0.05, 0.05)
  k.box(g, 0.34, 0.1, 0.3, 0x3a2a1c, 0.17, 0.05, 0.05)
  k.box(g, 0.74, 0.82, 0.42, body, 0, 1.1, 0)
  const head = k.group(g, 0, 1.78, 0)
  k.sph(head, 0.27, skin, 0, 0, 0)
  k.sph(head, 0.045, 0x111111, -0.09, 0.03, 0.24)
  k.sph(head, 0.045, 0x111111, 0.09, 0.03, 0.24)
  const arm = sleeves === undefined ? body : sleeves
  k.cyl(g, 0.09, 0.09, 0.7, arm, -0.46, 1.12, 0)
  k.cyl(g, 0.09, 0.09, 0.7, arm, 0.46, 1.12, 0)
  const rightHand = k.group(g, 0.46, 0.74, 0)
  k.sph(rightHand, 0.1, skin, 0, 0, 0)
  const leftHand = k.group(g, -0.46, 0.74, 0)
  k.sph(leftHand, 0.1, skin, 0, 0, 0)
  if (scale !== 1) g.scale.setScalar(scale)
  return { g, head, rightHand, leftHand }
}

const robe = (k, g, c, trim) => {
  k.cyl(g, 0.38, 0.62, 1.05, c, 0, 0.55, 0)
  if (trim) {
    const r = k.ring(g, 0.6, 0.035, trim, 0, 0.07, 0)
    r.rotation.x = Math.PI / 2
  }
}

// ---------- heroes ----------
const warrior = (T, k) => {
  const { g, head, rightHand, leftHand } = humanoid(T, k, { body: 0x8a94a3, legs: 0x4a4f5a, sleeves: 0x6e7684 })
  k.cyl(head, 0.3, 0.3, 0.26, 0x9aa3b0, 0, 0.12, 0)
  k.box(head, 0.36, 0.08, 0.08, 0x2a2e36, 0, 0.0, 0.26)
  k.cone(head, 0.07, 0.4, 0xb0302a, 0, 0.5, -0.05)
  k.sph(g, 0.17, 0x9aa3b0, -0.45, 1.5, 0)
  k.sph(g, 0.17, 0x9aa3b0, 0.45, 1.5, 0)
  k.box(rightHand, 0.07, 0.95, 0.03, 0xd8dde6, 0, 0.55, 0.06, { metalness: 0.6, roughness: 0.3 })
  k.box(rightHand, 0.34, 0.06, 0.08, 0xd9a441, 0, 0.05, 0.06)
  k.cyl(rightHand, 0.025, 0.025, 0.22, 0x5a3a22, 0, -0.08, 0.06)
  const shield = k.cyl(leftHand, 0.38, 0.38, 0.08, 0x7b3b2a, -0.12, 0.25, 0.04)
  shield.rotation.z = Math.PI / 2
  const boss = k.sph(leftHand, 0.1, 0xd9a441, -0.2, 0.25, 0.04)
  boss.scale.set(0.6, 1, 1)
  return g
}

const mage = (T, k) => {
  const { g, head, rightHand } = humanoid(T, k, { body: 0x3b4fa8, legs: 0x2a3677 })
  robe(k, g, 0x3b4fa8, 0xd9a441)
  k.cyl(head, 0.44, 0.44, 0.05, 0x2d3d8a, 0, 0.2, 0)
  const hat = k.cone(head, 0.28, 0.75, 0x2d3d8a, 0, 0.6, 0)
  hat.rotation.z = 0.15
  const beard = k.cone(head, 0.17, 0.42, 0xf0ede4, 0, -0.3, 0.14)
  beard.rotation.x = Math.PI
  k.cyl(rightHand, 0.04, 0.04, 2.0, 0x6b4a2a, 0, 0.3, 0.05)
  k.sph(rightHand, 0.14, 0x66e0ff, 0, 1.35, 0.05, glow(0x33bbee))
  return g
}

const archer = (T, k) => {
  const { g, head, leftHand, rightHand } = humanoid(T, k, { body: 0x3f7a45, legs: 0x5a4328, sleeves: 0x2f5c35 })
  const hood = k.cone(head, 0.33, 0.55, 0x2f5c35, 0, 0.28, -0.04)
  hood.rotation.x = -0.25
  const quiver = k.box(g, 0.18, 0.6, 0.18, 0x6b4a2a, 0.15, 1.2, -0.32)
  quiver.rotation.z = 0.2
  for (const x of [0.08, 0.15, 0.22]) k.cone(g, 0.04, 0.14, 0xe8e2d0, x + 0.03, 1.55, -0.32)
  const bow = k.group(leftHand, 0, 0.25, 0.12)
  const arc = k.ring(bow, 0.55, 0.035, 0x7a4a22, 0, 0, 0, undefined, Math.PI)
  arc.rotation.set(0, -Math.PI / 2, -Math.PI / 2)
  k.cyl(bow, 0.008, 0.008, 1.1, 0xe8e2d0, 0, 0, 0)
  const arrow = k.cyl(rightHand, 0.012, 0.012, 0.9, 0xd8cfae, 0, 0.3, 0.12)
  arrow.rotation.x = Math.PI / 2
  const tip = k.cone(rightHand, 0.035, 0.12, 0xaab0b8, 0, 0.3, 0.6)
  tip.rotation.x = Math.PI / 2
  return g
}

const druid = (T, k) => {
  const { g, head, rightHand } = humanoid(T, k, { body: 0x5a7a3a, legs: 0x4a3a22 })
  robe(k, g, 0x5a7a3a, 0x8bc34a)
  const beard = k.cone(head, 0.16, 0.38, 0x8a5a2a, 0, -0.3, 0.14)
  beard.rotation.x = Math.PI
  for (const s of [-1, 1]) {
    const a = k.cone(head, 0.04, 0.5, 0x6b4a2a, s * 0.16, 0.38, 0)
    a.rotation.z = -s * 0.5
    const b = k.cone(head, 0.03, 0.25, 0x6b4a2a, s * 0.3, 0.5, 0)
    b.rotation.z = -s * 0.9
  }
  k.cyl(rightHand, 0.045, 0.045, 1.9, 0x5a3a22, 0, 0.25, 0.05)
  k.sph(rightHand, 0.15, 0x4caf50, 0, 1.3, 0.05, glow(0x2e9a40))
  k.sph(rightHand, 0.1, 0x7ed957, 0.12, 1.2, 0.05)
  k.sph(rightHand, 0.1, 0x7ed957, -0.12, 1.2, 0.05)
  return g
}

const cleric = (T, k) => {
  const { g, head, rightHand } = humanoid(T, k, { body: 0xeae4d0, legs: 0xd8d2bc })
  robe(k, g, 0xeae4d0, 0xd9a441)
  k.box(g, 0.3, 0.7, 0.05, 0xd9a441, 0, 1.1, 0.23)
  const sym = k.cyl(g, 0.12, 0.12, 0.03, 0xd9a441, 0, 1.25, 0.27, glow(0xaa7a10))
  sym.rotation.x = Math.PI / 2
  const halo = k.ring(head, 0.3, 0.03, 0xffd36e, 0, 0.5, 0, glow(0xffc040))
  halo.rotation.x = Math.PI / 2
  k.cyl(rightHand, 0.035, 0.035, 0.9, 0x6b4a2a, 0, 0.3, 0.05)
  k.sph(rightHand, 0.15, 0xd9a441, 0, 0.82, 0.05, { metalness: 0.6, roughness: 0.3 })
  return g
}

const rogue = (T, k) => {
  const { g, head, rightHand, leftHand } = humanoid(T, k, { body: 0x2a2a35, legs: 0x1f1f28, sleeves: 0x33333f })
  k.box(g, 0.8, 1.1, 0.06, 0x6b1f2a, 0, 1.05, -0.27)
  const hood = k.cone(head, 0.34, 0.5, 0x2a2a35, 0, 0.22, -0.03)
  hood.rotation.x = -0.2
  k.box(head, 0.42, 0.15, 0.1, 0x15151c, 0, -0.08, 0.2)
  for (const hand of [rightHand, leftHand]) {
    const blade = k.box(hand, 0.05, 0.42, 0.02, 0xd8dde6, 0, 0.25, 0.1, { metalness: 0.6, roughness: 0.3 })
    blade.rotation.x = -0.4
  }
  return g
}

// ---------- monsters ----------
const goblin = (T, k) => {
  const { g, head, rightHand } = humanoid(T, k, { skin: 0x6bb04a, body: 0x6b4a2a, legs: 0x4a3a2a, scale: 0.85 })
  for (const s of [-1, 1]) {
    const ear = k.cone(head, 0.09, 0.38, 0x6bb04a, s * 0.35, 0.08, 0)
    ear.rotation.z = s * -Math.PI / 2
  }
  k.sph(head, 0.06, 0xffe14a, -0.1, 0.05, 0.22, glow(0xffc800))
  k.sph(head, 0.06, 0xffe14a, 0.1, 0.05, 0.22, glow(0xffc800))
  const nose = k.cone(head, 0.05, 0.16, 0x5a9a3a, 0, -0.03, 0.3)
  nose.rotation.x = Math.PI / 2
  k.cyl(rightHand, 0.04, 0.04, 0.8, 0x6b4a2a, 0, 0.3, 0.06)
  k.sph(rightHand, 0.14, 0x8a6a3a, 0, 0.72, 0.06)
  return g
}

const skeleton = (T, k) => {
  const bone = 0xe9e4d2
  const g = new T.Group()
  k.box(g, 0.42, 0.14, 0.22, bone, 0, 0.78, 0)
  k.cyl(g, 0.05, 0.05, 0.75, bone, 0, 1.15, 0)
  for (let i = 0; i < 4; i++) {
    const rib = k.ring(g, 0.26 - i * 0.015, 0.03, bone, 0, 1.45 - i * 0.12, 0)
    rib.rotation.x = Math.PI / 2
    rib.scale.set(1, 0.6, 1)
  }
  k.cyl(g, 0.05, 0.05, 0.72, bone, -0.16, 0.38, 0)
  k.cyl(g, 0.05, 0.05, 0.72, bone, 0.16, 0.38, 0)
  k.box(g, 0.2, 0.08, 0.28, bone, -0.16, 0.04, 0.04)
  k.box(g, 0.2, 0.08, 0.28, bone, 0.16, 0.04, 0.04)
  const head = k.group(g, 0, 1.82, 0)
  k.sph(head, 0.26, bone, 0, 0, 0)
  k.box(head, 0.2, 0.1, 0.18, bone, 0, -0.24, 0.05)
  k.sph(head, 0.065, 0x15151c, -0.09, 0.03, 0.2)
  k.sph(head, 0.065, 0x15151c, 0.09, 0.03, 0.2)
  k.sph(head, 0.03, 0xff5a3a, -0.09, 0.03, 0.24, glow(0xff3a1a))
  k.sph(head, 0.03, 0xff5a3a, 0.09, 0.03, 0.24, glow(0xff3a1a))
  k.cyl(g, 0.04, 0.04, 0.7, bone, -0.4, 1.15, 0)
  k.cyl(g, 0.04, 0.04, 0.7, bone, 0.4, 1.15, 0)
  const hand = k.group(g, 0.4, 0.78, 0)
  k.sph(hand, 0.07, bone, 0, 0, 0)
  k.box(hand, 0.06, 0.8, 0.02, 0x8a7f6a, 0, 0.5, 0.05)
  k.box(hand, 0.26, 0.05, 0.06, 0x5a4a32, 0, 0.08, 0.05)
  return g
}

const slime = (T, k) => {
  const g = new T.Group()
  const body = k.sph(g, 0.65, 0x5be07a, 0, 0.5, 0, { transparent: true, opacity: 0.8, ...glow(0x1a5a2a) })
  body.scale.set(1.05, 0.78, 1.05)
  k.sph(g, 0.17, 0xffd34a, 0.1, 0.45, -0.12, glow(0xcc9a10))
  for (const x of [-0.2, 0.2]) {
    k.sph(g, 0.12, 0xffffff, x, 0.72, 0.5)
    k.sph(g, 0.06, 0x15151c, x, 0.72, 0.6)
  }
  const mouth = k.ring(g, 0.1, 0.02, 0x1a5a2a, 0, 0.5, 0.58, undefined, Math.PI)
  mouth.rotation.z = Math.PI
  return g
}

const dragon = (T, k) => {
  const red = 0xb8342a
  const g = new T.Group()
  const body = k.sph(g, 0.5, red, 0, 0.8, 0)
  body.scale.set(1, 0.85, 1.5)
  const belly = k.sph(g, 0.4, 0xe8c070, 0, 0.7, 0.1)
  belly.scale.set(0.9, 0.7, 1.4)
  const neck = k.cyl(g, 0.13, 0.2, 0.6, red, 0, 1.2, 0.6)
  neck.rotation.x = 0.5
  const head = k.group(g, 0, 1.5, 0.85)
  const skull = k.sph(head, 0.25, red, 0, 0, 0)
  skull.scale.set(1, 0.9, 1.25)
  k.box(head, 0.22, 0.14, 0.26, red, 0, -0.07, 0.28)
  for (const s of [-1, 1]) {
    const horn = k.cone(head, 0.05, 0.3, 0xe8e2d0, s * 0.12, 0.26, -0.08)
    horn.rotation.x = -0.5
    k.sph(head, 0.045, 0xffd34a, s * 0.12, 0.08, 0.2, glow(0xffaa00))
  }
  const tail = k.cone(g, 0.22, 1.2, red, 0, 0.7, -1.05)
  tail.rotation.x = -Math.PI / 2
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cyl(g, 0.1, 0.1, 0.5, red, sx * 0.3, 0.25, sz * 0.45)
  const shape = new T.Shape()
  shape.moveTo(0, 0)
  shape.lineTo(1.1, 0.55)
  shape.lineTo(0.95, 0.05)
  shape.lineTo(0.6, -0.1)
  shape.lineTo(0.35, -0.5)
  shape.lineTo(0, -0.2)
  for (const s of [-1, 1]) {
    const wing = new T.Mesh(new T.ShapeGeometry(shape), mat(T, 0x8a2a22, { side: T.DoubleSide }))
    wing.position.set(s * 0.3, 1.15, -0.05)
    wing.scale.x = s
    wing.rotation.set(0.3, s * 0.4, s * 0.25)
    g.add(wing)
  }
  g.scale.setScalar(0.95)
  return g
}

export const HEROES = [
  { id: 'warrior', name: { uk: 'Воїн', ru: 'Воин' }, build: warrior },
  { id: 'mage', name: { uk: 'Маг', ru: 'Маг' }, build: mage },
  { id: 'archer', name: { uk: 'Лучник', ru: 'Лучник' }, build: archer },
  { id: 'druid', name: { uk: 'Друїд', ru: 'Друид' }, build: druid },
  { id: 'cleric', name: { uk: 'Жрець', ru: 'Жрец' }, build: cleric },
  { id: 'rogue', name: { uk: 'Плут', ru: 'Плут' }, build: rogue },
]

export const MONSTERS = [
  { id: 'goblin', name: { uk: 'Гоблін', ru: 'Гоблин' }, build: goblin },
  { id: 'skeleton', name: { uk: 'Скелет', ru: 'Скелет' }, build: skeleton },
  { id: 'slime', name: { uk: 'Слиз', ru: 'Слизень' }, build: slime },
  { id: 'dragon', name: { uk: 'Дракончик', ru: 'Дракончик' }, build: dragon },
]

// A row of miniatures on stone pedestals in one canvas.
// Drag a figure to turn it, hover to lift it, click to make it jump and spin.
export function createShelf(T, canvas, items, { onHover } = {}) {
  const k = kit(T)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(32, 1, 0.1, 100)
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))

  scene.add(new T.HemisphereLight(0xfff1d6, 0x2a1a3a, 1.1))
  const sun = new T.DirectionalLight(0xffe2b0, 1.6)
  sun.position.set(3, 6, 5)
  scene.add(sun)
  const rim = new T.DirectionalLight(0x8a6bff, 0.8)
  rim.position.set(-4, 3, -4)
  scene.add(rim)

  const spacing = 2.3
  const slots = items.map((it, i) => {
    const slot = new T.Group()
    slot.position.x = (i - (items.length - 1) / 2) * spacing
    k.cyl(slot, 0.95, 1.05, 0.18, 0x3b3345, 0, -0.09, 0)
    const edge = k.ring(slot, 0.98, 0.03, 0xd9a441, 0, 0, 0, glow(0x8a6410))
    edge.rotation.x = Math.PI / 2
    const fig = it.build(T, k)
    slot.add(fig)
    const s = { it, slot, fig, lift: 0, jump: 0, hover: false }
    slot.userData.slot = s
    scene.add(slot)
    return s
  })

  const total = items.length * spacing
  const resize = () => {
    const w = canvas.clientWidth || 600
    const h = canvas.clientHeight || 260
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const half = Math.tan((camera.fov * Math.PI) / 360)
    const dist = Math.max((total / 2 + 0.6) / (half * camera.aspect), 1.6 / half)
    camera.position.set(0, 1.6 + dist * 0.1, dist)
    camera.lookAt(0, 1.0, 0)
    camera.updateProjectionMatrix()
  }
  resize()
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)

  const ray = new T.Raycaster()
  const ndc = new T.Vector2()
  const pick = (e) => {
    const r = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hits = ray.intersectObjects(
      slots.map((s) => s.slot),
      true
    )
    if (!hits.length) return null
    let o = hits[0].object
    while (o && !o.userData.slot) o = o.parent
    return o ? o.userData.slot : null
  }

  let dragging = null
  let lastX = 0
  let moved = 0
  let hovered = null

  const setHover = (s) => {
    if (s === hovered) return
    hovered = s
    slots.forEach((x) => {
      x.hover = x === s
    })
    canvas.style.cursor = s ? 'grab' : 'default'
    onHover?.(s ? s.it : null)
  }
  const down = (e) => {
    const s = pick(e)
    if (!s) return
    dragging = s
    lastX = e.clientX
    moved = 0
    canvas.setPointerCapture?.(e.pointerId)
    canvas.style.cursor = 'grabbing'
    setHover(s)
  }
  const move = (e) => {
    if (dragging) {
      const dx = e.clientX - lastX
      lastX = e.clientX
      moved += Math.abs(dx)
      dragging.fig.rotation.y += dx * 0.012
    } else {
      setHover(pick(e))
    }
  }
  const up = (e) => {
    if (!dragging) return
    if (moved < 4 && dragging.jump === 0) dragging.jump = 1
    dragging = null
    canvas.releasePointerCapture?.(e.pointerId)
    canvas.style.cursor = hovered ? 'grab' : 'default'
  }
  const leave = () => {
    if (!dragging) setHover(null)
  }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('pointerleave', leave)

  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  let raf = 0
  let last = performance.now()
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    for (const s of slots) {
      const active = dragging === s
      if (!active && !s.hover && !calm) s.fig.rotation.y += dt * 0.5
      s.lift += ((s.hover || active ? 0.25 : 0) - s.lift) * Math.min(1, dt * 10)
      let j = 0
      if (s.jump > 0) {
        s.jump = Math.max(0, s.jump - dt * 1.4)
        j = Math.sin((1 - s.jump) * Math.PI) * 0.7
        s.fig.rotation.y += dt * 10 * s.jump
      }
      s.fig.position.y = s.lift + j
    }
    renderer.render(scene, camera)
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)

  return {
    dispose() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('pointerleave', leave)
      scene.traverse((o) => {
        o.geometry?.dispose?.()
        const m = o.material
        if (Array.isArray(m)) m.forEach((x) => x.dispose())
        else m?.dispose?.()
      })
      renderer.dispose()
    },
  }
}

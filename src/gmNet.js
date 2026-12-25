// Онлайн-кімната «Майстра гри». Усі повідомлення йдуть через безкоштовний публічний MQTT-сервер (WebSocket, wss):
// це «пошта», яка працює з будь-якої мережі, навіть із мобільного інтернету, без налаштувань роутера.
// Власного сервера й акаунтів не потрібно. Вкладка Майстра має лишатися відкритою — саме вона є «кімнатою».

const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt']
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // без схожих I, L, O, 0, 1
const CHUNK = 40000 // великі повідомлення (картинки) ріжемо на шматки
export const MAX_PLAYERS = 12

export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => ALPHA[b % ALPHA.length]).join('')
export const validCode = (s) => typeof s === 'string' && /^[A-HJKMNP-Z2-9]{8}$/.test(s)

// для перевірки на власному сервері: window.__GM_BROKERS__ = ['ws://127.0.0.1:9001']
const brokers = () => (typeof window !== 'undefined' && Array.isArray(window.__GM_BROKERS__) && window.__GM_BROKERS__) || BROKERS
const loadMqtt = () => import('mqtt').then((m) => m.default || m)
const topic = (code, k) => `dnd-tavern/${code}/${k}`
const rid = () => Math.random().toString(36).slice(2, 8)

// Код кімнати з того, що ввів гравець: сам код (можна з пробілами й малими літерами) або ціле посилання.
// broker: null означає «невідомо, на якому сервері», тоді joinRoom обійде всі.
export const parseRoom = (text) => {
  const s = String(text || '').trim()
  const m = /[?&]room=([A-Za-z0-9]{8})/.exec(s)
  const code = (m ? m[1] : s.replace(/[\s-]/g, '')).toUpperCase()
  if (!validCode(code)) return null
  const b = m && /[?&]b=(\d)/.exec(s)
  return { code, broker: m ? Number(b?.[1] || 0) : null }
}

// base — адреса сайту для гравців (у програмі своєї адреси немає, тож її передають)
export const roomLink = (code, broker = 0, base) => {
  const u = new URL(base || window.location.href)
  u.search = `?room=${code}${broker ? `&b=${broker}` : ''}`
  u.hash = ''
  return u.toString()
}

// ім’я гравця: без службових символів і розмітки, до 24 знаків
export const cleanName = (s, fallback = '') => {
  const v = typeof s === 'string' ? [...s].filter((ch) => ch.charCodeAt(0) > 31 && ch !== '<' && ch !== '>').join('').trim().slice(0, 24) : ''
  return v || fallback
}

// повідомлення ↔ рядки (з нарізкою великих)
const encode = (msg) => {
  const s = JSON.stringify(msg)
  if (s.length <= CHUNK) return [s]
  const id = rid()
  const n = Math.ceil(s.length / CHUNK)
  return Array.from({ length: n }, (_, i) => JSON.stringify({ ch: id, i, n, d: s.slice(i * CHUNK, (i + 1) * CHUNK) }))
}
const decoder = () => {
  const parts = new Map()
  return (payload) => {
    let o
    try {
      o = JSON.parse(payload)
    } catch {
      return null
    }
    if (!o || typeof o !== 'object') return null
    if (typeof o.ch !== 'string' || typeof o.d !== 'string') return o
    const p = parts.get(o.ch) || { n: o.n, got: new Map(), at: Date.now() }
    p.got.set(o.i, o.d)
    parts.set(o.ch, p)
    for (const [k, v] of parts) if (Date.now() - v.at > 60000) parts.delete(k)
    if (p.got.size < p.n) return null
    parts.delete(o.ch)
    try {
      return JSON.parse(Array.from({ length: p.n }, (_, i) => p.got.get(i)).join(''))
    } catch {
      return null
    }
  }
}

// З’єднання з першим доступним сервером, починаючи з номера from. onFail — коли жоден не відповів.
async function connectAny(opts, from, onConnect, onFail) {
  const mqtt = await loadMqtt()
  const list = brokers()
  let client = null
  let dead = false
  let tried = 0
  const attempt = (i) => {
    if (dead) return
    const c = mqtt.connect(list[i % list.length], { reconnectPeriod: 0, connectTimeout: 8000, keepalive: 30, clean: true, ...opts() })
    let up = false
    const next = () => {
      if (up || dead) return
      c.removeAllListeners()
      c.on('error', () => {})
      c.end(true)
      tried++
      if (tried >= list.length) {
        tried = 0
        onFail()
        setTimeout(() => attempt(i + 1), 3000)
      } else attempt(i + 1)
    }
    c.once('error', next)
    c.once('close', next)
    c.once('connect', () => {
      up = true
      c.removeListener('error', next)
      c.removeListener('close', next)
      tried = 0
      client = c
      c.options.reconnectPeriod = 2000
      c.reconnecting = false
      c.on('error', () => {})
      onConnect(c, i % list.length)
    })
  }
  attempt(from)
  return {
    get client() {
      return client
    },
    stop() {
      dead = true
      try {
        client?.end(true)
      } catch {
        // уже закрито
      }
    },
  }
}

const publish = (c, t, msg, retain = false) => {
  if (!c || !c.connected) return
  for (const s of encode(msg)) c.publish(t, s, { qos: 0, retain })
}

// ───────────── Майстер ─────────────
// onState('starting' | 'open' | 'error', причина або номер сервера), onConn(conn) — коли хтось підключився.
// conn — «віртуальне з’єднання» з одним гравцем: send, close, on('data' | 'close', fn), open.
export function hostRoom(code, { onState, onConn }) {
  const conns = new Map()
  let link = null
  let closed = false
  let idx = 0
  const mkConn = (pid) => {
    const h = { data: [], close: [] }
    const conn = {
      open: true,
      send: (m) => link?.client && publish(link.client, topic(code, `to/${pid}`), m),
      close: () => {
        if (!conn.open) return
        conn.open = false
        conns.delete(pid)
        h.close.forEach((f) => f())
      },
      on: (ev, f) => h[ev]?.push(f),
      emit: (ev, x) => h[ev]?.forEach((f) => f(x)),
    }
    return conn
  }
  onState('starting')
  connectAny(
    () => ({ clientId: `h-${rid()}${rid()}`, will: { topic: topic(code, 'status'), payload: 'offline', retain: true, qos: 0 } }),
    0,
    (c, i) => {
      if (closed) return c.end(true)
      idx = i
      const dec = decoder()
      c.on('message', (t, buf) => {
        const m = dec(buf.toString())
        const pid = m && typeof m.pid === 'string' && /^[a-z0-9]{8,40}$/.test(m.pid) ? m.pid : null
        if (!pid) return
        let conn = conns.get(pid)
        if (m.t === 'bye') {
          conn?.close()
          return
        }
        if (!conn) {
          conn = mkConn(pid)
          conns.set(pid, conn)
          onConn(conn)
        }
        conn.emit('data', m)
      })
      c.subscribe(topic(code, 'up'), () => {
        if (closed) return
        c.publish(topic(code, 'status'), 'online', { retain: true })
        publish(c, topic(code, 'all'), { t: 'host-up' })
        onState('open', i)
      })
      c.on('connect', () => {
        // після обриву зв’язку з сервером оголошуємо, що Майстер знову тут
        c.publish(topic(code, 'status'), 'online', { retain: true })
        publish(c, topic(code, 'all'), { t: 'host-up' })
      })
    },
    () => !closed && onState('error', 'network')
  ).then((l) => {
    link = l
    if (closed) l.stop()
  })
  return {
    broker: () => idx,
    close() {
      closed = true
      const c = link?.client
      try {
        c?.publish(topic(code, 'status'), 'offline', { retain: true }, () => link.stop())
        setTimeout(() => link?.stop(), 400)
      } catch {
        link?.stop()
      }
    },
  }
}

// ───────────── Гравець ─────────────
// pid — постійний id гравця; start — номер сервера з посилання або null, коли відомий лише код:
// тоді по черзі питаємо всі сервери, доки не знайдемо Майстра.
// onState('connecting' | 'online' | 'offline', причина), onData(повідомлення). Сам перепідключається.
export function joinRoom(code, pid, start, { onState, onData }) {
  let link = null
  let dead = false
  let hostTimer = 0
  let hunt = start == null
  let tour = 0 // номер спроби: відповіді від покинутого сервера не слухаємо
  onState('connecting')
  const will = JSON.stringify({ t: 'bye', pid })
  const open = (from) => {
   const my = ++tour
   connectAny(
    () => ({ clientId: `p-${rid()}${rid()}`, will: { topic: topic(code, 'up'), payload: will, qos: 0 } }),
    from,
    (c, idx) => {
      if (dead || my !== tour) return c.end(true)
      const dec = decoder()
      let hostUp = false
      const next = () => {
        const old = link
        link = null
        open(idx + 1)
        old?.stop()
      }
      const hostIs = (on) => {
        if (my !== tour) return
        clearTimeout(hostTimer)
        hostUp = on
        if (on) {
          hunt = false
          onState('online')
        } else if (hunt) next()
        else onState('offline', 'nohost')
      }
      c.on('message', (t, buf) => {
        const s = buf.toString()
        if (t.endsWith('/status')) {
          if (s === 'online') hostIs(true)
          else if (hostUp || s === 'offline') hostIs(false)
          return
        }
        const m = dec(s)
        if (!m || my !== tour) return
        if (t.endsWith('/all')) {
          if (m.t === 'host-up') hostIs(true)
          return
        }
        onData(m)
      })
      c.on('close', () => {
        hostUp = false
        if (!dead && my === tour) onState('offline', 'closed')
      })
      c.subscribe([topic(code, 'status'), topic(code, 'all'), topic(code, `to/${pid}`)], () => {
        if (dead || my !== tour) return
        onState('connecting', 'host')
        clearTimeout(hostTimer)
        hostTimer = setTimeout(() => {
          if (hostUp || dead || my !== tour) return
          if (hunt) next()
          else onState('offline', 'nohost')
        }, hunt ? 3500 : 6000)
      })
      c.on('connect', () => {
        if (!hostUp && my === tour) onState('connecting', 'host')
      })
    },
    () => !dead && my === tour && onState('offline', 'network')
   ).then((l) => {
    if (dead || my !== tour) l.stop()
    else link = l
   })
  }
  open(start || 0)
  return {
    send(msg) {
      if (link?.client) publish(link.client, topic(code, 'up'), { ...msg, pid })
    },
    close() {
      dead = true
      clearTimeout(hostTimer)
      try {
        if (link?.client) publish(link.client, topic(code, 'up'), { t: 'bye', pid })
      } catch {
        // уже закрито
      }
      setTimeout(() => link?.stop(), 200)
    },
  }
}

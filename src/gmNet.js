// Онлайн-кімната «Майстра гри». Усі повідомлення йдуть через безкоштовні публічні MQTT-сервери (WebSocket, wss):
// це «пошта», яка працює з будь-якої мережі, навіть із мобільного інтернету, без налаштувань роутера.
// Власного сервера й акаунтів не потрібно. Вкладка Майстра має лишатися відкритою — саме вона є «кімнатою».
//
// Чужий безкоштовний сервер може будь-коли зникнути, почати губити повідомлення або перестати пам’ятати, що Майстер тут.
// Тому кімната живе на всіх серверах зі списку одразу:
//  · Майстер слухає всі сервери й сам озивається раз на 3 с;
//  · гравець питає на всіх серверах «Майстре, ти тут?» і лишається на тому, де відповіли;
//  · коли відповіді перестають приходити, гравець шукає Майстра заново.

// rate — скільки повідомлень за секунду шлемо, burst — скільки можна одним махом: цей сервер мовчки губить усе понад 10 за секунду.
// late — скільки мс гравець ще чекає на кращий сервер, перш ніж погодитись на цей.
const SERVERS = [
  { url: 'wss://broker.hivemq.com:8884/mqtt' },
  { url: 'wss://public.cloud.shiftr.io:443/', username: 'public', password: 'public', late: 300 },
  { url: 'wss://broker.emqx.io:8084/mqtt', rate: 6, burst: 3, late: 900 },
]
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // без схожих I, L, O, 0, 1
const CHUNK = 40000 // великі повідомлення (картинки) ріжемо на шматки
const BEAT = 3000 // як часто озивається Майстер
const ASK = 2000 // як часто гравець шукає Майстра
const CARE = 5000 // як часто гравець перевіряє, чи Майстер ще тут
const STALE = 150000 // гравець мовчить довше — вважаємо, що він пішов
export const MAX_PLAYERS = 12

export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => ALPHA[b % ALPHA.length]).join('')
export const validCode = (s) => typeof s === 'string' && /^[A-HJKMNP-Z2-9]{8}$/.test(s)

// для перевірки на власних серверах: window.__GM_BROKERS__ = ['ws://127.0.0.1:9001', { url, rate, burst, late }]
const servers = () => {
  const own = typeof window !== 'undefined' && window.__GM_BROKERS__
  return Array.isArray(own) ? own.map((s) => (typeof s === 'string' ? { url: s } : s)) : SERVERS
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const loadMqtt = (more = 2) =>
  import('mqtt').then(
    (m) => m.default || m,
    (e) => (more ? pause(1500).then(() => loadMqtt(more - 1)) : Promise.reject(e))
  )
// модуль зв’язку можна підвантажити заздалегідь, поки гравець вводить ім’я
export const warmUp = () => {
  loadMqtt(0).catch(() => {})
}
const topic = (code, k) => `dnd-tavern/${code}/${k}`
const rid = () => Math.random().toString(36).slice(2, 8)

// Код кімнати з того, що ввів гравець: сам код (можна з пробілами й малими літерами) або ціле посилання
export const parseRoom = (text) => {
  const s = String(text || '').trim()
  const m = /[?&]room=([A-Za-z0-9]{8})/.exec(s)
  const code = (m ? m[1] : s.replace(/[\s-]/g, '')).toUpperCase()
  return validCode(code) ? { code } : null
}

// base — адреса сайту для гравців (у програмі своєї адреси немає, тож її передають)
export const roomLink = (code, base) => {
  const u = new URL(base || window.location.href)
  u.search = `?room=${code}`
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
const decoder = (onChunk) => {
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
    onChunk?.()
    const p = parts.get(o.ch) || { n: o.n, got: new Map(), at: 0 }
    p.at = Date.now()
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

// У черзі до повільного сервера свіжіше повідомлення замінює старіше з тим самим ключем (старе вже нікому не потрібне)
const freshKey = (m) => ((m.t === 'state' && !m.lib) || m.t === 'music' ? m.t : m.t === 'move' ? `move:${m.world}:${m.ref}` : '')

// ───────────── Лінія до одного сервера ─────────────
// Сама перепідключається (що більше невдач поспіль, то рідше) і не дає повідомленням іти частіше, ніж сервер пропускає.
// last(L) — повідомлення, яке сервер розішле сам, якщо зв’язок урветься: { topic, payload }
function makeLine(mqtt, srv, { topics, last, onUp, onDown, onMsg }) {
  let c = null
  let dead = false
  let redial = 0
  let fails = 0
  let upAt = 0
  let queue = []
  let bulk = [] // картинки: ідуть, лише коли в черзі немає нічого термінового
  let drain = 0
  let quota = srv.burst || 0
  let quotaAt = Date.now()
  const L = { srv, up: false, failed: false }

  const flush = () => {
    drain = 0
    while (queue.length + bulk.length && L.up) {
      if (srv.rate) {
        const now = Date.now()
        quota = Math.min(srv.burst, quota + ((now - quotaAt) * srv.rate) / 1000)
        quotaAt = now
        if (quota < 1) {
          drain = setTimeout(flush, Math.ceil(((1 - quota) * 1000) / srv.rate))
          return
        }
        quota--
      }
      const m = queue.shift() || bulk.shift()
      c.publish(m.t, m.s, { qos: 0, retain: m.retain })
    }
  }
  const dial = () => {
    if (dead) return
    redial = 0
    const me = mqtt.connect(srv.url, { username: srv.username, password: srv.password, clientId: `dnd-${rid()}${rid()}`, reconnectPeriod: 0, connectTimeout: 10000, keepalive: 30, clean: true, will: { ...last(L), qos: 0, retain: false } })
    c = me
    const gone = () => {
      if (c !== me) return
      c = null
      if (L.up && Date.now() - upAt > 15000) fails = 0
      L.up = false
      L.failed = true
      queue = []
      bulk = []
      me.end(true)
      if (dead) return
      redial = setTimeout(dial, Math.min(30000, 1500 * 2 ** fails++))
      onDown(L)
    }
    // слухачі лишаються до кінця: mqtt може озватись помилкою і після закриття
    me.on('error', gone)
    me.on('close', gone)
    me.on('connect', () => {
      if (c !== me) return
      me.subscribe(topics, (err) => {
        if (c !== me) return
        if (err) return gone()
        L.up = true
        L.failed = false
        upAt = Date.now()
        onUp(L)
      })
    })
    me.on('message', (t, buf, packet) => c === me && onMsg(L, t, buf.toString(), !!packet?.retain))
  }

  L.send = (t, msg, retain = false) => {
    if (!L.up) return
    const key = typeof msg === 'string' ? '' : freshKey(msg)
    if (key) queue = queue.filter((m) => m.key !== key || m.t !== t)
    const q = msg.t === 'lib' ? bulk : queue
    for (const s of typeof msg === 'string' ? [msg] : encode(msg)) q.push({ t, s, key, retain })
    if (!drain) flush()
  }
  // мережа щойно повернулась — не чекаємо, поки мине пауза
  L.hurry = () => {
    if (!redial) return
    clearTimeout(redial)
    fails = 0
    dial()
  }
  // words — що сказати наостанок: [[тема, повідомлення], …]
  L.stop = (words = []) => {
    dead = true
    clearTimeout(redial)
    clearTimeout(drain)
    const me = c
    const was = L.up
    c = null
    L.up = false
    queue = []
    bulk = []
    if (!me) return
    if (was) for (const [t, msg] of words) me.publish(t, typeof msg === 'string' ? msg : JSON.stringify(msg), { qos: 0 })
    me.end(!was)
  }
  dial()
  return L
}

// ───────────── Майстер ─────────────
// onState('starting' | 'open' | 'error', причина), onConn(conn) — коли хтось підключився.
// conn — «віртуальне з’єднання» з одним гравцем: send, close, on('data' | 'close', fn), open.
export function hostRoom(code, { onState, onConn }) {
  const conns = new Map()
  const wiped = new Set()
  const all = topic(code, 'all')
  const status = topic(code, 'status')
  let lines = []
  let closed = false
  let open = false
  let sad = false
  let lost = 0
  let beat = 0

  const mkConn = (pid) => {
    const h = { data: [], close: [] }
    const conn = {
      open: true,
      seats: new Map(), // з’єднання гравця → { L — якою лінією воно йде, at — коли востаннє чули }
      send: (m) => new Set([...conn.seats.values()].map((s) => s.L)).forEach((L) => L.send(topic(code, `to/${pid}`), m)),
      close: () => {
        if (!conn.open) return
        conn.open = false
        if (conns.get(pid) === conn) conns.delete(pid)
        h.close.forEach((f) => f())
      },
      on: (ev, f) => h[ev]?.push(f),
      emit: (ev, x) => h[ev]?.forEach((f) => f(x)),
    }
    return conn
  }
  const leave = (conn, sid) => {
    conn.seats.delete(sid)
    if (!conn.seats.size) conn.close()
  }

  // re — лінія щойно (знову) запрацювала: гравці на ній могли щось пропустити
  const here = (L, re) => L.send(all, { t: 'host-up', v: 2, re })
  const tell = () => {
    if (closed) return
    clearTimeout(lost)
    if (lines.some((L) => L.up)) {
      sad = false
      if (open) return
      open = true
      onState('open')
    } else if (open) {
      lost = setTimeout(() => {
        open = false
        sad = true
        onState('error', 'network')
      }, 8000)
    } else if (!sad && lines.every((L) => L.failed)) {
      sad = true
      onState('error', 'network')
    }
  }

  const onMsg = (L, read, s) => {
    const m = read(s)
    const pid = m && typeof m.pid === 'string' && /^[a-z0-9]{8,40}$/.test(m.pid) ? m.pid : null
    if (!pid || closed) return
    const sid = typeof m.sid === 'string' ? m.sid.slice(0, 24) : ''
    let conn = conns.get(pid)
    const seat = conn?.seats.get(sid)
    if (m.t === 'ping') {
      // k — чи знаємо ми це з’єднання: якщо ні, гравець привітається ще раз
      const known = seat?.L === L
      if (known) seat.at = Date.now()
      L.send(topic(code, `to/${pid}`), { t: 'host-up', v: 2, n: m.n, k: known ? 1 : 0 })
      return
    }
    if (m.t === 'bye') {
      if (seat?.L === L) leave(conn, sid)
      return
    }
    if (!conn) {
      conn = mkConn(pid)
      conns.set(pid, conn)
      onConn(conn)
    }
    conn.seats.set(sid, { L, at: Date.now() })
    conn.emit('data', m)
  }

  onState('starting')
  loadMqtt().then(
    (mqtt) => {
      if (closed) return
      lines = servers().map((srv) => {
        const read = decoder()
        return makeLine(mqtt, srv, {
          topics: [topic(code, 'up')],
          last: () => ({ topic: status, payload: 'offline' }),
          onUp: (L) => {
            // колись тут лишали позначку «Майстер тут»; прибираємо її, щоб вона не вводила в оману
            if (!wiped.has(srv)) L.send(status, '', true)
            wiped.add(srv)
            here(L, 1)
            tell()
          },
          onDown: tell,
          onMsg: (L, t, s) => onMsg(L, read, s),
        })
      })
      beat = setInterval(() => {
        lines.forEach((L) => here(L))
        const old = Date.now() - STALE
        for (const conn of [...conns.values()]) for (const [sid, seat] of [...conn.seats]) if (sid && seat.at < old) leave(conn, sid)
      }, BEAT)
    },
    () => !closed && onState('error', 'load')
  )
  const wake = () => lines.forEach((L) => L.hurry())
  window.addEventListener('online', wake)
  return {
    close() {
      if (closed) return
      closed = true
      window.removeEventListener('online', wake)
      clearInterval(beat)
      clearTimeout(lost)
      lines.forEach((L) => L.stop([[all, { t: 'host-down' }], [status, 'offline']]))
    },
  }
}

// ───────────── Гравець ─────────────
// me — { pid: постійний id гравця, name }. Сам шукає Майстра, вітається й перепідключається.
// onState('connecting' | 'online' | 'offline', причина), onData(повідомлення)
export function joinRoom(code, me, { onState, onData }) {
  const { pid } = me
  const page = rid() + rid() // ця вкладка: в одного гравця їх може бути кілька
  const up = topic(code, 'up')
  let mqtt = null
  let lines = [] // по одній на сервер; null — лінію закрито, бо Майстра знайшли на іншому
  let best = null // лінія, на якій відповів Майстер
  let dead = false
  let said = ''
  let asked = 0 // відколи питаємо, чи тут Майстер
  let away = false // точно знаємо, що Майстер вийшов
  let v2 = false // Майстер відповідає на «ти тут?» (програма 1.0.0 ще не вміла)
  let n = 0 // номер запитання
  let mark = 0 // яким був номер, коли ми привітались
  let miss = 0 // запитань поспіль без відповіді
  let heard = 0
  let chunk = 0
  let pingAt = 0
  let turn = 0
  let doubt = 0
  let serial = 0

  const say = (st, why = '') => {
    if (dead || said === st + why) return
    said = st + why
    onState(st, why)
  }
  const send = (L, m) => L.send(up, { ...m, pid, sid: L.sid })
  const ping = (L) => {
    pingAt = Date.now()
    send(L, { t: 'ping', n: ++n })
  }
  const greet = (L) => {
    mark = n
    send(L, { t: 'hello', v: 2, name: me.name })
  }
  const tell = () => {
    if (best) return
    if (lines.some((L) => L?.up)) {
      if (away || Date.now() - asked > 6000) say('offline', 'nohost')
      else say('connecting', 'host')
    } else if (lines.every((L) => !L || L.failed)) say('offline', 'network')
  }

  const take = (L) => {
    if (dead || best || !L.up) return
    best = L
    away = false
    miss = 0
    lines = lines.map((x) => {
      if (x === L) return x
      x?.stop()
      return null
    })
    greet(L)
    say('online')
  }
  // Майстер озвався на цій лінії. Якщо сервер не з кращих, даємо кращим ще трохи часу.
  const found = (L) => {
    if (best || L.hit) return
    const wait = L.srv.late || 0
    if (!wait || lines.every((x) => !x || x === L || x.failed || (x.srv.late || 0) >= wait)) return take(L)
    L.hit = true
    setTimeout(() => take(L), wait)
  }
  const seek = () => {
    best = null
    v2 = false
    miss = 0
    turn = 0
    asked = 0
    lines = servers().map((srv, i) => lines[i] || line(srv))
    for (const L of lines) {
      L.hit = false
      if (!L.up) continue
      asked ||= Date.now()
      ping(L)
    }
  }
  // Зв’язок із Майстром зник. Лінія могла «зависнути» (буває після сну телефона), тож замінюємо і її.
  const lose = (why) => {
    const L = best
    if (!L || dead) return
    away = why === 'nohost'
    lines = lines.map((x) => (x === L ? null : x))
    L.stop()
    seek()
    if (away) say('offline', 'nohost')
    else say('connecting', 'host')
  }
  // Питаємо ще раз; якщо за 3 с тиша — шукаємо заново
  const check = (why) => {
    if (!best) return
    if (!v2) {
      if (why) lose(why)
      return
    }
    const t0 = Date.now()
    ping(best)
    clearTimeout(doubt)
    doubt = setTimeout(() => best && heard < t0 && lose(why), 3000)
  }

  const line = (srv) => {
    const read = decoder(() => {
      chunk = heard = Date.now()
    })
    return makeLine(mqtt, srv, {
      topics: [topic(code, 'status'), topic(code, 'all'), topic(code, `to/${pid}`)],
      last: (L) => {
        // у кожного з’єднання свій номер: запізніле прощання старого не вижене нове
        L.sid = `${page}.${++serial}`
        return { topic: up, payload: JSON.stringify({ t: 'bye', pid, sid: L.sid }) }
      },
      onUp: (L) => {
        if (dead || best) return
        asked ||= Date.now()
        ping(L)
        tell()
      },
      onDown: (L) => {
        if (dead) return
        L.hit = false
        if (L !== best) return tell()
        say('offline', 'closed')
        seek()
      },
      onMsg: (L, t, s, old) => {
        if (dead) return
        if (t.endsWith('/status')) {
          // збережена позначка могла застаріти, віримо лише живим повідомленням
          if (s === 'offline' && !old && L === best) check('nohost') // обірвалась лише ця лінія чи Майстер пішов?
          else if (s === 'online' && !best) greet(L) // так озивається старий Майстер
          return
        }
        const m = read(s)
        if (!m || (best && best !== L)) return
        miss = 0
        heard = Date.now()
        if (m.t === 'host-up') {
          if (m.v === 2) v2 = true
          if (!best) found(L)
          else if (m.re || (m.k === 0 && m.n > mark)) greet(L)
          return
        }
        if (t.endsWith('/all')) {
          if (m.t === 'host-down' && best) lose('nohost')
          return
        }
        if (!best) take(L)
        onData(m)
      },
    })
  }

  const beat = setInterval(() => {
    if (!mqtt) return
    if (best) {
      if (Date.now() - pingAt < CARE) return
      if (v2 && miss >= 2) return lose('')
      miss++
      ping(best)
      return
    }
    turn++
    for (const L of lines) {
      if (!L?.up) continue
      ping(L)
      if (turn % 2) greet(L) // старий Майстер не знає запитання, але на вітання відповість
    }
    tell()
  }, ASK)
  // повернулись до вкладки чи з’явилась мережа: одразу перевіряємо, чи все ще працює
  const wake = () => {
    if (document.hidden) return
    lines.forEach((L) => L?.hurry())
    check('')
  }
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('online', wake)

  onState('connecting', '')
  loadMqtt().then(
    (m) => {
      if (dead) return
      mqtt = m
      seek()
    },
    () => say('offline', 'load')
  )
  return {
    send: (m) => best && send(best, m),
    // чи саме зараз приходить щось велике (картинки)
    busy: () => Date.now() - chunk < 4000,
    close() {
      if (dead) return
      dead = true
      clearInterval(beat)
      clearTimeout(doubt)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
      lines.forEach((L) => L?.stop([[up, { t: 'bye', pid, sid: L.sid }]]))
    },
  }
}

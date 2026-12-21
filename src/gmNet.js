// Онлайн-кімната «Майстра гри»: з’єднання «точка-точка» (WebRTC) через PeerJS.
// Окремого сервера гри немає: безкоштовний сервіс PeerJS лише допомагає знайти один одного, далі дані йдуть напряму.
// Вкладка Майстра має лишатися відкритою — саме вона є «кімнатою».

const PREFIX = 'dnd-tavern-'
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // без схожих I, L, O, 0, 1
export const MAX_PLAYERS = 12

export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => ALPHA[b % ALPHA.length]).join('')
export const validCode = (s) => typeof s === 'string' && /^[A-HJKMNP-Z2-9]{6}$/.test(s)

// для перевірки на власному сервері: window.__GM_PEER__ = { host, port, path, secure }
const peerOpts = () => (typeof window !== 'undefined' && window.__GM_PEER__) || {}
const loadPeer = () => import('peerjs').then((m) => m.Peer || m.default)

// ім’я гравця: без службових символів і розмітки, до 24 знаків
export const cleanName = (s, fallback = '') => {
  const v = typeof s === 'string' ? [...s].filter((ch) => ch.charCodeAt(0) > 31 && ch !== '<' && ch !== '>').join('').trim().slice(0, 24) : ''
  return v || fallback
}

export const roomLink = (code) => {
  const u = new URL(window.location.href)
  u.search = `?room=${code}`
  u.hash = ''
  return u.toString()
}

// Кімната Майстра. onState('starting' | 'open' | 'error', причина), onConn(conn) — коли хтось підключився.
export function hostRoom(code, { onState, onConn }) {
  let peer = null
  let closed = false
  ;(async () => {
    onState('starting')
    try {
      const Peer = await loadPeer()
      if (closed) return
      peer = new Peer(PREFIX + code, peerOpts())
      peer.on('open', () => !closed && onState('open'))
      peer.on('connection', (conn) => !closed && onConn(conn))
      peer.on('disconnected', () => {
        // втратили зв’язок із сервером пошуку — повертаємось, наявні з’єднання від цього не рвуться
        setTimeout(() => {
          if (!closed && peer && peer.disconnected && !peer.destroyed) {
            try {
              peer.reconnect()
            } catch {
              // ще раз спробуємо при наступній події
            }
          }
        }, 1500)
      })
      peer.on('error', (e) => {
        if (closed) return
        if (e.type === 'unavailable-id') onState('error', 'taken')
        else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' || e.type === 'socket-closed') onState('error', 'network')
        else if (e.type !== 'peer-unavailable') onState('error', e.type || 'unknown')
      })
    } catch {
      if (!closed) onState('error', 'load')
    }
  })()
  return {
    close() {
      closed = true
      try {
        peer?.destroy()
      } catch {
        // уже закрито
      }
    },
  }
}

// Гравець: сам перепідключається, якщо зв’язок урвався або Майстер перезавантажив вкладку.
// onState('connecting' | 'online' | 'offline', причина), onData(повідомлення)
export function joinRoom(code, { onState, onData }) {
  let peer = null
  let conn = null
  let dead = false
  let timer = 0
  let guard = 0
  const drop = () => {
    clearTimeout(guard)
    try {
      conn?.close()
    } catch {
      // уже закрито
    }
    try {
      peer?.destroy()
    } catch {
      // уже закрито
    }
    conn = null
    peer = null
  }
  const retry = (why) => {
    if (dead) return
    drop()
    onState('offline', why)
    clearTimeout(timer)
    timer = setTimeout(go, 2500)
  }
  const go = async () => {
    if (dead) return
    onState('connecting')
    try {
      const Peer = await loadPeer()
      if (dead) return
      const p = new Peer(peerOpts())
      peer = p
      guard = setTimeout(() => peer === p && retry('timeout'), 14000)
      p.on('open', () => {
        if (dead || peer !== p) return
        const c = p.connect(PREFIX + code, { reliable: true })
        conn = c
        c.on('open', () => {
          if (dead || conn !== c) return
          clearTimeout(guard)
          onState('online')
        })
        c.on('data', (d) => !dead && conn === c && onData(d))
        c.on('close', () => conn === c && retry('closed'))
        c.on('error', () => conn === c && retry('error'))
      })
      p.on('error', (e) => peer === p && retry(e.type === 'peer-unavailable' ? 'nohost' : e.type || 'error'))
    } catch {
      retry('load')
    }
  }
  go()
  return {
    send(msg) {
      try {
        if (conn?.open) conn.send(msg)
      } catch {
        // зв’язок щойно урвався — перепідключення спрацює саме
      }
    },
    close() {
      dead = true
      clearTimeout(timer)
      drop()
    },
  }
}

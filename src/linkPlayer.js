// Програвач музики за посиланням для «Майстра гри»: YouTube (відео й плейлисти), SoundCloud, прямі файли mp3/ogg/m4a
// та вбудовані мелодії арени. Однаковий для Майстра й гравців.
import { createMusic } from './music'

export const AMB = ['forest', 'battle', 'tavern', 'city']
const YT_ID = /^[\w-]{11}$/
const YT_LIST = /^[\w-]{12,64}$/
const FILE = /\.(mp3|ogg|oga|opus|m4a|aac|wav|flac|weba|webm)$/i

// Трек: { ty: 'yt' | 'ytl' | 'sc' | 'file' | 'amb', s: джерело, v?: перше відео плейлиста }
// Посилання й дані від інших учасників кімнати проходять ту саму перевірку: нічого зайвого у вікно не потрапить.
export function cleanTrack(t) {
  if (!t || typeof t !== 'object' || typeof t.s !== 'string') return null
  if (t.ty === 'amb') return AMB.includes(t.s) ? { ty: 'amb', s: t.s } : null
  if (t.ty === 'yt') return YT_ID.test(t.s) ? { ty: 'yt', s: t.s } : null
  if (t.ty === 'ytl') return YT_LIST.test(t.s) ? { ty: 'ytl', s: t.s, ...(YT_ID.test(t.v || '') ? { v: t.v } : {}) } : null
  if (t.ty !== 'sc' && t.ty !== 'file') return null
  try {
    const u = new URL(t.s)
    if (u.protocol !== 'https:' || t.s.length > 1200) return null
    if (t.ty === 'sc' && !/^(www\.|m\.|on\.)?soundcloud\.com$/.test(u.hostname)) return null
    return { ty: t.ty, s: u.href }
  } catch {
    return null
  }
}

// Посилання → трек. Повертає { track } або { why: 'empty' | 'bad' | 'spotify' | 'private' }
export function parseLink(raw) {
  let s = (raw || '').trim()
  if (!s) return { why: 'empty' }
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`
  let u
  try {
    u = new URL(s.replace(/^http:/i, 'https:'))
  } catch {
    return { why: 'bad' }
  }
  const h = u.hostname.replace(/^(www|m|music)\./, '')
  if (h === 'youtu.be' || h === 'youtube.com' || h === 'youtube-nocookie.com') {
    const p = u.pathname.split('/').filter(Boolean)
    const v = h === 'youtu.be' ? p[0] : u.searchParams.get('v') || (/^(embed|shorts|live|v)$/.test(p[0]) ? p[1] : '')
    const list = u.searchParams.get('list') || ''
    // «Переглянути пізніше», «Вподобані» та автомікси чужим програвачам не віддаються
    const open = YT_LIST.test(list) && !/^(WL|LL|LM|RD)/.test(list)
    if (open) return { track: cleanTrack({ ty: 'ytl', s: list, v }) }
    if (YT_ID.test(v || '')) return { track: { ty: 'yt', s: v } }
    return { why: list ? 'private' : 'bad' }
  }
  if (/(^|\.)soundcloud\.com$/.test(h)) return u.pathname.length > 1 ? { track: cleanTrack({ ty: 'sc', s: u.origin + u.pathname + (u.searchParams.get('si') ? '' : u.search) }) } : { why: 'bad' }
  if (/spotify\.com$|deezer\.com$|music\.apple\.com$/.test(u.hostname)) return { why: 'spotify' }
  if (/dropbox\.com$/.test(h)) {
    u.searchParams.delete('dl')
    u.searchParams.set('raw', '1')
    return { track: { ty: 'file', s: u.href } }
  }
  if (FILE.test(u.pathname) || /cdn\.discordapp\.com$|media\.discordapp\.net$/.test(u.hostname)) return { track: { ty: 'file', s: u.href } }
  return { why: 'bad' }
}

export const nameOf = (t) => (t.ty === 'file' ? decodeURIComponent(new URL(t.s).pathname.split('/').pop() || '').replace(/\.\w+$/, '').replace(/[_+-]+/g, ' ').trim() : '')

// Назва треку за посиланням (необов’язкова: без неї покажеться адреса)
export async function fetchTitle(t) {
  const url = t.ty === 'yt' ? `https://www.youtube.com/watch?v=${t.s}` : t.ty === 'ytl' ? `https://www.youtube.com/playlist?list=${t.s}` : t.ty === 'sc' ? t.s : ''
  if (!url) return ''
  try {
    const r = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout?.(7000) })
    const j = await r.json()
    return typeof j.title === 'string' ? j.title.slice(0, 120) : ''
  } catch {
    return ''
  }
}

/* ---------- сторонні програвачі: скрипт вантажиться лише коли він справді потрібен ---------- */
const script = (src, ready) =>
  new Promise((ok, bad) => {
    const s = document.createElement('script')
    s.src = src
    s.async = true
    s.onerror = () => bad(new Error('load'))
    document.head.append(s)
    const t0 = Date.now()
    const id = setInterval(() => {
      const v = ready()
      if (v) {
        clearInterval(id)
        ok(v)
      } else if (Date.now() - t0 > 15000) {
        clearInterval(id)
        bad(new Error('timeout'))
      }
    }, 60)
  })
let yt = null
const loadYt = () => (yt ||= script('https://www.youtube.com/iframe_api', () => window.YT?.Player && window.YT).catch((e) => ((yt = null), Promise.reject(e))))
let sc = null
const loadSc = () => (sc ||= script('https://w.soundcloud.com/player/api.js', () => window.SC?.Widget && window.SC).catch((e) => ((sc = null), Promise.reject(e))))

// host — елемент, у якому з’являється відео; files — вбудовані мелодії;
// cb: onState('play' | 'pause' | 'load'), onEnd(), onError(код), onTitle(назва), onBlocked() — браузер чекає кліку
export function createLinkPlayer(host, files, cb) {
  let impl = null
  let ty = null
  let vol = 0.6
  let turn = 0
  let dead = false

  const kill = () => {
    try {
      impl?.destroy()
    } catch {
      // уже прибрано
    }
    impl = null
    ty = null
    host.replaceChildren()
  }

  const make = {
    amb(tr) {
      const e = createMusic(files)
      e.setVolume(vol)
      return {
        start(t, o) {
          e.play(t.s)
          if (!o.play) e.stop()
          cb.onState(o.play ? 'play' : 'pause')
          this.on = o.play
          this.s = t.s
        },
        play() {
          e.play(this.s)
          cb.onState('play')
        },
        pause() {
          e.stop()
          cb.onState('pause')
        },
        seek() {},
        volume: (v) => e.setVolume(v),
        time: () => ({ t: 0, d: 0, li: 0 }),
        destroy: () => e.stop(),
        tr,
      }
    },
    file() {
      const a = new Audio()
      a.preload = 'auto'
      a.volume = vol
      let from = 0
      const go = () =>
        a.play().catch((e) => {
          if (e.name === 'NotAllowedError') cb.onBlocked()
        })
      a.onplaying = () => cb.onState('play')
      a.onpause = () => !a.ended && cb.onState('pause')
      a.onended = () => cb.onEnd()
      a.onerror = () => a.src && cb.onError('file')
      a.onloadedmetadata = () => {
        if (from > 0 && from < (a.duration || Infinity)) a.currentTime = from
      }
      return {
        start(t, o) {
          from = o.pos
          a.src = t.s
          cb.onState('load')
          if (o.play) go()
        },
        play: go,
        pause: () => a.pause(),
        seek: (s) => {
          a.currentTime = s
        },
        volume: (v) => {
          a.volume = v
        },
        time: () => ({ t: a.currentTime || 0, d: Number.isFinite(a.duration) ? a.duration : 0, li: 0 }),
        destroy() {
          a.onerror = null
          a.pause()
          a.removeAttribute('src')
          a.load()
        },
      }
    },
    yt() {
      let p = null
      let want = null
      let ready = false
      let list = false
      let check = 0
      const run = () => {
        const { t, o } = want
        list = t.ty === 'ytl'
        const at = Math.max(0, Math.floor(o.pos))
        if (list) p[o.play ? 'loadPlaylist' : 'cuePlaylist']({ listType: 'playlist', list: t.s, index: o.li, startSeconds: at })
        else p[o.play ? 'loadVideoById' : 'cueVideoById']({ videoId: t.s, startSeconds: at })
        clearTimeout(check)
        // не заграло й не вантажиться — браузер не дозволив звук без кліку
        if (o.play) check = setTimeout(() => ready && [-1, 2, 5].includes(p.getPlayerState?.()) && cb.onBlocked(), 4500)
      }
      const slot = document.createElement('div')
      host.append(slot)
      loadYt().then(
        (YT) => {
          if (!want || dead || !slot.isConnected) return
          p = new YT.Player(slot, {
            width: '100%',
            height: '100%',
            host: 'https://www.youtube-nocookie.com',
            playerVars: { autoplay: 0, controls: 1, rel: 0, playsinline: 1, origin: window.location.origin },
            events: {
              onReady: () => {
                ready = true
                p.setVolume(Math.round(vol * 100))
                run()
              },
              onStateChange: (e) => {
                if (e.data === 1) {
                  clearTimeout(check)
                  cb.onState('play')
                  const n = p.getVideoData?.()?.title
                  if (n) cb.onTitle(n)
                } else if (e.data === 2) cb.onState('pause')
                else if (e.data === 3) cb.onState('load')
                else if (e.data === 0) {
                  const l = p.getPlaylist?.()
                  if (!list || !l?.length || p.getPlaylistIndex() >= l.length - 1) cb.onEnd()
                }
              },
              onError: (e) => {
                clearTimeout(check)
                // у плейлисті заборонене відео просто пропускаємо
                const l = p.getPlaylist?.()
                if (list && l?.length && p.getPlaylistIndex() < l.length - 1) p.nextVideo()
                else cb.onError(e.data === 101 || e.data === 150 ? 'embed' : e.data === 100 ? 'gone' : 'yt')
              },
              onAutoplayBlocked: () => cb.onBlocked(),
            },
          })
        },
        () => !dead && cb.onError('net')
      )
      return {
        start(t, o) {
          want = { t, o }
          cb.onState('load')
          if (ready) run()
        },
        play: () => ready && p.playVideo(),
        pause: () => {
          clearTimeout(check)
          if (ready) p.pauseVideo()
        },
        seek: (s) => ready && p.seekTo(s, true),
        volume: (v) => ready && p.setVolume(Math.round(v * 100)),
        step: (d) => {
          const l = ready && list && p.getPlaylist?.()
          const i = l ? p.getPlaylistIndex() + d : -1
          if (!l || i < 0 || i >= l.length) return false
          p.playVideoAt(i)
          return true
        },
        time: () => (ready && p.getDuration ? { t: p.getCurrentTime() || 0, d: p.getDuration() || 0, li: list ? Math.max(0, p.getPlaylistIndex()) : 0 } : { t: 0, d: 0, li: 0 }),
        destroy() {
          clearTimeout(check)
          want = null
          if (ready) p.destroy()
        },
      }
    },
    sc() {
      let w = null
      let ready = false
      let now = { t: 0, d: 0, li: 0 }
      let want = null
      const run = (SC) => {
        const { t, o } = want
        ready = false
        host.replaceChildren()
        const f = document.createElement('iframe')
        f.allow = 'autoplay'
        f.title = 'SoundCloud'
        f.src = `https://w.soundcloud.com/player/?url=${encodeURIComponent(t.s)}&auto_play=${o.play}&visual=true&show_comments=false&show_teaser=false&hide_related=true`
        host.append(f)
        w = SC.Widget(f)
        const E = SC.Widget.Events
        w.bind(E.READY, () => {
          ready = true
          w.setVolume(Math.round(vol * 100))
          if (o.pos > 1) w.seekTo(o.pos * 1000)
          w.getDuration((d) => (now = { ...now, d: d / 1000 }))
          w.getCurrentSound((x) => x?.title && cb.onTitle(x.title))
        })
        w.bind(E.PLAY, () => cb.onState('play'))
        w.bind(E.PAUSE, () => cb.onState('pause'))
        w.bind(E.PLAY_PROGRESS, (e) => (now = { ...now, t: e.currentPosition / 1000 }))
        w.bind(E.FINISH, () => cb.onEnd())
        w.bind(E.ERROR, () => cb.onError('gone'))
      }
      return {
        start(t, o) {
          want = { t, o }
          now = { t: o.pos, d: 0, li: 0 }
          cb.onState('load')
          loadSc().then(
            (SC) => !dead && want?.t === t && run(SC),
            () => !dead && cb.onError('net')
          )
        },
        play: () => ready && w.play(),
        pause: () => ready && w.pause(),
        seek: (s) => ready && w.seekTo(s * 1000),
        volume: (v) => ready && w.setVolume(Math.round(v * 100)),
        time: () => now,
        destroy() {
          want = null
        },
      }
    },
  }

  return {
    load(t, { pos = 0, li = 0, play = true } = {}) {
      turn++
      const kind = t.ty === 'ytl' ? 'yt' : t.ty
      // програвач того самого виду лишаємо: він уже має дозвіл на звук
      if (kind !== ty) {
        kill()
        ty = kind
        impl = make[kind](t)
      }
      impl.start(t, { pos, li, play })
      return turn
    },
    play: () => impl?.play(),
    pause: () => impl?.pause(),
    seek: (s) => impl?.seek(s),
    step: (d) => impl?.step?.(d) || false,
    time: () => impl?.time() || { t: 0, d: 0, li: 0 },
    setVolume(v) {
      vol = v
      impl?.volume(v)
    },
    stop: kill,
    destroy() {
      dead = true
      kill()
    },
  }
}

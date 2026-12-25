// «Майстер гри» — програма для Windows. Тут вікно, файли ігор і внутрішній сервер, що віддає вміст вікна.
const { app, BrowserWindow, Menu, dialog, ipcMain, session, shell } = require('electron')
const fs = require('node:fs')
const fsp = require('node:fs/promises')
const http = require('node:http')
const path = require('node:path')

const WEB = path.join(__dirname, 'dist', 'web')
const EXT = '.tavern'
const PORTS = [47821, 47822, 47823, 0]
const MAX = 200 * 1024 * 1024

app.setName('Майстер гри')
app.setPath('userData', process.env.TAVERN_DATA || path.join(app.getPath('appData'), 'TavernGameMaster'))
const GAMES = process.env.TAVERN_DIR || path.join(app.getPath('documents'), 'Таверна Пригод')

let win = null
let base = ''
let pending = null // гра, яку відкрили подвійним клацанням, поки вікно ще вантажиться
let ready = false
let closing = false

const BAR = { color: '#313131', symbolColor: '#cfcfcf', height: 31 } // кнопки Windows у нашому верхньому рядку

// Розмір усього вікна (A−/A+). Менше за звичайний не буває.
const ZOOMS = [1, 1.15, 1.3, 1.5, 1.75]
let zoom = 0
const setZoom = (i) => {
  zoom = Math.min(ZOOMS.length - 1, Math.max(0, i))
  win?.webContents.setZoomFactor(ZOOMS[zoom])
  if (process.platform === 'win32') win?.setTitleBarOverlay({ ...BAR, height: Math.round(32 * ZOOMS[zoom]) - 1 })
  return { min: zoom === 0, max: zoom === ZOOMS.length - 1 }
}

// ───────────── Файли ігор ─────────────
const clean = (name) => {
  const s = String(name || '')
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
    .replace(/^[. ]+|[. ]+$/g, '')
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s) ? `_${s}` : s
}
// id гри — це назва її файла без шляху; нічого поза папкою ігор вікно не дістане
const fileOf = (id) => {
  if (typeof id !== 'string' || path.basename(id) !== id || !id.endsWith(EXT) || /[/\\]/.test(id)) throw new Error('bad id')
  return path.join(GAMES, id)
}
const exists = (p) => fsp.access(p).then(() => true, () => false)
const freeName = async (name) => {
  const n = clean(name) || 'Гра'
  for (let i = 1; ; i++) {
    const id = `${i === 1 ? n : `${n} ${i}`}${EXT}`
    if (!(await exists(path.join(GAMES, id)))) return id
  }
}
const nameOf = (id) => id.slice(0, -EXT.length)
const parse = (text) => {
  const f = JSON.parse(text)
  if (f?.app !== 'dnd-tavern' || !f.data || typeof f.data !== 'object') throw new Error('not a game')
  return f
}
const load = async (file) => {
  const st = await fsp.stat(file)
  if (st.size > MAX) throw new Error('too big')
  return parse(await fsp.readFile(file, 'utf8'))
}
// Спершу пишемо поруч, потім підміняємо: якщо світло зникне посеред запису, стара гра лишиться цілою
const put = async (id, data, room) => {
  const file = fileOf(id)
  await fsp.mkdir(GAMES, { recursive: true })
  const tmp = `${file}.tmp`
  await fsp.writeFile(tmp, JSON.stringify({ app: 'dnd-tavern', v: 1, name: nameOf(id), saved: new Date().toISOString(), room: room || undefined, data }))
  for (let i = 0; ; i++) {
    try {
      await fsp.rename(tmp, file)
      return
    } catch (e) {
      // антивірус чи OneDrive можуть на мить зайняти файл
      if (i >= 5) throw e
      await new Promise((r) => setTimeout(r, 120 * (i + 1)))
    }
  }
}

const seen = new Map() // щоб не перечитувати файли, які не змінились
const about = async (id) => {
  const file = fileOf(id)
  const st = await fsp.stat(file)
  const was = seen.get(id)
  if (was?.changed === st.mtimeMs) return was
  const out = { id, name: nameOf(id), changed: st.mtimeMs }
  try {
    const { data } = await load(file)
    const world = data.ui?.world === 'sphere' ? 'sphere' : 'sun'
    const all = ['sun', 'sphere'].flatMap((w) => data.scenes?.[w]?.layers || [])
    const sc = data.scenes?.[world] || {}
    out.world = world
    out.loc = typeof sc.loc === 'string' ? sc.loc : ''
    out.chars = all.filter((L) => L?.kind === 'char').length
    out.mons = all.filter((L) => L?.kind === 'mon').length
    out.dots = (sc.layers || [])
      .filter((L) => L && !L.hidden && Number.isFinite(L.x) && Number.isFinite(L.y))
      .slice(0, 40)
      .map((L) => ({ x: L.x, y: L.y, s: Number(L.size) || 1, k: String(L.kind) }))
  } catch {
    out.bad = true
  }
  seen.set(id, out)
  return out
}

// Файл із будь-якого місця: якщо він не в папці ігор, кладемо туди копію
const bring = async (file) => {
  if (path.extname(file).toLowerCase() !== EXT) throw new Error('bad file')
  if (path.resolve(path.dirname(file)).toLowerCase() === path.resolve(GAMES).toLowerCase()) return path.basename(file)
  const f = await load(file)
  const id = await freeName(path.basename(file, path.extname(file)))
  await put(id, f.data, f.room)
  return id
}

const api = {
  'games:list': async () => {
    await fsp.mkdir(GAMES, { recursive: true })
    const names = (await fsp.readdir(GAMES)).filter((n) => n.endsWith(EXT))
    const list = await Promise.all(names.map((n) => about(n).catch(() => null)))
    return list.filter(Boolean).sort((a, b) => b.changed - a.changed)
  },
  'games:read': async (id) => {
    const f = await load(fileOf(id))
    return { id, name: nameOf(id), data: f.data, room: typeof f.room === 'string' ? f.room : '' }
  },
  'games:write': async (id, data, room) => {
    if (!data || typeof data !== 'object') throw new Error('bad data')
    await put(id, data, typeof room === 'string' ? room.slice(0, 8) : '')
  },
  'games:create': async (name) => {
    const id = await freeName(name)
    await put(id, {}, '')
    return id
  },
  'games:rename': async (id, name) => {
    const n = clean(name)
    if (!n || n === nameOf(id)) return id
    // зміна лише великих/малих літер — для Windows це той самий файл
    const same = n.toLowerCase() === nameOf(id).toLowerCase()
    const next = same ? `${n}${EXT}` : await freeName(n)
    await fsp.rename(fileOf(id), fileOf(next))
    return next
  },
  'games:copy': async (id) => {
    const f = await load(fileOf(id))
    const next = await freeName(nameOf(id))
    await put(next, f.data, '')
    return next
  },
  'games:trash': (id) => shell.trashItem(fileOf(id)),
  'games:reveal': async (id) => {
    if (id) shell.showItemInFolder(fileOf(id))
    else await shell.openPath(GAMES)
  },
  'games:pick': async (title) => {
    const r = await dialog.showOpenDialog(win, { title: String(title || ''), filters: [{ name: 'Таверна Пригод', extensions: ['tavern'] }], properties: ['openFile'] })
    return r.canceled ? null : bring(r.filePaths[0])
  },
  'games:saveAs': async (id, title) => {
    const r = await dialog.showSaveDialog(win, { title: String(title || ''), defaultPath: path.join(app.getPath('desktop'), id), filters: [{ name: 'Таверна Пригод', extensions: ['tavern'] }] })
    if (r.canceled || !r.filePath) return false
    await fsp.copyFile(fileOf(id), r.filePath)
    return true
  },
  'app:pending': () => {
    ready = true
    const p = pending
    pending = null
    return p
  },
  'app:version': () => app.getVersion(),
  'app:zoom': (d) => setZoom(zoom + (d > 0 ? 1 : d < 0 ? -1 : 0)),
  'app:fullscreen': () => win?.setFullScreen(!win.isFullScreen()),
  'app:quit': () => win?.close(),
  'app:flushed': () => {
    closing = true
    win?.close()
  },
}
for (const [name, fn] of Object.entries(api)) {
  ipcMain.handle(name, (e, ...a) => {
    if (!e.senderFrame || new URL(e.senderFrame.url).origin !== base) throw new Error('no')
    return fn(...a)
  })
}

const openArg = async (argv) => {
  const f = argv.slice(1).find((a) => a.toLowerCase().endsWith(EXT) && fs.existsSync(a))
  if (!f) return
  const got = await bring(path.resolve(f)).then((id) => ({ id }), () => ({ bad: true }))
  if (ready) win?.webContents.send('app:open', got)
  else pending = got
}

// ───────────── Внутрішній сервер ─────────────
// Вміст вікна йде з 127.0.0.1, а не з file://: інакше YouTube і буфер обміну не працюють. Ззовні комп’ютера він недоступний.
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webm': 'video/webm', '.mp4': 'video/mp4' }
const serve = async (req, res) => {
  try {
    if (`http://${req.headers.host}` !== base) return res.writeHead(403).end()
    const p = decodeURIComponent(new URL(req.url, base).pathname)
    const file = path.join(WEB, p === '/' ? 'index.html' : p)
    if (!file.startsWith(WEB + path.sep)) return res.writeHead(403).end()
    const { size } = await fsp.stat(file)
    const head = { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': p.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache' }
    // перемотка музики просить шматок файла
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
    if (m && (m[1] || m[2])) {
      const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]))
      const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1
      if (start > end) return res.writeHead(416, { 'content-range': `bytes */${size}` }).end()
      res.writeHead(206, { ...head, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 })
      return fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res)
    }
    res.writeHead(200, { ...head, 'content-length': size })
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res)
  } catch {
    if (!res.headersSent) res.writeHead(404)
    res.end()
  }
}
const listen = async () => {
  for (const port of PORTS) {
    const s = http.createServer(serve)
    const ok = await new Promise((r) => s.once('error', () => r(false)).listen(port, '127.0.0.1', () => r(true)))
    if (ok) {
      base = `http://127.0.0.1:${s.address().port}`
      return
    }
  }
}

// ───────────── Вікно ─────────────
const BOUNDS = () => path.join(app.getPath('userData'), 'window.json')
const web = (u) => /^https?:\/\//i.test(u)
const createWindow = () => {
  let b = {}
  try {
    b = JSON.parse(fs.readFileSync(BOUNDS(), 'utf8'))
  } catch {
    // перший запуск
  }
  win = new BrowserWindow({
    width: Math.max(900, Number(b.width) || 1440),
    height: Math.max(600, Number(b.height) || 900),
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: '#1b1b1b',
    icon: path.join(__dirname, 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: BAR,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false, // згорнуте вікно Майстра далі тримає кімнату
      autoplayPolicy: 'no-user-gesture-required',
    },
  })
  if (b.max !== false) win.maximize()
  win.webContents.on('did-finish-load', () => setZoom(Number(b.zoom) || 0))
  win.once('ready-to-show', () => win.show())
  const wc = win.webContents
  wc.setWindowOpenHandler(({ url }) => {
    if (web(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  wc.on('will-navigate', (e, url) => {
    if (new URL(url).origin === base) return
    e.preventDefault()
    if (web(url)) shell.openExternal(url)
  })
  win.on('close', (e) => {
    fs.writeFileSync(BOUNDS(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized(), zoom }))
    if (closing || !ready || wc.isCrashed()) return
    // спершу дописуємо гру у файл, потім закриваємось
    e.preventDefault()
    wc.send('app:flush')
    setTimeout(() => {
      closing = true
      win?.close()
    }, 4000)
  })
  win.on('closed', () => {
    win = null
  })
  win.loadURL(base)
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.commandLine.appendSwitch('disable-component-update')
  app.on('second-instance', (_e, argv) => {
    if (win?.isMinimized()) win.restore()
    win?.focus()
    openArg(argv)
  })
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null)
    const can = (p) => p === 'clipboard-sanitized-write' || p === 'fullscreen'
    session.defaultSession.setPermissionRequestHandler((_wc, p, cb) => cb(can(p)))
    session.defaultSession.setPermissionCheckHandler((_wc, p) => can(p))
    await fsp.mkdir(app.getPath('userData'), { recursive: true })
    await listen()
    await openArg(process.argv)
    createWindow()
  })
}

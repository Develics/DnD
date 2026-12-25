// Єдиний місток між вікном і комп’ютером: вікно може робити лише те, що тут перелічено.
const { contextBridge, ipcRenderer } = require('electron')

const ask = (name) => (...a) => ipcRenderer.invoke(name, ...a)
const on = (name) => (fn) => {
  const h = (_e, v) => fn(v)
  ipcRenderer.on(name, h)
  return () => ipcRenderer.removeListener(name, h)
}

contextBridge.exposeInMainWorld('tavern', {
  list: ask('games:list'),
  read: ask('games:read'),
  write: ask('games:write'),
  create: ask('games:create'),
  rename: ask('games:rename'),
  copy: ask('games:copy'),
  trash: ask('games:trash'),
  reveal: ask('games:reveal'),
  pick: ask('games:pick'),
  saveAs: ask('games:saveAs'),
  pending: ask('app:pending'),
  version: ask('app:version'),
  zoom: ask('app:zoom'),
  fullscreen: ask('app:fullscreen'),
  quit: ask('app:quit'),
  flushed: ask('app:flushed'),
  onOpen: on('app:open'),
  onFlush: on('app:flush'),
})

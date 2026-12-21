// Кнопки вікон (боги, артефакти, зброя, питомці, світи, класи): розмір тексту A− A+ і розмір вікна.
// Вигляд один на всі вікна й запам’ятовується в браузері. Менше за стандартний розмір не буває.
import { useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import './modalview.css'

const ZOOMS = [1, 1.15, 1.3, 1.5, 1.75]
const KEY = 'dnd-modal-view'
const T = {
  uk: { smaller: 'Менший текст', bigger: 'Більший текст', big: 'Збільшити вікно', std: 'Стандартний розмір вікна' },
  ru: { smaller: 'Меньше текст', bigger: 'Больше текст', big: 'Увеличить окно', std: 'Стандартный размер окна' },
}

const read = () => {
  try {
    const d = JSON.parse(localStorage.getItem(KEY))
    return { z: ZOOMS.includes(d?.z) ? d.z : 1, big: d?.big === true }
  } catch {
    return { z: 1, big: false }
  }
}
let state = read()
const subs = new Set()

// CSS читає змінну --mv-z та атрибути на <html>
const apply = () => {
  if (typeof document === 'undefined') return
  const r = document.documentElement
  r.style.setProperty('--mv-z', String(state.z))
  r.toggleAttribute('data-mv-z', state.z !== 1)
  r.toggleAttribute('data-mv-big', state.big)
}
apply()

const set = (patch) => {
  state = { ...state, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // не страшно: просто не запам’ятається
  }
  apply()
  subs.forEach((f) => f())
}
const subscribe = (f) => {
  subs.add(f)
  return () => subs.delete(f)
}
const get = () => state

export function ModalTools() {
  const { i18n } = useTranslation()
  const V = useSyncExternalStore(subscribe, get)
  const t = T[i18n.language === 'ru' ? 'ru' : 'uk']
  const i = ZOOMS.indexOf(V.z)
  return (
    <div className="mv-tools" role="toolbar" aria-label={`${t.smaller} / ${t.bigger}`} onClick={(e) => e.stopPropagation()}>
      <button onClick={() => set({ z: ZOOMS[i - 1] })} disabled={i <= 0} aria-label={t.smaller} title={t.smaller}>
        <span className="mv-a">A</span>−
      </button>
      <output className="mv-pct" aria-live="polite">{Math.round(V.z * 100)}%</output>
      <button onClick={() => set({ z: ZOOMS[i + 1] })} disabled={i >= ZOOMS.length - 1} aria-label={t.bigger} title={t.bigger}>
        <span className="mv-a">A</span>+
      </button>
      <button className="mv-size" onClick={() => set({ big: !V.big })} aria-pressed={V.big} aria-label={V.big ? t.std : t.big} title={V.big ? t.std : t.big}>
        {V.big ? '⤡' : '⤢'}
      </button>
    </div>
  )
}

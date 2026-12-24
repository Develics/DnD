// Відкрити картку будь-якого розділу з іншого місця сайту (пошук, скриня здобичі, «річ бога»).
// Розділ підписується через useOpener('weapons', ...), а відкриває — openThing({ sec: 'weapons', id: '...' }).
import { useEffect, useRef } from 'react'

const doors = new Map()

export function useOpener(sec, fn) {
  const last = useRef(fn)
  useEffect(() => {
    last.current = fn
  })
  useEffect(() => {
    const door = (t) => last.current(t)
    doors.set(sec, door)
    return () => {
      if (doors.get(sec) === door) doors.delete(sec)
    }
  }, [sec])
}

// at — якір, до якого гортається сторінка, щоб після закриття вікна людина опинилася в потрібному розділі
export function openThing(t) {
  if (t.at) document.getElementById(t.at)?.scrollIntoView({ behavior: 'auto', block: 'start' })
  doors.get(t.sec)?.(t)
}

// Усі міста й села разом: Тінеліс і Равенград (citiesData.js) та решта карти (папка lands).
import { CITIES as HOME } from './citiesData'
import { LANDS } from './lands'

export const CITIES = [...HOME, ...LANDS]

// Для Майстра гри: ref токена — «місто/житель»
export const npcRef = (cityId, id) => `${cityId}/${id}`
export const NPCS = new Map(CITIES.flatMap((c) => c.people.map((p) => [npcRef(c.id, p.id), { ...p, ref: npcRef(c.id, p.id), city: c }])))

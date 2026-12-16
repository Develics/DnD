// Допоміжне для картинок: з папки assets збирає словник «ім’я файла → адреса».
// Якщо в папці є кілька файлів з однаковим іменем (наприклад katana.png і katana.webp),
// береться найлегший формат: webp → jpg → png → gif. Тому старі важкі файли можна не видаляти.
const RANK = { webp: 0, avif: 0, jpg: 1, jpeg: 1, png: 2, gif: 3 }
const VIDEO = { mp4: 0, webm: 1 }
const ext = (p) => p.split('.').pop().toLowerCase()
const stem = (p) =>
  p
    .split('/')
    .pop()
    .replace(/\.[^.]+$/, '')

export function imageMap(files, norm = (s) => s.toLowerCase()) {
  const out = {}
  const best = {}
  for (const [path, url] of Object.entries(files)) {
    const e = ext(path)
    if (e in VIDEO) continue
    const key = norm(stem(path))
    const rank = RANK[e] ?? 9
    if (!(key in best) || rank < best[key]) {
      best[key] = rank
      out[key] = url
    }
  }
  return out
}

// Відео-анімації: ім’я файла → [{ src, type }], mp4 першим (його любить телефон), webm — запасний варіант
export function videoMap(files, norm = (s) => s.toLowerCase()) {
  const out = {}
  for (const [path, url] of Object.entries(files)) {
    const e = ext(path)
    if (!(e in VIDEO)) continue
    const key = norm(stem(path))
    ;(out[key] ||= []).push({ src: url, type: e === 'mp4' ? 'video/mp4' : 'video/webm', rank: VIDEO[e] })
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.rank - b.rank)
  return out
}

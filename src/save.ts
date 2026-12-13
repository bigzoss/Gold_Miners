import { levels, type Round } from './game.ts'

export const key = 'gold-miners.v1'
const fresh = () => ({
  completed: 0,
  stars: 0,
  best: levels.map(() => 0),
  sound: true,
  slow: false,
  taught: false,
  endlessBest: 0,
  bestWave: 0,
})
export function load() {
  const data = fresh()
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '{}')
    for (const k of ['endlessBest', 'bestWave'] as const)
      if (Number.isSafeInteger(value[k]) && value[k] > 0) data[k] = value[k]
    if (Number.isInteger(value.completed) && value.completed >= 0 && value.completed <= levels.length)
      data.completed = value.completed
    if (Number.isInteger(value.stars)) data.stars = value.stars & ((1 << data.completed) - 1)
    for (const k of ['slow', 'sound', 'taught'] as const)
      if (typeof value[k] === 'boolean') data[k] = value[k]
    data.best = levels.map((l, i) => {
      const b = value.best?.[i]
      return i < data.completed && Number.isInteger(b) && b > 0 && b <= l.limit ? b : 0
    })
  } catch {
    /* Storage is optional, including in private browsing. */
  }
  return data
}
export const progress = load()
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(progress))
  } catch {
    /* Session only. */
  }
}
export function complete(r: Round) {
  if (r.endless) return
  progress.completed = Math.max(progress.completed, r.index + 1)
  if (r.goldStar) progress.stars |= 1 << r.index
  if (!r.usedUndo) progress.best[r.index] = Math.min(progress.best[r.index] || Infinity, r.used)
  save()
}
export function recordEndless(r: Round) {
  if (!r.endless || (progress.endlessBest >= r.score && progress.bestWave >= r.wave)) return
  progress.endlessBest = Math.max(progress.endlessBest, r.score)
  progress.bestWave = Math.max(progress.bestWave, r.wave)
  save()
}

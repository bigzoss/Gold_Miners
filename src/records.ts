import type { Round } from './game.ts'

export type Result = { score: number; wave: number }
export type Entry = Result & { id: string; time: number }
type Run = Entry & { seed: number; shots: [number, number][] }
type Log = { rows: Entry[]; best?: Run }
const key = 'gold-miners.ranking.v1'

function valid(row: Entry) {
  return (
    row &&
    typeof row.id === 'string' &&
    Number.isSafeInteger(row.score) &&
    row.score >= 0 &&
    Number.isSafeInteger(row.wave) &&
    row.wave > 0 &&
    Number.isSafeInteger(row.time) &&
    row.time > 0 &&
    row.time <= 8640000000000000
  )
}
function sort(a: Entry, b: Entry) {
  return b.score - a.score || b.wave - a.wave || a.time - b.time
}
export function loadRecords(): Log {
  try {
    const log = JSON.parse(localStorage.getItem(key) ?? '{}')
    const rows = Array.isArray(log.rows) ? log.rows.filter(valid).sort(sort).slice(0, 10) : []
    const b = log.best
    const best =
      valid(b) && b.score > 0 && Number.isInteger(b.seed) && Array.isArray(b.shots) && b.shots.length <= 4096
        ? b
        : undefined
    return { rows, best }
  } catch {
    return { rows: [] }
  }
}
export let records = loadRecords()
export let volatile = false
const finished = new WeakMap<Round, Entry>()
export function finishRun(r: Round) {
  if (!r.endless || r.phase !== 'fail') return
  const existing = finished.get(r)
  if (existing) return existing
  const entry = {
    score: r.score,
    wave: r.wave,
    time: Date.now(),
    id: crypto.getRandomValues(new Uint32Array(3)).join('-'),
  }
  finished.set(r, entry)
  if (!volatile) records = loadRecords()
  records.rows = [...records.rows, entry].sort(sort).slice(0, 10)
  if (entry.score > 0 && r.shots.length <= 4096 && (!records.best || sort(entry, records.best) < 0)) {
    records.best = { ...entry, seed: r.seed, shots: r.shots }
  }
  try {
    localStorage.setItem(key, JSON.stringify(records))
  } catch {
    volatile = true
  }
  return entry
}
export function rankOf(r: Round | null) {
  const run = r && finished.get(r)
  return run ? records.rows.findIndex((row) => row.id === run.id) + 1 : 0
}

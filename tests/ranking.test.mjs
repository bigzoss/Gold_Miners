import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { Round } from '../src/game.ts'
import worker, { replay } from '../leaderboard/worker.mjs'
import { finishRun, rankOf, loadRecords } from '../src/records.ts'

function fixture(seed, withDouble = false) {
  const r = Round.endless(seed)
  if (withDouble) r.toggle('double')
  for (let i = 0; i < 5; i++) {
    if (!i) r.angle = 0
    else {
      let d = -55
      while (
        d < 55 &&
        r.items.some((o) => o.kind !== 'R' && Math.abs((Math.atan2(o.x - r.x, o.y) * 180) / Math.PI - d) < 16)
      )
        d++
      r.angle = d
    }
    r.fire()
    for (let j = 0; j < 6 && r.phase !== 'aim' && r.phase !== 'fail'; j++) r.tick(2, false, true)
  }
  assert.equal(r.phase, 'fail')
  return r
}

test('replay recomputes final scores, disallows unfinished or repeated skills', () => {
  const r = fixture(13, true)
  assert.deepEqual(replay(r.seed, r.shots), { score: 240, wave: 1 })
  assert.equal(replay(r.seed, r.shots.slice(1)), null)
  assert.equal(replay(r.seed, [...r.shots, [0, 1]]), null)
  r.shots[1][1] = 2
  assert.equal(replay(r.seed, r.shots), null)
  assert.equal(replay(1, Array(4097).fill([20, 0])), null)
})

test('local top ten records finished runs once and ignores legacy, broken and non-endless entries', () => {
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) },
  })
  data.set('gold-miners.v1', JSON.stringify({ bestWave: 50, endlessBest: 5000 }))
  assert.deepEqual(loadRecords().rows, [])
  assert.equal(finishRun(Round.endless()), undefined)
  assert.equal(finishRun(new Round(1)), undefined)
  const r = fixture(13, true)
  finishRun(r)
  finishRun(r)
  assert.equal(loadRecords().rows.length, 1)
  for (let i = 0; i < 12; i++) finishRun(fixture(13))
  assert.equal(loadRecords().rows.length, 10)
  assert.equal(rankOf(r), 1)
  assert.equal(loadRecords().best.score, 240)
  data.set('gold-miners.ranking.v1', 'broken')
  assert.equal(loadRecords().rows.length, 0)
})
test('sort ties by wave then time', () => {
  const rows = [
    { id: 'x', time: 1, score: 240, wave: 1 },
    { id: 'y', time: 4, score: 240, wave: 2 },
    { id: 'z', time: 2, score: 240, wave: 2 },
  ]
  globalThis.localStorage.setItem('gold-miners.ranking.v1', JSON.stringify({ rows }))
  assert.deepEqual(
    loadRecords().rows.map((r) => r.id),
    ['z', 'y', 'x'],
  )
})
test('online API accepts valid replays only, separates owners and supports withdrawal', async () => {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(readFileSync(new URL('../leaderboard/drizzle/0000_scores.sql', import.meta.url), 'utf8'))
  const DB = {
    prepare(sql) {
      const q = sqlite.prepare(sql)
      return {
        all: () => ({ results: q.all() }),
        bind: (...args) => ({ run: () => q.run(...args), first: () => q.get(...args) ?? null }),
      }
    },
  }
  async function post(params, code = 200) {
    const req = new Request('https://example.org/scores', {
      method: 'POST',
      headers: { Origin: 'https://bigzoss.github.io' },
      body: JSON.stringify(params),
    })
    const res = await worker.fetch(req, { DB })
    assert.equal(res.status, code)
    return res.json()
  }
  const token = 'a'.repeat(64),
    other = 'b'.repeat(64)
  const make = (seed, double = false) => {
    const { shots, score, wave } = fixture(seed, double)
    return { token, action: 'submit', name: '星光猫', score, wave, seed, shots }
  }
  const result = make(13, true)
  await post({ ...result, score: 800 }, 400)
  await post({ ...result, name: '<b>' }, 400)
  assert.equal((await post(result)).mine.rank, 1)
  assert.equal((await post(result)).rows.length, 1)
  assert.equal((await post(make(13))).mine.score, 240)
  await post({ ...result, token: other }, 409)
  assert.equal((await post({ ...make(13), token: other })).mine.rank, 2)
  const read = await post({ action: 'read', token: other })
  assert.deepEqual(Object.keys(read.rows[0]).sort(), ['name', 'score', 'wave'])
  assert.equal((await post({ action: 'remove', token })).rows.length, 1)
  assert.equal((await post({ action: 'read', token: other })).mine.rank, 1)
  sqlite.close()
})

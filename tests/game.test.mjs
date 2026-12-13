import test from 'node:test'
import assert from 'node:assert/strict'
import { Round, trace, hasTarget, minerals, levels, rad, waveItems } from '../src/game.ts'
import { complete, progress, load, recordEndless } from '../src/save.ts'

function play(r, angle, hz = 60) {
  r.angle = angle
  const item = r.ray.item
  assert.equal(r.fire(), true)
  assert.equal(r.fire(), false)
  for (let i = 0; i < hz * 4 && ['out', 'back', 'slide', 'tide'].includes(r.phase); i++) r.tick(1 / hz)
  return item?.id
}
const routes = [
  ['AD', [0, 1.8], 240],
  ['ACB', [-38.7, 17.7, 38.7], 320],
  ['ACB', [-41.4, 3.1, -18.5], 380],
  ['ADC', [34.1, 9, -40.3], 520],
  ['ACEBD', [-32.4, -13.2, 11.1, 47.7, 13.2], 560],
  ['BDGACE', [-36.5, -9.9, 5.3, 49.1, 36.5, 9.9], 760],
]
routes.forEach(([ids, angles, score], i) =>
  test(levels[i].name + ' · gold route', () => {
    for (const hz of [30, 60, 120]) {
      const r = new Round(i)
      assert.equal(angles.map((a) => play(r, a, hz)).join(''), ids)
      assert.equal(r.score, score)
      assert.equal(r.goldStar, true)
      assert.equal(r.fire(), false)
      assert.equal(r.phase, 'win')
    }
  }),
)
test('rock then mirrored route wins on last hook', () => {
  const r = new Round(1)
  play(r, 0)
  assert.deepEqual([r.x, r.score, r.remaining, r.items.length], [360, 0, 3, 4])
  for (const a of [38.7, -17.7, -38.7]) play(r, a)
  assert.equal(r.phase, 'win')
  assert.equal(r.remaining, 0)
  assert.equal(r.goldStar, false)
})
test('tutorial refunds only before first gold', () => {
  const r = new Round(0)
  play(r, 55)
  assert.equal(r.remaining, 4)
  play(r, 0)
  play(r, -55)
  assert.equal(r.remaining, 2)
})
test('restore failed round, then undo to original state', () => {
  const r = new Round(1)
  play(r, -39)
  play(r, -55)
  play(r, -55)
  assert.equal(r.phase, 'aim')
  assert.equal(r.remaining, 1)
  play(r, -55)
  assert.equal(r.phase, 'fail')
  r.undo()
  assert.equal(r.x, 168)
  assert.equal(r.phase, 'aim')
  r.undo()
  r.undo()
  r.undo()
  assert.deepEqual([r.score, r.x, r.remaining, r.items], [0, 360, 4, levels[1].items])
  for (const a of routes[1][1]) play(r, a)
  assert.equal(r.goldStar, false)
})
test('no early loss even if remaining gold value is insufficient', () => {
  const r = new Round(1)
  for (let count = 3; count >= 0; count--) {
    play(r, 0)
    assert.equal(r.remaining, count)
    assert.equal(r.phase, count ? 'aim' : 'fail')
  }
  assert.equal(r.fire(), false)
})
test('last hook can still win after three misses using stacked skills', () => {
  const r = new Round(1)
  for (let i = 0; i < 3; i++) play(r, 0)
  r.toggle('pierce')
  assert.equal(r.ray.item.id, 'C')
  r.toggle('double')
  assert.equal(r.multiplier, 2)
  play(r, 0)
  assert.deepEqual([r.phase, r.remaining, r.score], ['win', 0, 400])
  assert.equal(
    r.items.some((o) => o.kind === 'R'),
    true,
  )
})
test('skills can be cancelled, lock in flight, are spent on a miss and restored on undo', () => {
  const r = new Round(1)
  r.toggle('pierce')
  r.toggle('pierce')
  assert.equal(r.ray.item.kind, 'R')
  r.toggle('double')
  r.fire()
  r.toggle('pierce')
  assert.equal(r.skills.pierce, 'ready')
  for (let i = 0; i < 50; i++) r.tick(1 / 60)
  assert.equal(r.skills.double, 'spent')
  r.toggle('double')
  assert.equal(r.multiplier, 1)
  r.undo()
  assert.equal(r.multiplier, 2)
  play(r, -39)
  assert.equal(r.score, 120)
  assert.equal(r.multiplier, 1)
})
test('blocked cart shifts to a reachable angle for free', () => {
  const r = new Round(1)
  r.items = r.items.filter((o) => o.id === 'C' || o.kind === 'R')
  assert.equal(hasTarget(r.x, r.items), false)
  play(r, 0)
  assert.equal(r.phase, 'aim')
  assert.equal(r.remaining, 3)
  assert.equal(hasTarget(r.x, r.items), true)
})
test('endless: last hook collects third piece, skills refreshed, no story progress', () => {
  const r = Round.endless()
  const before = [progress.completed, progress.stars, progress.best.slice()]
  r.items = levels[0].items
  play(r, 55)
  play(r, 55)
  r.toggle('double')
  play(r, 0)
  play(r, -28)
  assert.equal(r.remaining, 1)
  const target = r.items.find((o) => o.id === 'C')
  play(r, Math.atan2(target.x - r.x, target.y) / rad)
  assert.deepEqual([r.score, r.wave, r.caught, r.remaining, r.phase], [360, 2, 0, 3, 'aim'])
  assert.equal(r.skills.double, 'ready')
  assert.equal(r.history.length, 0)
  r.undo()
  assert.equal(r.remaining, 3)
  recordEndless(r)
  complete(r)
  assert.deepEqual([progress.completed, progress.stars, progress.best], before)
  assert.equal(progress.endlessBest, 360)
  assert.equal(progress.bestWave, 2)
})
test('endless maps stay playable, non-overlapping and can advance beyond six waves', () => {
  let seed = 193
  const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
  const r = Round.endless()
  for (let wave = 1; wave <= 100; wave++) {
    r.items = waveItems(wave, rng)
    assert.equal(r.items.filter((o) => o.kind !== 'R').length, 6)
    assert.equal(r.ray.item.kind, 'M')
    for (const a of r.items)
      for (const b of r.items)
        if (a !== b)
          assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > minerals[a.kind].radius + minerals[b.kind].radius + 16)
    for (let n = 0; n < 3; n++) {
      const ore = r.items.find(
        (o) =>
          o.kind !== 'R' &&
          Math.abs(Math.atan2(o.x - r.x, o.y) / rad) < 55 &&
          trace(r.x, Math.atan2(o.x - r.x, o.y) / rad, r.items).item === o,
      )
      let angle = -55
      if (ore) angle = Math.atan2(ore.x - r.x, ore.y) / rad
      else while (angle < 55 && !minerals[trace(r.x, angle, r.items).item?.kind ?? 'R'].value) angle += 0.1
      play(r, angle)
    }
    assert.equal(r.wave, wave + 1)
    assert.equal(r.remaining, wave >= 3 ? 6 : 5)
  }
})
test('clamp both ends of rail and restore exact boarding position', () => {
  for (const side of [-1, 1]) {
    const r = new Round(4)
    play(r, 32.4 * side)
    play(r, 13.2 * side)
    assert.equal(r.x, side === 1 ? 620 : 100)
    r.undo()
    assert.equal(r.x, side === 1 ? 531 : 189)
  }
})
test('tangent, empty, obscured and tied rays', () => {
  const item = { x: 360, y: 300, id: 'A', kind: 'M' }
  assert.equal(trace(360, Math.asin((minerals.M.radius + 8) / 300) / rad, [item]).item, item)
  const rock = { ...item, kind: 'R', id: 'Z', y: 314 }
  for (const objects of [
    [rock, item],
    [item, rock],
  ])
    assert.equal(trace(360, 0, objects).item, rock)
  assert.equal(hasTarget(360, [item, { ...rock, y: 120 }]), false)
  assert.equal(trace(360, 0, []).length, 800)
})
test('slow mode and fast mode reach identical angle and ore', () => {
  const a = new Round(1),
    b = new Round(1)
  a.tick(1)
  b.tick(1.8, true)
  assert.deepEqual(a.ray, b.ray)
})
test('no rollback of star or best score, corrupt save is safe', () => {
  const r = new Round(0)
  play(r, 0)
  play(r, 1.8)
  complete(r)
  const again = new Round(0)
  play(again, -28)
  again.undo()
  play(again, 0)
  play(again, 1.8)
  complete(again)
  assert.equal(progress.best[0], 2)
  assert.equal(progress.stars, 1)
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => '{bad' }, configurable: true })
  assert.equal(load().completed, 0)
})

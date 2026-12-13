import test from 'node:test'
import assert from 'node:assert/strict'
import { Round, trace, hasTarget, minerals, levels, rad } from '../src/game.ts'
import { complete, progress, load } from '../src/save.ts'

function play(r, angle, hz = 60) {
  r.angle = angle
  const item = r.ray.item
  assert.equal(r.fire(), true)
  assert.equal(r.fire(), false)
  for (let i = 0; i < hz * 4 && ['out', 'back', 'slide'].includes(r.phase); i++) r.tick(1 / hz)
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
  assert.equal(r.phase, 'fail')
  r.undo()
  assert.equal(r.x, 168)
  assert.equal(r.phase, 'aim')
  r.undo()
  r.undo()
  assert.deepEqual([r.score, r.x, r.remaining, r.items], [0, 360, 4, levels[1].items])
  for (const a of routes[1][1]) play(r, a)
  assert.equal(r.goldStar, false)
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

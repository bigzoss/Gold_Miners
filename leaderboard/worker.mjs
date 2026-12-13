import { Round } from '../src/game.ts'

const game = 'https://bigzoss.github.io/Gold_Miners/'
const origin = new URL(game).origin
const order = 'score DESC, wave DESC, achieved, player'
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
}
function json(body, status = 200) {
  return Response.json(body, { status, headers })
}
function bad() {
  return json({ error: 'invalid' }, 400)
}
async function hash(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, '0')).join('')
}
export function replay(seed, shots) {
  if (
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff ||
    !Array.isArray(shots) ||
    shots.length < 5 ||
    shots.length > 4096
  )
    return null
  const r = Round.endless(seed)
  for (const shot of shots) {
    if (!Array.isArray(shot) || shot.length !== 2 || r.phase !== 'aim') return null
    const [angle, mask] = shot
    if (!Number.isFinite(angle) || Math.abs(angle) > 55 || !Number.isInteger(mask) || mask < 0 || mask > 3)
      return null
    r.angle = angle
    if (mask & 1) r.toggle('pierce')
    if (mask & 2) r.toggle('double')
    r.fire()
    if (r.shots.at(-1)[1] !== mask) return null
    // Each tick advances at most one state. No real-time animation on the server.
    for (let i = 0; i < 6 && r.phase !== 'aim' && r.phase !== 'fail'; i++) r.tick(2, false, true)
  }
  return r.phase === 'fail' && r.score > 0 ? { score: r.score, wave: r.wave } : null
}
async function top(db) {
  const { results } = await db
    .prepare('SELECT name,score,wave FROM scores ORDER BY ' + order + ' LIMIT 10')
    .all()
  return results
}
async function handle(req, db) {
  const url = new URL(req.url)
  if (url.pathname === '/') return Response.redirect(game + '#ranking', 302)
  if (url.pathname !== '/scores') return json({}, 404)
  if (req.method === 'GET') return json({ rows: await top(db) })
  if (req.method !== 'POST' || req.headers.get('Origin') !== origin) return json({}, 403)
  if (Number(req.headers.get('Content-Length')) > 150000) return bad()
  const text = await req.text()
  if (text.length > 150000) return bad()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    return bad()
  }
  if (typeof data?.token !== 'string' || !/^[a-f0-9]{64}$/.test(data.token)) return bad()
  const player = await hash(data.token)
  if (data.action === 'remove') {
    await db.prepare('DELETE FROM scores WHERE player=?').bind(player).run()
    return json({ rows: await top(db) })
  }
  if (data.action === 'submit') {
    const { name, seed, shots } = data
    if (typeof name !== 'string' || !/^([\u3400-\u9fffA-Za-z0-9_-]){1,12}$/.test(name)) return bad()
    const result = replay(seed, shots)
    if (!result || result.score !== data.score || result.wave !== data.wave) return bad()
    const proof = await hash(JSON.stringify([seed, shots]))
    await db
      .prepare(
        `INSERT INTO scores(player,name,score,wave,achieved,proof) VALUES(?,?,?,?,?,?)
      ON CONFLICT(player) DO UPDATE SET name=excluded.name,score=excluded.score,wave=excluded.wave,
        achieved=excluded.achieved,proof=excluded.proof
      WHERE excluded.score>scores.score OR (excluded.score=scores.score AND excluded.wave>scores.wave)
      ON CONFLICT(proof) DO NOTHING`,
      )
      .bind(player, name, result.score, result.wave, Date.now(), proof)
      .run()
  } else if (data.action !== 'read') return bad()
  const mine = await db
    .prepare(
      'SELECT name,score,wave,rank FROM (SELECT player,name,score,wave,ROW_NUMBER() OVER (ORDER BY ' +
        order +
        ') AS rank FROM scores) WHERE player=?',
    )
    .bind(player)
    .first()
  if (!mine && data.action === 'submit') return json({ error: 'duplicate' }, 409)
  return json({ rows: await top(db), mine })
}
export default {
  async fetch(req, env) {
    try {
      return await handle(req, env.DB)
    } catch {
      return json({ error: 'unavailable' }, 503)
    }
  },
}

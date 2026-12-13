export const minerals = {
  S: { radius: 32, value: 60, speed: 1200 },
  M: { radius: 42, value: 120, speed: 1000 },
  L: { radius: 54, value: 200, speed: 820 },
  R: { radius: 56, value: 0, speed: 1800 },
}
export type Kind = keyof typeof minerals
export type Ore = { id: string; kind: Kind; x: number; y: number }
export const stopAt = (x: number) => Math.max(100, Math.min(620, x))
export const rad = Math.PI / 180
function island(name: string, goal: number, limit: number, star: number, hint: string, data: string) {
  const items: Ore[] = data.split(' ').map((s, i) => {
    const [x, y] = s.slice(1).split(',').map(Number)
    return { id: String.fromCharCode(65 + i), kind: s[0] as Kind, x, y }
  })
  return { name, goal, limit, star, hint, items }
}
export const levels = [
  island('初灯湾', 240, 4, 2, '金子亮起时，点一下出钩', 'M360,245 S154,384 S570,410 M380,625'),
  island('回声拱门', 320, 4, 3, '先拿侧边碎金，让矿车绕过灰岩', 'S168,240 S552,240 L360,600 R360,270'),
  island(
    '风铃谷',
    380,
    5,
    3,
    '从两侧出发，都能找到日轮金',
    'S210,170 M106,418 L246,655 M570,350 S604,575 R320,263 R447,510',
  ),
  island(
    '双月崖',
    440,
    5,
    3,
    '试试先从右侧出发，再去深处',
    'M520,236 S150,350 L101,610 L618,620 M350,700 R247,256 R463,350',
  ),
  island(
    '折返港',
    560,
    6,
    5,
    '借深处的日轮金折返回另一侧',
    'S189,269 S531,269 M76,480 M644,480 L235,688 L485,688 R360,254 R274,420 R446,420',
  ),
  island(
    '归航岛',
    760,
    7,
    6,
    '留住中间的金簇，它能带你回程',
    'M360,168 S160,270 S560,270 L62,560 L658,560 L360,720 M166,712 M554,712 R297,335 R423,335 R360,460',
  ),
]

// Down is zero. Angles to the right are positive.
export function trace(cart: number, angle: number, items: Ore[], pierce = false) {
  const dx = Math.sin(angle * rad),
    dy = Math.cos(angle * rad)
  let length = Math.min(800 / dy, dx < 0 ? -cart / dx : dx > 0 ? (720 - cart) / dx : Infinity)
  let item: Ore | undefined
  for (const o of items) {
    if (pierce && o.kind === 'R') continue
    const x = o.x - cart,
      y = o.y
    const p = x * dx + y * dy
    const delta = (minerals[o.kind].radius + 8) ** 2 - (x * dy - y * dx) ** 2
    if (p <= 0 || delta < -1e-7) continue
    const d = p - Math.sqrt(Math.max(0, delta))
    if (d < 0 || d > length + 1e-7) continue
    if (item && Math.abs(d - length) < 1e-7) {
      const samePriority = (o.kind === 'R') === (item.kind === 'R')
      if (samePriority ? item.id < o.id : item.kind === 'R') continue
    }
    item = o
    length = d
  }
  return { dx, dy, length, item }
}

// Gold and blockers have disjoint inflated circles in these layouts. Their depth
// order cannot change between tangent rays. Include endpoints for grazing hits.
export function hasTarget(x: number, items: Ore[]) {
  const edges = [-55, 55]
  for (const o of items) {
    const a = Math.atan2(o.x - x, o.y) / rad
    const half = Math.asin((minerals[o.kind].radius + 8) / Math.hypot(o.x - x, o.y)) / rad
    for (const edge of [a - half, a + half]) if (Math.abs(edge) < 55) edges.push(edge)
  }
  edges.sort((a, b) => a - b)
  const reachable = (a: number) => !!minerals[trace(x, a, items).item?.kind ?? 'R'].value
  return edges.some((a, i) => reachable(a) || (i > 0 && reachable((a + edges[i - 1]) / 2)))
}

// One object per cell. Even with maximum jitter, expanded hit circles stay apart.
export function waveItems(wave: number, random = Math.random): Ore[] {
  const rocks = Math.min(3, 1 + Math.floor((wave - 1) / 3))
  const bag: (Kind | null)[] = [
    'L',
    'L',
    'S',
    'S',
    'M',
    ...Array<Kind>(rocks).fill('R'),
    ...Array(3 - rocks).fill(null),
  ]
  const items: Ore[] = []
  for (let n = 0; n < 9; n++) {
    const center = n === 1
    const kind = center ? 'M' : bag.splice(Math.floor(random() * bag.length), 1)[0]
    if (!kind) continue
    const jitter = () => Math.round(60 * random() - 30)
    items.push({
      id: String.fromCharCode(65 + n),
      kind,
      x: 120 + 240 * (n % 3) + (center ? 0 : jitter()),
      y: 215 + 230 * Math.floor(n / 3) + jitter(),
    })
  }
  return items
}

export type Skill = 'pierce' | 'double'
type Skills = Record<Skill, 'ready' | 'armed' | 'spent'>
const freshSkills = (): Skills => ({ pierce: 'ready', double: 'ready' })
type Phase = 'aim' | 'out' | 'back' | 'slide' | 'tide' | 'win' | 'fail'
type Snapshot = { x: number; score: number; remaining: number; items: Ore[]; misses: number; skills: Skills }
export type Cue =
  | Kind
  | Skill
  | 'empty'
  | 'cast'
  | 'slide'
  | 'win'
  | 'fail'
  | 'undo'
  | 'free'
  | 'shift'
  | 'tide'

export class Round {
  index: number
  level: (typeof levels)[number]
  items: Ore[]
  remaining: number
  x = 360
  phase: Phase = 'aim'
  angle = 0
  direction = -1
  length = 0
  score = 0
  elapsed = 0
  misses = 0
  slipped = false
  usedUndo = false
  teaching: boolean
  history: Snapshot[] = []
  slideFrom = 0
  slideTo = 0
  duration = 0
  skills = freshSkills()
  wave = 0
  caught = 0
  lastGain = 0
  bonus = 0
  get endless() {
    return this.wave > 0
  }
  get multiplier() {
    return this.skills.double === 'armed' ? 2 : 1
  }
  seed = 0
  shots: [number, number][] = []
  private random = Math.random
  static endless(seed = Math.floor(Math.random() * 0x100000000)) {
    const r = new Round(0, false)
    r.seed = seed
    let state = seed
    // Reproduce the exact same mine maps during score verification.
    r.random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 0x100000000
    }
    r.wave = 1
    r.remaining = 5
    r.items = waveItems(1, r.random)
    return r
  }
  toggle(skill: Skill) {
    if (this.phase !== 'aim' || this.skills[skill] === 'spent') return
    this.skills[skill] = this.skills[skill] === 'armed' ? 'ready' : 'armed'
    if (this.skills[skill] === 'armed') this.cue(skill)
  }
  cue: (type: Cue) => void = () => {}
  constructor(index: number, teaching = index === 0) {
    this.index = index
    this.level = levels[index]
    this.items = this.level.items
    this.remaining = this.level.limit
    this.teaching = teaching
  }
  get ray() {
    return trace(this.x, this.angle, this.items, this.skills.pierce === 'armed')
  }
  get used() {
    return this.level.limit - this.remaining
  }
  get goldStar() {
    return this.phase === 'win' && !this.usedUndo && !this.slipped && this.used <= this.level.star
  }
  fire() {
    if (this.phase !== 'aim' || this.remaining <= 0) return false
    const { x, score, remaining, items, misses } = this
    if (!this.endless) this.history.push({ x, score, remaining, items, misses, skills: { ...this.skills } })
    else if (this.shots.length <= 4096)
      this.shots.push([
        this.angle,
        (this.skills.pierce === 'armed' ? 1 : 0) | (this.skills.double === 'armed' ? 2 : 0),
      ])
    this.remaining--
    this.phase = 'out'
    this.length = 0
    this.cue('cast')
    return true
  }
  undo() {
    if (this.phase !== 'aim' && this.phase !== 'fail') return
    const prev = this.history.pop()
    if (!prev) return
    Object.assign(this, prev)
    this.usedUndo = true
    this.ready()
    this.cue('undo')
  }
  private ready() {
    this.angle = 0
    this.direction = -1
    this.elapsed = 0
    this.length = 0
    if (this.remaining === 0) {
      this.phase = 'fail'
      this.cue('fail')
      return
    }
    this.phase = 'aim'
    if (!hasTarget(this.x, this.items)) {
      // If a rock blocks the last gold, try a nearby stop without charging a hook.
      for (let delta = 20; delta <= 540; delta += 20) {
        for (const x of [stopAt(this.x - delta), stopAt(this.x + delta)]) {
          if (hasTarget(x, this.items)) {
            this.slide(x)
            this.cue('shift')
            return
          }
        }
      }
    }
  }
  private collect(item?: Ore) {
    this.length = 0
    const multiplier = this.multiplier
    const refund = this.teaching && !item
    for (const skill of ['pierce', 'double'] as const) {
      if (this.skills[skill] === 'armed') this.skills[skill] = refund ? 'ready' : 'spent'
    }
    if (!item || item.kind === 'R') {
      this.slipped = true
      this.misses++
      if (this.teaching) {
        this.remaining++
        this.history.pop()
        this.cue('free')
      }
      this.ready()
      return
    }
    this.teaching = false
    this.misses = 0
    this.items = this.items.filter((o) => o.id !== item.id)
    this.lastGain = minerals[item.kind].value * multiplier
    this.score += this.lastGain
    this.cue(item.kind)
    if (this.endless && ++this.caught === 3) {
      // Replenish before checking for failure, including a catch with the last hook.
      this.bonus = Math.min(6 - this.remaining, this.wave % 3 === 0 ? 4 : 3)
      this.remaining += this.bonus
      this.wave++
      this.caught = 0
      this.elapsed = 0
      this.skills = freshSkills()
      this.items = waveItems(this.wave, this.random)
      this.x = 360
      this.angle = 0
      this.phase = 'tide'
      this.cue('tide')
      return
    }
    if (!this.endless && this.score >= this.level.goal) {
      this.phase = 'win'
      this.cue('win')
      return
    }
    this.slide(stopAt(item.x))
  }
  private slide(x: number) {
    this.slideFrom = this.x
    this.slideTo = x
    this.duration = Math.min(0.48, 0.16 + Math.abs(this.slideTo - this.x) / 1200)
    if (this.slideTo === this.x) return this.ready()
    this.elapsed = 0
    this.phase = 'slide'
    this.cue('slide')
  }
  tick(dt: number, slow = false, reduce = false) {
    if (this.phase === 'aim') {
      this.angle += dt * this.direction * (slow ? 20 : 36 + Math.min(16, Math.max(0, this.wave - 1) * 2))
      while (Math.abs(this.angle) > 55) {
        this.angle = Math.sign(this.angle) * 110 - this.angle
        this.direction *= -1
      }
    } else if (this.phase === 'out') {
      const ray = this.ray
      this.length = Math.min(ray.length, this.length + 1600 * dt)
      if (this.length >= ray.length) {
        this.phase = 'back'
        if (!ray.item || ray.item.kind === 'R') this.cue(ray.item ? 'R' : 'empty')
      }
    } else if (this.phase === 'back') {
      const { item } = this.ray
      this.length -= dt * minerals[item?.kind ?? 'R'].speed
      if (this.length <= 0) this.collect(item)
    } else if (this.phase === 'tide') {
      this.elapsed += dt
      if (this.elapsed >= 0.8) this.ready()
    } else if (this.phase === 'slide') {
      this.elapsed += dt
      const f = reduce ? 1 : Math.min(1, this.elapsed / this.duration)
      this.x = this.slideFrom + (this.slideTo - this.slideFrom) * f * f * (3 - 2 * f)
      if (f === 1) this.ready()
    }
  }
}

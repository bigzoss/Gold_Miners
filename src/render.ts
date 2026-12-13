import { minerals, type Ore, type Round, stopAt, rad } from './game.ts'
import cartUrl from './cart.webp'

const canvas = document.querySelector('canvas')!
const c = canvas.getContext('2d')!
const cart = new Image()
cart.src = cartUrl
let w = 0,
  h = 0,
  s = 1,
  top = 0,
  dpr = 1
export function resize() {
  w = canvas.clientWidth
  h = canvas.clientHeight
  dpr = Math.min(2, devicePixelRatio)
  canvas.width = w * dpr
  canvas.height = h * dpr
  const short = h <= 540 && w > h
  const bottom = short ? h - 10 : document.querySelector('.deck')!.getBoundingClientRect().top - 8
  top = h * 0.205
  s = Math.min((bottom - top) / 800, (short ? w * 0.51 : w * 0.97) / 720)
  if (!short) top += Math.max(0, bottom - top - 800 * s) * 0.2
}
const tau = Math.PI * 2
function circle(x: number, y: number, r: number, fill: string | CanvasGradient, edge = '', width = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = width
    c.stroke()
  }
}
function path(d: string, fill: string, edge = '', width = 1) {
  const p = new Path2D(d)
  if (fill) {
    c.fillStyle = fill
    c.fill(p)
  }
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = width
    c.stroke(p)
  }
}
function line(x: number, y: number, u: number, v: number, color: string, size: number) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.strokeStyle = color
  c.lineWidth = size
  c.stroke()
}
function halo(x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 1, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  circle(x, y, r, g)
}
function glint(x: number, y: number, r: number, color = '#fffadb') {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  path('M0 -1 Q.08 -.1 .79 0 Q.08 .1 0 1 Q-.08 .1 -.79 0 Q-.08 -.1 0 -1', color)
  c.restore()
}
const motes = Array.from({ length: 65 }, () => [
  Math.random(),
  Math.random(),
  Math.random() * 6,
  Math.random() * 2 + 0.6,
])
function particles(t: number, night: boolean) {
  c.save()
  for (const [u, v, p, r] of motes) {
    const x = u * w + Math.sin(p + t * 0.5) * 7,
      y = (v * h - ((t * 3 * r) % h) + h) % h
    c.globalAlpha = (0.54 + 0.45 * Math.sin(p + t * 1.6)) * (night ? 1 : 0.62)
    if (r > 2.2) glint(x, y, r * 2)
    else circle(x, y, r * 0.8, night ? '#fff8ab' : '#71e9ff')
  }
  c.restore()
}
function gem(x: number, y: number, scale: number, a: number) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.scale(scale, scale)
  const shape = 'M-29 -15L-6 -38 16 -29 30 -9 24 22 3 37 -22 27 -33 8Z'
  path(shape, '#f59e0b', '#753317', 6)
  path('M-29 -15L-6 -38 16 -29 -8 -14 -33 8Z', '#fff699')
  path('M-8 -14L16 -29 30 -9 13 -5Z', '#ffcb35')
  path('M-8 -14L13 -5 9 17 -12 19 -24 4Z', '#ffe051')
  path('M-33 8L-24 4 -12 19 -22 27Z', '#ffbe1a')
  path('M24 22L3 37 9 17 30 -9Z', '#c75b08')
  path('M3 37L-12 19 9 17Z', '#ffbd20')
  path('M-8 -14L-6 -38 16 -29Z', '#fffcc3')
  path(shape, '', '#ffe383', 2.2)
  line(-28, -15, -6, -37, '#ffffe6', 3)
  c.restore()
}
function labelPosition(o: Ore, items: Ore[]) {
  const r = minerals[o.kind].radius
  const dx = o.x > 360 ? -1 : 1
  const positions = [
    [dx * (r + 70), 0],
    [-dx * (r + 70), 0],
    [0, -r - 49],
    [0, r + 49],
  ]
  return (
    positions.find(([vx, vy]) => {
      const x = o.x + vx,
        y = o.y + vy
      if (x < 47 || x > 673 || y < 25 || y > 775) return false
      return items.every(
        (other) =>
          other === o ||
          Math.hypot(Math.max(0, Math.abs(other.x - x) - 49), Math.max(0, Math.abs(other.y - y) - 22)) >
            minerals[other.kind].radius,
      )
    }) ?? positions[0]
  )
}
function mineral(o: Ore, t: number, lit: boolean, items: Ore[] = [], multiplier = 1) {
  c.save()
  c.translate(o.x, o.y)
  const r = minerals[o.kind].radius
  if (o.kind === 'R') {
    path('M-54 5L-40 -34 -7 -54 31 -46 55 -8 43 31 7 55 -32 42Z', '#455476', '#121a34', 6)
    path('M-54 5L-40 -34 -7 -54 31 -46 3 -29 -24 -20Z', '#a3bed6')
    path('M-54 5L-24 -20 -18 11 -32 42Z', '#7188a7')
    path('M-32 42L-18 11 11 23 22 -6 55 -8 43 31 7 55Z', '#273a5e')
    path('M3 -29L31 -46 55 -8 22 -6Z', '#6b85a3')
    path('M-19 -42L-6 -19 -15 -6 7 9 -1 31 15 8 -6 -9 3 -22Z', '#182742')
    if (lit) {
      circle(0, 0, 35, '#371523cf', '#ff9984', 3)
      line(-12, -12, 12, 12, '#ffad97', 8)
      line(-12, 12, 12, -12, '#ffad97', 8)
    }
  } else {
    halo(0, 0, r * 2.05, '#ffa91762')
    if (lit) {
      circle(0, 0, r + 13, '#55ffda22', '#7dfade', 4)
      circle(0, 0, r + 21, '', '#8bfdeb85', 2)
      if (multiplier === 2) {
        halo(0, 0, r * 2.4, '#ffd558af')
        for (let j = 0; j < 6; j++) {
          const a = t * 1.7 + (j * tau) / 6
          glint(Math.cos(a) * (r + 16), Math.sin(a) * (r + 16), 12, '#fff099')
        }
      }
    }
    if (o.kind === 'M') {
      gem(2, -10, 0.92, 0.05)
      gem(24, 10, 0.6, 0.66)
      gem(-22, 10, 0.65, -0.62)
      gem(0, 18, 0.65, 0.2)
    } else if (o.kind === 'S') gem(0, 0, 0.86, 0.43)
    else {
      const g = c.createLinearGradient(0, -54, 0, 54)
      for (const [p, color] of [
        [0, '#fffbb0'],
        [0.45, '#ffc728'],
        [1, '#cc540b'],
      ] as const)
        g.addColorStop(p, color)
      circle(0, 0, 54, g, '#ffec87', 3)
      circle(0, 0, 41, '#c6690b', '#fffda1', 3)
      circle(0, 0, 35, '#ff9518', '#fece28', 3)
      for (let j = 0; j < 12; j++) {
        c.rotate(tau / 12)
        circle(0, -47, 2.8, '#fff6b0')
      }
      glint(0, 0, 36)
      glint(0, 0, 21, '#ffda47')
    }
    glint(-0.55 * r, -0.63 * r, 12 + 7 * Math.sin(t * 3 + o.x))
    glint(0.55 * r, 0.43 * r, 6 + 4 * Math.cos(t * 3 + o.x))
    if (lit) {
      const [xx, yy] = labelPosition(o, items)
      c.font = '900 32px system-ui'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.strokeStyle = '#061731'
      c.lineWidth = 8
      const str = '+' + minerals[o.kind].value * multiplier
      c.strokeText(str, xx, yy)
      c.fillStyle = '#fff4a4'
      c.fillText(str, xx, yy)
    }
  }
  c.restore()
}
function claw(x: number, y: number, angle: number, closed: boolean) {
  c.save()
  c.translate(x, y)
  c.rotate(-angle * rad)
  for (const k of [1, -1]) {
    c.save()
    c.scale(k, 1)
    c.rotate(closed ? 0.32 : 0)
    path('M3 -18Q40 -6 24 30L20 15Q22 0 0 -5Z', '#ffba3d', '#47210b', 4)
    path('M3 -16Q35 -6 24 25Q28 -4 2 -10Z', '#fff0a0')
    c.restore()
  }
  circle(0, -14, 12, '#e69729', '#4b2714', 4)
  circle(0, -14, 5, '#fff8ce')
  c.restore()
}
function rail(x: number, mark: number | undefined, t: number) {
  const half = w / s / 2
  line(360 - half, -3, 360 + half, -3, '#261428', 13)
  line(360 - half, -5, 360 + half, -5, '#aa642b', 8)
  line(360 - half, -8, 360 + half, -8, '#ffe2a0', 2)
  c.setLineDash([5, 10])
  line(360 - half, -3, 360 + half, -3, '#f2b95f', 5)
  c.setLineDash([])
  for (const k of [100, 620]) {
    circle(k, -4, 10, '#a45721', '#ffe3a2', 3)
    circle(k, -4, 4, '#ffebbc')
  }
  if (mark !== undefined && Math.abs(x - mark) > 30) {
    halo(mark, -6, 55, '#2fffeecc')
    circle(mark, -6, 18, '#13415c', '#83ffe2', 4)
    circle(mark, -6, 7, '#a0ffe9')
    path('M' + (mark - 10) + ' -42l10 11 10 -11Z', '#94ffe9')
  }
  const size = Math.min(244, (top / s) * 1.48)
  const bob = Math.sin(t * 3) * 1.35
  if (cart.naturalWidth) c.drawImage(cart, x - size * 0.51, -size * 0.61 - 8 + bob, size, size * 0.64)
  halo(x, -size * 0.55 + 2, 44, '#fff2a16e')
}
export function draw(r: Round | null, t: number, celebrate: number) {
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.clearRect(0, 0, w, h)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  particles(t, !r)
  if (!r) return
  c.save()
  c.translate(w / 2 - 360 * s, top)
  c.scale(s, s)
  const { dx, dy, length, item } = r.ray
  const aim = r.phase === 'aim',
    grab = r.phase === 'back' && item && item.kind !== 'R'
  const mark = aim && item && item.kind !== 'R' ? stopAt(item.x) : r.phase === 'slide' ? r.slideTo : undefined
  const len = aim ? Math.min(87, length) : r.phase === 'slide' ? 58 : r.length
  const x = r.x + len * dx,
    y = len * dy
  if (aim) {
    c.setLineDash([4, 14])
    line(
      x,
      y,
      r.x + dx * length,
      dy * length,
      item ? (item.kind === 'R' ? '#ffab8f' : '#83ffe0') : '#aceaff8c',
      4,
    )
    c.setLineDash([])
  }
  const piercing = r.skills.pierce === 'armed',
    doubled = r.multiplier === 2
  for (const o of r.items)
    if (!(grab && item === o) && !(aim && item === o)) {
      if (piercing && o.kind === 'R') c.globalAlpha = 0.34
      mineral(o, t, false)
      c.globalAlpha = 1
    }
  if (piercing) {
    c.save()
    c.setLineDash([22, 12])
    c.lineDashOffset = -t * 115
    line(r.x, 0, r.x + dx * length, dy * length, '#70edff', 5)
    c.restore()
  }
  if (aim && item) mineral(item, t, true, r.items, r.multiplier)
  if (grab) {
    const f = Math.max(0, r.length / length)
    mineral({ ...item, x: r.x + (item.x - r.x) * f, y: item.y * f }, t, false)
  }
  if (r.phase !== 'win') {
    if (piercing || doubled) {
      const color = piercing ? '#65eeff' : '#ffdb55'
      halo(x, y, 74, color + 'aa')
      circle(x, y, 40 + Math.sin(t * 6) * 4, '', color, 3)
      if (doubled)
        for (let i = 0; i < 3; i++) {
          const a = t * 3 + (i * tau) / 3
          glint(x + Math.cos(a) * 45, y + Math.sin(a) * 45, 13, '#ffed89')
        }
    }
    line(r.x, 0, x, y, '#42251b', 8)
    line(r.x, 0, x, y, '#ffe098', 4)
    claw(x, y, r.angle, !!grab)
  }
  rail(r.x, mark, t)
  if (r.phase === 'tide') {
    c.fillStyle = '#061c3ad9'
    c.beginPath()
    c.roundRect(153, 330, 414, 134, 36)
    c.fill()
    c.fillStyle = '#ffe3a3'
    c.textAlign = 'center'
    c.font = 'bold 39px system-ui'
    c.fillText('第 ' + r.wave + ' 波  ·  +' + r.bonus + ' 钩', 360, 410)
    glint(190, 395, 16)
    glint(530, 395, 16)
  }
  c.restore()
  if (r.phase === 'win' && celebrate > 0) {
    const f = 1 - celebrate
    const bx = w <= h ? w * 0.77 : w / 2 + 0.26 * Math.max(w, 1.25 * h),
      by = h * (w <= h ? 0.072 : 0.04)
    const sx = w / 2 + (r.x - 360) * s
    const a = Math.min(1, f * 2)
    line(sx, top, sx + (bx - sx) * a, top + (by - top) * a, '#ffe490', 3)
    halo(bx, by, Math.max(1, 300 * a), '#fff49edb')
    if (f > 0.42) {
      c.save()
      c.translate(bx, by)
      c.rotate((f - 0.42) * 0.5 - 0.22)
      const beam = c.createLinearGradient(0, 0, -w * 0.64, 0)
      beam.addColorStop(0, '#ffea9cc9')
      beam.addColorStop(1, '#fff8b000')
      c.fillStyle = beam
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(-w * 0.64, -h * 0.12)
      c.lineTo(-w * 0.64, h * 0.12)
      c.fill()
      c.restore()
    }
    if (f > 0.42)
      for (let i = 0; i < 32; i++) {
        const radius = (f - 0.42) * (220 + ((i * 57) % 160))
        glint(bx + Math.cos(i * 2.4) * radius, by + Math.sin(i * 2.4) * radius, 10 * (1 - f) + 3)
      }
  }
}

// The last lighthouse sends the boat home through six pools of reflected light.
export function voyage(f: number) {
  const start = w * 0.17,
    end = w * 0.81,
    baseline = h * (w <= h ? 0.82 : 0.85)
  const y = (x: number) => baseline + Math.sin(x * Math.PI * 2) * h * 0.022
  const segment = (end - start) / 5
  c.save()
  c.fillStyle = '#03173940'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 6; i++) {
    const x = start + segment * i,
      height = y(i / 5)
    if (i < 5) {
      c.setLineDash([2, 7])
      line(x, height, x + segment, y((i + 1) / 5), '#ffde8f', 2)
      c.setLineDash([])
    }
    if (i <= 5 * f + 0.15) {
      halo(x, height, 55, '#ffb040ac')
      glint(x, height, 17)
      for (let j = 1; j <= 6; j++) {
        const d = 8 - j + 2 * Math.cos(j + f * 20)
        line(x - d, height + 5 * j, x + d, height + 5 * j, '#ffe080a1', 1.5)
      }
    } else circle(x, height, 5, '#102d51', '#fff1b8', 2)
  }
  c.translate(start + (end - start) * f, y(f) - 9)
  c.rotate(0.06 * Math.cos(33 * f))
  const scale = Math.min(w / 620, h / 410, 1.5)
  c.scale(scale, scale)
  path('M-30 -12L32 -14 23 0H-19Z', '#301e23', '#f8bc63', 2)
  path('M-16 -13L-16 -29H8L14 -14Z', '#193250', '#ffe1a2', 2)
  line(-2, -29, -2, -57, '#f6bf6b', 3)
  path('M-1 -57L-22 -51 -1 -47Z', '#ee5f37')
  path('M2 -49Q22 -38 23 -21L5 -25Z', '#fff1be')
  for (const i of [-11, -3, 5]) circle(i, -21, 2.7, '#ffc45a')
  halo(-4, -23, 23, '#ffb95173')
  c.restore()
}

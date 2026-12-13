import './style.css'
import { levels, Round, minerals, type Cue } from './game.ts'
import { complete, progress, save } from './save.ts'
import { draw, resize, voyage } from './render.ts'
import { enable, quiet, sound } from './audio.ts'
import { icon } from './icons.ts'

const el = (q: string) => document.querySelector<HTMLElement>(q)!
const dlg = document.querySelector('dialog')!
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const root = el('#game')
let round: Round | null = null
let menu = '',
  previous = '',
  tip = '',
  tipTime = 0,
  clock = 0,
  celebration = 0,
  sailing = 0
const number = (i: number) => String(i + 1).padStart(2, '0')
const button = (action: string, label: string, pic: string, cls = '') =>
  `<button data-act="${action}" class="${cls}">${icon(pic)}${label}</button>`

document.querySelectorAll<HTMLElement>('[data-icon]').forEach((b) => (b.innerHTML = icon(b.dataset.icon!)))
function setSoundButtons() {
  document.querySelectorAll<HTMLElement>('[data-act="sound"]').forEach((b) => {
    b.title = progress.sound ? '关闭声音' : '开启声音'
    b.ariaLabel = b.title
    b.innerHTML =
      icon(progress.sound ? 'sound' : 'mute') +
      (b.classList.contains('round') ? '' : progress.sound ? '声音开' : '声音关')
  })
}
function home() {
  round = null
  celebration = sailing = 0
  root.classList.remove('playing')
  el('#home').hidden = false
  el('#play').hidden = true
  el('#begin span').textContent = !progress.completed
    ? '去点灯'
    : progress.completed === 6
      ? '再启航'
      : '继续航行'
  setSoundButtons()
  closeMenu()
}
function start(i: number) {
  if (i < 0 || i >= levels.length || i > progress.completed) return
  closeMenu()
  tipTime = 0
  celebration = sailing = 0
  round = new Round(i, i === 0 && !progress.taught)
  round.cue = onCue
  el('#home').hidden = true
  el('#play').hidden = false
  root.classList.add('playing')
  root.style.setProperty('--hue', [0, 12, -14, 23, -24, 5][i] + 'deg')
  el('.island').textContent = number(i) + ' · ' + levels[i].name
  el('#goal').textContent = '/ ' + levels[i].goal
  resize()
  refresh()
  draw(round, clock, 0)
  sound('start')
}
function showTip(text: string, duration = 1.7) {
  tip = text
  tipTime = duration
}
function onCue(type: Cue) {
  if (!round) return
  sound(type, round.index)
  switch (type) {
    case 'cast':
      tipTime = 0
      break
    case 'undo':
      showTip('已撤回，换个角度试试')
      break
    case 'S':
    case 'M':
    case 'L':
      if (!progress.taught) {
        progress.taught = true
        save()
      }
      showTip('灯火 +' + minerals[type].value, 0.85)
      break
    case 'slide':
      if (round.index < 2 && Math.abs(round.slideFrom - round.slideTo) > 60)
        showTip('抓到哪儿，车就滑到哪儿', 2)
      break
    case 'empty':
      showTip('抓空了，再瞄准一点')
      break
    case 'free':
      showTip('等金边亮起来，已返还 1 钩')
      break
    case 'R':
      showTip('撞到灰岩了，试试从侧面绕开')
      break
    case 'win':
      complete(round)
      celebration = reduced.matches ? 0.01 : 1.25
      break
    case 'fail':
      openMenu('fail')
      break
  }
}
function put(q: string, t: string) {
  const e = el(q)
  if (e.textContent !== t) e.textContent = t
}
function refresh() {
  if (!round) return
  const r = round
  put('#score', String(r.score))
  put('#left', String(r.remaining))
  if (el('#fill').dataset.score !== r.index + '-' + r.score) {
    el('#fill').dataset.score = r.index + '-' + r.score
    el('#fill').style.width = Math.min(100, (100 * r.score) / r.level.goal) + '%'
  }
  el('.count').style.color = r.remaining <= 1 ? '#ffac91' : ''
  const labels = {
    aim: '出钩',
    out: '出钩中',
    back: '收钩中',
    slide: '滑行中',
    win: '已点亮',
    fail: '再试试',
  }
  put('#cast span', labels[r.phase])
  const castButton = el('#cast'),
    undo = el('#undo') as HTMLButtonElement
  if (castButton.ariaDisabled !== String(r.phase !== 'aim'))
    castButton.ariaDisabled = String(r.phase !== 'aim')
  const disabled = r.phase !== 'aim' || !r.history.length
  if (undo.disabled !== disabled) undo.disabled = disabled
  let hint = r.score ? '看准亮起的金子，再出钩' : r.level.hint
  if (r.misses >= 2 && !progress.slow) hint = '可在暂停菜单开启慢速摆钩'
  if (r.remaining === 1 && r.phase === 'aim') hint = '最后一钩，还差 ' + (r.level.goal - r.score) + ' 点灯火'
  if (progress.slow) hint = '慢速 · ' + hint
  put('#hint', tipTime > 0 ? tip : hint)
}
function closeMenu() {
  menu = ''
  if (dlg.open) dlg.close()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}
function openMenu(which: string) {
  const r = round
  let title = '',
    body = '',
    canClose = true
  if (which === 'map') {
    previous = menu
    title = '航线图'
    const list = levels
      .map((l, i) => {
        const lit = i < progress.completed,
          locked = i > progress.completed
        const badge = locked ? 'lock' : progress.stars & (1 << i) ? 'star' : lit ? 'check' : 'lamp'
        const stats = locked
          ? '未解锁'
          : progress.best[i]
            ? '最佳 ' + progress.best[i] + ' 钩'
            : lit
              ? '已点亮'
              : '去点灯'
        return `<button class="${lit ? 'lit' : locked ? '' : 'next'}" data-act="level-${i}" ${locked ? 'disabled' : ''}>${number(i)} ${l.name}<small>${icon(badge)}${stats}</small></button>`
      })
      .join('')
    body = `<p>已点亮 ${progress.completed} / 6 座灯塔</p><div class="islands">${list}</div><p class="muted">选择岛屿开始新一局</p>`
    if (r) body += button('home', '返回首页', 'home')
  } else if (which === 'help') {
    title = '怎样点灯'
    body = [
      ['hook', '金子亮起时点一下矿区或出钩键。钩子会沿当前方向飞出。'],
      ['map', '抓到金子后，矿车会滑到它的上方。留意轨道上的绿色圆环，换个位置就能绕开灰岩。'],
      ['lamp', '在有限的钩数内集齐灯火。无需赶时间，失手可以撤回。'],
      ['star', '在挑战钩数内点亮灯塔，全程不失手、不撤回，就能获得金星。'],
    ]
      .map(([i, t]) => '<div class="instructions">' + icon(i) + t + '</div>')
      .join('')
    body +=
      '<p class="muted">空格 / ↓ 出钩　 Z 撤回　 Esc 暂停</p>' + button('start', '去点灯', 'play', 'gold')
  } else if (which === 'pause' && r) {
    title = '暂停航行'
    quiet()
    body =
      `<p>${r.level.name} · ${r.level.star} 钩内无失误可得金星</p><p class="muted">${r.level.hint}</p><div class="row">` +
      button('slow', progress.slow ? '慢速开' : '慢速关', 'speed') +
      button('sound', '', 'sound') +
      button('retry', '重新开始', 'retry') +
      button('map', '航线图', 'map') +
      '</div>' +
      button('close', '继续', 'play', 'gold')
  } else if (which === 'fail' && r) {
    title = '还差 ' + (r.level.goal - r.score) + ' 点灯火'
    canClose = false
    body =
      `<p>${r.level.hint}</p>` +
      button('undo', '撤回上一钩', 'undo', 'gold') +
      '<div class="row">' +
      button('retry', '重新开始', 'retry') +
      button('map', '航线图', 'map') +
      '</div>'
  } else if (which === 'win' && r) {
    canClose = false
    const final = r.index === 5
    title = final ? '六灯齐明，平安归航' : r.level.name + '已点亮'
    const best = progress.best[r.index]
    body =
      `<div class="medal">${icon(r.goldStar ? 'star' : 'lamp')}</div><p class="banner">灯火 ${r.score} · 用了 ${r.used} 钩</p>
      <p>${r.goldStar ? '获得金星' : r.level.star + ' 钩内无失误可得金星'}${best ? '　最佳 ' + best + ' 钩' : ''}</p>` +
      (final ? button('home', '返回港湾', 'home', 'gold') : button('next', '去下一岛', 'play', 'gold')) +
      '<div class="row">' +
      button('retry', '再玩一次', 'retry') +
      button('map', '航线图', 'map') +
      '</div>'
  } else return
  menu = which
  dlg.innerHTML =
    '<h2 id="heading">' +
    title +
    '</h2>' +
    body +
    (canClose
      ? '<button class="close" data-act="close" aria-label="关闭">' + icon('close') + '</button>'
      : '')
  setSoundButtons()
  if (!dlg.open) dlg.showModal()
  dlg.querySelector<HTMLElement>('.gold, .next, .close')?.focus({ preventScroll: true })
}
function back() {
  if (menu === 'map' && previous) {
    openMenu(previous)
    return
  }
  if (menu === 'pause' || menu === 'map' || menu === 'help') {
    closeMenu()
    enable()
  }
}
function pause() {
  if (round && !menu && round.phase !== 'win') openMenu('pause')
}
function cast() {
  if (menu || !round) return
  enable()
  if (round.phase === 'win') {
    if (celebration || sailing) {
      celebration = sailing = 0
      openMenu('win')
    }
  } else if (round.fire()) refresh()
}
function handle(action: string) {
  if (['start', 'next', 'retry', 'undo'].includes(action) || action.startsWith('level-')) enable()
  switch (action) {
    case 'start':
      start(Math.min(5, progress.completed))
      break
    case 'next':
      if (round) start(round.index + 1)
      break
    case 'retry':
      if (round) start(round.index)
      break
    case 'home':
      home()
      break
    case 'close':
      back()
      break
    case 'help':
    case 'map':
      openMenu(action)
      break
    case 'pause':
      pause()
      break
    case 'slow':
      progress.slow = !progress.slow
      save()
      el('[data-act="slow"]').innerHTML = icon('speed') + (progress.slow ? '慢速开' : '慢速关')
      break
    case 'sound':
      progress.sound = !progress.sound
      save()
      setSoundButtons()
      if (progress.sound) {
        enable()
        sound('start')
      } else quiet()
      break
    case 'undo':
      if (menu === 'fail') closeMenu()
      round?.undo()
      refresh()
      break
    case 'cast':
      cast()
      break
    default:
      if (action.startsWith('level-')) start(Number(action.slice(6)))
  }
}
document.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0 || menu) return
  if (e.target instanceof Element && (e.target.closest('#cast') || e.target.closest('canvas'))) {
    e.preventDefault()
    cast()
  }
})
document.addEventListener('click', (e) => {
  if (!(e.target instanceof Element)) return
  const b = e.target.closest<HTMLButtonElement>('button')
  const action = b?.dataset.act
  if (!action || (action === 'cast' && e.detail !== 0)) return
  if (e.detail && b) b.blur()
  handle(action)
})
dlg.addEventListener('cancel', (e) => {
  e.preventDefault()
  back()
})
document.addEventListener('keydown', (e) => {
  if (e.repeat && ['Space', 'Enter', 'ArrowDown', 'KeyZ', 'Escape'].includes(e.code)) {
    e.preventDefault()
    return
  }
  if (menu || e.altKey || e.metaKey || e.ctrlKey) return
  if (e.code === 'Escape') {
    e.preventDefault()
    pause()
  }
  if (e.code === 'KeyZ') handle('undo')
  if (e.code === 'Space' || e.code === 'ArrowDown') {
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return
    e.preventDefault()
    if (!round) handle('start')
    else cast()
  }
})
window.addEventListener('resize', () => {
  resize()
  if (menu) draw(round, clock, 0)
})
window.addEventListener('blur', pause)
screen.orientation?.addEventListener('change', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
let last = performance.now()
function frame(now: number) {
  const dt = Math.min(0.06, (now - last) / 1000)
  last = now
  if (!menu) {
    if (!reduced.matches) clock += dt
    if (sailing > 0) {
      sailing = Math.max(0, sailing - dt)
      draw(null, clock, 0)
      voyage(Math.min(1, (4 - sailing) / 3.6))
      if (!sailing) openMenu('win')
    } else if (round) {
      tipTime -= dt
      round.tick(dt, progress.slow, reduced.matches)
      refresh()
      draw(round, clock, celebration / 1.25)
      if (celebration > 0 && (celebration -= dt) <= 0) {
        if (round.index === 5 && !reduced.matches) {
          sailing = 4
          root.classList.remove('playing')
          el('#play').hidden = true
          sound('win', 5)
        } else openMenu('win')
      }
    } else draw(null, clock, 0)
  }
  requestAnimationFrame(frame)
}
home()
resize()
requestAnimationFrame(frame)

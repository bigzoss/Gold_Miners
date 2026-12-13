import { records, volatile, rankOf, type Result } from './records.ts'
import { icon } from './icons.ts'
import type { Round } from './game.ts'

const endpoint = 'https://lantern-miners-scores.plumpagate64.chatgpt.site/scores'
const game = 'https://bigzoss.github.io/Gold_Miners/#ranking'
const identityKey = 'gold-miners.player.v1'
const nameKey = 'gold-miners.nickname'
type Standing = Result & { name: string }
type Board = { rows: Standing[]; mine?: Standing & { rank: number } }
type Action = 'read' | 'submit' | 'remove'
const escapeName = (value: unknown) =>
  typeof value === 'string' && /^[\u3400-\u9fffA-Za-z0-9_-]{1,12}$/.test(value) ? value : ''
const validStanding = (v: Standing) =>
  !!v &&
  !!escapeName(v.name) &&
  Number.isSafeInteger(v.score) &&
  v.score > 0 &&
  Number.isSafeInteger(v.wave) &&
  v.wave > 0
const table = (rows: Standing[], mine = 0, local = false) => {
  if (!rows.length)
    return (
      '<div class="no-runs">' +
      icon('trophy') +
      (local ? '完成一局无尽挑战，点亮你的首条纪录' : '还没有玩家上榜，来争第一吧') +
      '</div>'
    )
  return (
    '<div class="score-table"><table><thead><tr><th>名次</th><th>' +
    (local ? '对局时间' : '守灯人') +
    '</th><th>波数</th><th>灯火</th></tr></thead><tbody>' +
    rows
      .map(
        (row, i) =>
          `<tr class="${mine === i + 1 ? 'mine' : ''}"><td><b>${i + 1}</b></td><td>${row.name}${mine === i + 1 ? '<small>' + (local ? '本局' : '我') + '</small>' : ''}</td><td>${row.wave}</td><td>${row.score.toLocaleString('zh-CN')}</td></tr>`,
      )
      .join('') +
    '</tbody></table></div>'
  )
}
function localTable(r: Round | null) {
  const rank = rankOf(r)
  const pad = (n: number) => String(n).padStart(2, '0')
  const rows = records.rows.map((row) => {
    const d = new Date(row.time)
    return {
      ...row,
      name:
        pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()),
    }
  })
  return (
    table(rows, rank, true) +
    '<p class="muted">' +
    (volatile ? '存储不可用，成绩仅在本次游戏保留' : '本机前 10 局 · 同分时波数高的优先') +
    '</p>'
  )
}
function readStorage(key: string) {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}
function player(action: Action) {
  let token = readStorage(identityKey)
  if (/^[a-f0-9]{64}$/.test(token)) return token
  if (action !== 'submit') return ''
  token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, '0')).join(
    '',
  )
  try {
    localStorage.setItem(identityKey, token)
  } catch {
    return ''
  }
  return token
}
async function requestBoard(action: Action, name: string): Promise<Board> {
  const token = player(action)
  if (!token && action !== 'read') throw new Error('请允许浏览器保存数据后再试')
  const best = records.best
  const submission =
    action === 'submit' && best
      ? { name, score: best.score, wave: best.wave, seed: best.seed, shots: best.shots }
      : {}
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 12000)
  try {
    const res = await fetch(endpoint, {
      method: token ? 'POST' : 'GET',
      body: token ? JSON.stringify({ action, token, ...submission }) : undefined,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: controller.signal,
    })
    if (res.status === 400) throw new Error('对局未通过校验，请完成新一局再试')
    if (res.status === 409) throw new Error('这局成绩已经提交过了')
    if (!res.ok) throw new TypeError()
    const data: Board = await res.json()
    if (
      !Array.isArray(data?.rows) ||
      data.rows.length > 10 ||
      !data.rows.every(validStanding) ||
      (data.mine && (!validStanding(data.mine) || !Number.isSafeInteger(data.mine.rank)))
    )
      throw new TypeError()
    return data
  } finally {
    clearTimeout(timeout)
  }
}

export function showRanking(container: HTMLElement, round: Round | null, online: boolean) {
  container.innerHTML =
    '<div class="rank-tabs"><button type="button">本机榜</button><button type="button">在线榜</button></div><div class="rank-body"></div>'
  const [localTab, onlineTab] = container.querySelectorAll('button')
  const panel = container.querySelector<HTMLElement>('.rank-body')!
  let version = 0
  function local() {
    version++
    localTab.setAttribute('aria-pressed', 'true')
    onlineTab.setAttribute('aria-pressed', 'false')
    panel.innerHTML = localTable(round)
  }
  async function remote(action: Action = 'read', name = '') {
    const current = ++version
    localTab.setAttribute('aria-pressed', 'false')
    onlineTab.setAttribute('aria-pressed', 'true')
    if (location.origin !== new URL(game).origin) {
      panel.innerHTML =
        '<p>离线版只记录本机成绩。</p><a class="web-link" href="' +
        game +
        '" target="_blank" rel="noopener">打开网页版在线榜</a>'
      return
    }
    panel.innerHTML =
      '<p role="status">' +
      (action === 'read' ? '正在读取在线榜…' : action === 'remove' ? '正在撤下…' : '正在复核对局…') +
      '</p>'
    try {
      const { rows, mine } = await requestBoard(action, name)
      if (current !== version || !panel.isConnected) return
      if (action === 'submit')
        try {
          localStorage.setItem(nameKey, name)
        } catch {
          /* optional */
        }
      const best = records.best
      const canSubmit =
        best && (!mine || best.score > mine.score || (best.score === mine.score && best.wave > mine.wave))
      const note = mine
        ? '你的排名 · 第 ' + mine.rank + ' 名 · ' + mine.score + ' 点'
        : action === 'remove'
          ? '已从在线榜撤下'
          : '在线前 10 名 · 每个浏览器只保留最佳成绩'
      panel.innerHTML =
        '<p class="rank-note" role="status">' +
        note +
        '</p>' +
        table(rows, mine?.rank) +
        (canSubmit
          ? `<form class="post-score">
          <label for="nickname">提交本机最佳 · ${best.score} 点 / 第 ${best.wave} 波</label>
          <div><input id="nickname" maxlength="12" required autocomplete="off" placeholder="昵称，最多 12 字" aria-describedby="rules"><button type="submit">提交上榜</button></div>
          <div id="rules">公开昵称、灯火和波数。矿图种子与出钩记录仅用于校验。请在清除浏览器数据前撤下成绩。</div>
        </form>`
          : !mine
            ? '<p class="muted">完成一局有得分的无尽挑战即可提交</p>'
            : '') +
        '<div class="rank-tools"><button class="renew">' +
        icon('retry') +
        '刷新</button>' +
        (mine ? '<button class="remove">撤下成绩</button>' : '') +
        '</div>'
      panel.querySelector('.renew')!.addEventListener('click', () => remote())
      const remove = panel.querySelector<HTMLButtonElement>('.remove')
      if (remove)
        remove.onclick = () => {
          if (remove.dataset.confirm) void remote('remove')
          else {
            remove.textContent = '确认撤下'
            remove.dataset.confirm = 'yes'
          }
        }
      const form = panel.querySelector('form')
      if (form) {
        const input = form.querySelector('input')!
        input.value = escapeName(readStorage(nameKey))
        input.oninput = () => input.setCustomValidity('')
        form.onsubmit = (e) => {
          e.preventDefault()
          const nick = escapeName(input.value.trim())
          if (!nick) {
            input.setCustomValidity('请输入 1 至 12 个汉字、字母、数字、短横线或下划线')
            input.reportValidity()
            return
          }
          void remote('submit', nick)
        }
      }
    } catch (e) {
      if (current !== version || !panel.isConnected) return
      panel.innerHTML = '<p role="alert"></p><button class="nav retry-board">重新加载</button>'
      panel.querySelector('p')!.textContent =
        e instanceof Error && e.name === 'Error' ? e.message : '暂时连不上在线榜，本机成绩仍保留'
      panel.querySelector('button')!.onclick = () => remote()
    }
  }
  localTab.onclick = local
  onlineTab.onclick = () => remote()
  if (online) void remote()
  else local()
}

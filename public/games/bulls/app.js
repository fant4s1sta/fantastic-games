import { $, choices, table } from '../../shared/table.js'
import { escapeText, playerBadge } from '../../shared/rooms/ui.js'
import { icon } from '../../shared/icons.js'
import { cost, heads, target } from './preview.js'

const rules = `<b>2～10 人 · 三局累计牛头最少的人获胜</b><br>
每局用 1～104 的数字牌洗牌，每人发 10 张，桌面翻出 4 张各开一行。每人每轮秘密选一张，全部锁定后一起亮牌。<br><br>
<b>摇铃抢先</b><br>
每局每人有一次机会用「摇铃抢先」代替普通出牌。先结算所有摇铃的牌，再结算普通牌。每组都从小到大依次结算。<br><br>
<b>接牌与收牌</b><br>
在比你小的行尾中，接到最接近你的那一行。每行最多放 5 张，第 6 张会收走前 5 张。比所有行尾都小时，必须自己挑一行收走。收牌后，你出的牌留在原处开新行。<br><br>
<b>牛头就是罚分</b><br>
普通牌 1 分，尾数 5 的牌 2 分，整十牌 3 分，11 的倍数 5 分，唯独 55 是 7 分。收牌立即累加罚分。每局出完 10 张后重新发牌，三局后最低分并列时共同获胜。`

const game = table('bulls', rules)
const bull = '<svg class="bull" aria-hidden="true" viewBox="-12 -10 24 20"><use href="./cover.svg#head"/></svg>'
const bell = '<svg class="bell" aria-hidden="true" viewBox="-22 -24 44 48"><use href="./cover.svg#bell"/></svg>'
const phases = { pick: '同时选牌', reveal: '依次接牌', choose: '选择收牌', break: '本局结算', finished: '最终排名' }
let selected = 0
let current

function card(n) {
  return `<span class="card h${heads(n)}"><b>${n}</b><small>${bull}${heads(n)}</small></span>`
}

function seats(s, room) {
  const count = s.seats.length
  const cols = count > 5 ? Math.ceil(count / 2) : count
  return `<div class="seats" style="--cols:${cols}">${s.seats.map((p, i) => {
    const move = s.queue?.find((m) => m.seat === i)
    const active = s.phase === 'choose' && s.queue[s.placed].seat === i
    const badge = s.phase === 'pick'
      ? p.ready ? '✓' : '…'
      : `${move.ring ? bell : ''}${move.card}${move.cost ? ' +' + move.cost : ''}`
    return `<div class="seat ${active ? 'active' : ''}">
      ${playerBadge(room, i, bull + p.score)}
      <span class="badge ${p.ready ? 'ready' : ''}">${badge}</span>
    </div>`
  }).join('')}</div>`
}

function rows(s, me) {
  const choosing = s.phase === 'choose' && s.queue[s.placed].seat === me
  const last = s.phase === 'reveal' && s.queue[s.placed - 1]
  const preview = selected ? target(s.rows, selected) : -1
  return s.rows.map((row, i) => {
    const flash = last?.row === i ? 'land' : ''
    const label = `第 ${i + 1} 行，${row.join('、')}，共 ${cost(row)} 分`
    return `<button class="lane ${flash} ${preview === i ? 'preview' : ''}" data-row="${i}"
        aria-label="${choosing ? '收取' : ''}${label}" ${choosing ? '' : 'disabled'}>
      <span class="index">${i + 1}</span>${row.map(card).join('')}
      ${'<span class="empty"></span>'.repeat(5 - row.length)}
      <span class="sum ${row.length === 5 ? 'full' : ''}">${bull}${cost(row)}</span>
    </button>`
  }).join('')
}

function prompt(s, room) {
  const { me } = room
  const who = (i) => i === me ? '你' : escapeText(room.players[i].name)
  if (s.phase === 'choose') {
    const m = s.queue[s.placed]
    return m.seat === me ? `${m.card} 太小，点选一行收走` : `等待${who(m.seat)}用 ${m.card} 选行`
  }
  if (s.phase === 'reveal') {
    const m = s.queue[s.placed - 1]
    if (!m) return '全员亮牌，摇铃的牌先接'
    return `${who(m.seat)}${m.ring ? '摇铃' : ''}出 ${m.card}，${m.cost ? '收走第 ' + (m.row + 1) + ' 行，+' + m.cost + ' 分' : '接到第 ' + (m.row + 1) + ' 行'}`
  }
  if (s.pick) return `已${s.ring ? '摇铃' : ''}锁定 ${s.pick}，等待其他玩家`
  if (!selected) return '选一张手牌，避开第六张！'
  const i = target(s.rows, selected)
  if (i < 0) return '当前比所有行尾都小，预计要选一行收走'
  const row = s.rows[i]
  return `预计接到第 ${i + 1} 行` + (row.length === 5 ? `，收牌 +${cost(row)} 分` : ` · 第 ${row.length + 1} 张`)
}

function hand(s, me) {
  const enabled = s.phase === 'pick' && !s.pick
  const cards = s.hand.map((n) =>
    `<button data-card="${n}" aria-pressed="${n === selected}" aria-label="${n}，${heads(n)} 分" ${enabled ? '' : 'disabled'}>${card(n)}</button>`,
  ).join('')
  const disabled = selected ? '' : 'disabled'
  return `<div class="hand">${cards}</div>${enabled ? `<div class="actions-bar">
    <button data-ring="1" ${s.seats[me].bell ? disabled : 'disabled'}>${bell}${s.seats[me].bell ? '摇铃抢先' : '本局已用'}</button>
    <button class="primary" data-ring="0" ${disabled}>出牌 ${selected || ''}</button>
  </div>` : ''}`
}

function ranking(s, room) {
  const order = s.seats.map((_, i) => i).sort((a, b) => s.seats[a].score - s.seats[b].score)
  return `<div class="ranking">${order.map((i) => `
    <div class="room-seat">${playerBadge(room, i)}
      <small>本局 +${s.seats[i].gain}</small><b>${bull} ${s.seats[i].score}</b>
    </div>`).join('')}</div>`
}

function render(s, me, finished, room) {
  const picking = s.phase === 'pick'
  if (!picking || !s.hand.includes(selected) || current?.code !== room.code) selected = 0
  if (s.pick) selected = s.pick
  current = room
  $('.score').innerHTML = `<span>第 ${s.deal} / 3 局</span><strong>${phases[s.phase]}</strong><span>第 ${s.turn} / 10 轮</span>`
  if (finished || s.phase === 'break') {
    $('.board').innerHTML = ranking(s, room)
    $('.status').innerHTML = finished
      ? icon('trophy') + ' ' + s.winners.map((i) => i === me ? '你' : escapeText(room.players[i].name)).join('、') + '获胜！'
      : '即将开始下一局，金铃已补充'
    return
  }
  $('.board').innerHTML = seats(s, room) + `<div class="pasture">${rows(s, me)}</div>`
  $('.status').innerHTML = `<div class="prompt">${prompt(s, room)}</div>${hand(s, me)}`
}

$('#play').addEventListener('click', (event) => {
  const button = event.target.closest('button:enabled')
  if (!button) return
  const { card, row, ring } = button.dataset
  if (row != null) game.act([Number(row)])
  if (ring != null) game.act([selected, Number(ring)])
  if (card) {
    selected = Number(card)
    render(current.game, current.me, current.finished, current)
    $(`[data-card="${card}"]`).focus({ preventScroll: true })
  }
})

game.open({
  soloOptions: choices('size', '对局人数（含你）', Array.from({ length: 9 }, (_, i) => i + 2 + ' 人'), 2, 4),
  createOptions: () => ({ solo: Number($('[name=size]:checked')?.value || 0) }),
  hint: '2～10 人开局，可以添加 AI。每人每局可摇铃抢先一次，三局累计罚分最少的人获胜。',
  render,
})

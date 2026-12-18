import { $, table } from '../../shared/table.js'
import { escapeText, playerBadge } from '../../shared/rooms/ui.js'

const rules = `<b>3～6 人 · 先得 2 分或最后存活即赢</b><br>
每人 3 张鲜花、1 张骷髅。首轮随机选先手。其他人同时暗盖一张，先手最后盖，再从先手开始按座号循环行动。<br><br>
<b>盖牌或叫价</b><br>
每次再盖一张，或叫出你敢翻的张数（1 至桌上总数）。没牌必须叫价。叫价后只能加价或放弃，本轮放弃后不能再叫，牌仍可翻。叫满或其他人都放弃时，最高价者挑战。<br><br>
<b>从顶牌开始翻</b><br>
牌堆从左到右排列，最右是顶牌，虚线右侧是已翻开的牌。先翻自己的牌，再任选别人的牌堆，每次翻一张。花够叫价就停，得 1 分。遇骷髅立即失败，收回所有牌后永久失去一张，不扣分。翻到自己的骷髅就秘密自选，否则由骷髅主人盲抽，只有你知道丢了什么。<br><br>
<b>下一轮</b><br>
收回剩余的牌，由挑战者先手。无牌淘汰，改由骷髅主人先手。翻到自己的骷髅被淘汰时，指定一名存活者先手。<br><br>
<b>可选 · 最后的机会</b><br>
首次失牌至只剩一张时，借一张公开的绿色鲜花，仅下一轮有效。该轮挑战失败则直接淘汰。`

const game = table('skull', rules)
const faces = ['back', 'flower', 'skull', 'chance']
const names = ['暗牌', '鲜花', '骷髅', '临时花']
const phases = {
  opening: '初始盖牌',
  place: '盖牌或叫价',
  bid: '竞价',
  flip: '翻牌挑战',
  discard: '挑战失败',
  nominate: '指定先手',
  finished: '对局结束',
}
const disc = (c) =>
  `<svg class="disc" viewBox="-101 -101 202 202" role="img" aria-label="${names[c]}"><use href="./cover.svg#${faces[c]}"/></svg>`
const move = (op, x, enabled) => (enabled ? `data-move="${op},${x}"` : 'disabled')

function prompt(s, me, who) {
  const { phase, turn, first, winner, seats, hand } = s
  if (winner >= 0)
    return (
      who(winner) + (seats[winner].score === 2 ? '率先得到 2 分，获胜！' : '成为最后的幸存者，获胜！')
    )
  if (phase === 'nominate')
    return turn === me ? '你已淘汰，请点选下一轮先手' : '等待' + who(turn) + '指定先手'
  if (!seats[me].count) return '你已淘汰，可以继续观战'
  if (phase === 'opening') {
    if (seats[me].ready) return '点选一张手牌，秘密盖下'
    return me === first ? '你是先手，请等其他人盖好再出牌' : '已盖牌，等待其他人'
  }
  if (turn !== me)
    return (
      '等待' + who(turn) + { place: '行动', bid: '加价或放弃', flip: '翻牌', discard: '选牌' }[phase]
    )
  if (phase === 'place') return hand.length ? '点手牌追加，或叫出挑战张数' : '手牌已用完，请叫价'
  if (phase === 'bid') return '请加价或放弃本轮竞价'
  if (phase === 'flip')
    return seats[me].pile.length ? '先点自己的牌堆，翻开顶牌' : '点选任意对手的牌堆，翻开顶牌'
  return me === s.leader ? '秘密选择一张永久弃掉的牌' : '从挑战者的牌中盲抽一张弃掉'
}

function result(s, who) {
  if (!s.last || ['place', 'bid', 'flip'].includes(s.phase)) return ''
  const { challenger, source, bid } = s.last
  const text =
    source < 0
      ? `翻出 ${bid} 朵花，得 1 分`
      : `翻到${source === challenger ? '自己' : who(source)}的骷髅` +
        (!s.seats[challenger].count
          ? '，淘汰'
          : s.lost
            ? '，失去' + names[s.lost]
            : s.phase === 'discard'
              ? ''
              : '，失去一张牌')
  return `<div class="result">${disc(source < 0 ? 1 : 2)}<span>${s.phase === 'opening' ? '上轮 · ' : ''}${who(challenger)}${text}</span></div>`
}

function seat(s, room, p, i) {
  const { me } = room
  const pick = s.phase === 'nominate'
  const canFlip = s.phase === 'flip' && p.pile.length && (me === i || !s.seats[me].pile.length)
  const enabled = s.turn === me && (pick ? p.count : canFlip)
  const note = !p.count
    ? '淘汰'
    : s.leader === i
      ? `叫 ${s.bid}`
      : p.passed
        ? '放弃'
        : s.first === i
          ? '先手'
          : `${i + 1} 号`
  const detail = `★ ${p.score} · ${p.bonus ? '1 张 + 临时花' : p.count + ' 张'}`
  return `<button class="seat ${p.ready ? 'active' : ''} ${!p.count ? 'out' : ''}" ${move(pick ? 5 : 3, i, enabled)}>
    ${playerBadge(room, i, detail)}<b>${note}</b>
    <span class="stack">${p.pile.map(disc).join('') || '<small>空</small>'}
      ${p.shown ? '<span class="reveals">' + p.shown.map(disc).join('') + '</span>' : ''}
    </span>
  </button>`
}

function choices(name, title, labels, first, selected) {
  const options = labels
    .map(
      (label, i) => `
    <label>
      <input type="radio" name="${name}" value="${first + i}" ${first + i === selected ? 'checked' : ''}>
      <span>${label}</span>
    </label>`,
    )
    .join('')
  return `<fieldset class="choices"><legend>${title}</legend><div>${options}</div></fieldset>`
}

function actions(s, me) {
  const { phase, seats, leader, bid, total } = s
  const active = seats[me].ready
  const discard = active && phase === 'discard'
  const blind = discard && me !== leader
  const cards = blind ? Array(seats[leader].count).fill(0) : s.hand || []
  const enabled = discard || (active && ['opening', 'place'].includes(phase))
  const bidding = active && ['place', 'bid'].includes(phase)
  const amounts = Array.from({ length: total - bid }, (_, i) => bid + i + 1)
  return `${
    cards.length
      ? `<div class="hand ${enabled ? 'playable' : ''}"><small>${blind ? '盲抽' : '手牌'}</small>
    ${cards.map((c, i) => `<button ${move(discard ? 4 : 0, i, enabled)}>${disc(c)}${blind ? '第' + (i + 1) + '张' : names[c]}</button>`).join('')}</div>`
      : ''
  }
    ${
      bidding
        ? `${choices('amount', '挑战张数', amounts, bid + 1, bid + 1)}
      <div class="auction">
      <button class="primary" data-bid>${bid ? '加价' : '叫价'}</button>
      ${bid ? '<button data-move="2,0">放弃</button>' : ''}
    </div>`
        : ''
    }`
}

function render(s, me, finished, room) {
  const who = (i) => (i === me ? '你' : escapeText(room.players[i].name))
  const progress = s.bid ? `鲜花 ${s.safe} / ${s.bid}` : `桌上 ${s.total} 张`
  $('.score').innerHTML =
    `<span>第 ${s.round} 轮</span><strong>${phases[s.phase]}</strong><span>${progress}</span>`
  $('.board').innerHTML = s.seats.map((p, i) => seat(s, room, p, i)).join('')
  $('.status').innerHTML =
    `${result(s, who)}<div class="prompt">${prompt(s, me, who)}</div>${finished ? '' : actions(s, me)}`
}

$('#play').addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button || button.disabled) return
  if (button.hasAttribute('data-bid')) game.act([1, Number($('[name=amount]:checked').value)])
  else if (button.dataset.move) game.act(button.dataset.move.split(',').map(Number))
})

game.open({
  soloOptions: choices('size', '对局人数（含你）', ['3 人', '4 人', '5 人', '6 人'], 3, 4),
  options: choices('variant', '开局玩法', ['基础规则', '最后的机会'], 0, 0),
  createOptions: () => ({
    solo: Number($('[name=size]:checked')?.value || 0),
    settings: { lastChance: $('[name=variant]:checked').value === '1' },
  }),
  roomHint: (room) =>
    `3～6 人开局，可以添加 AI。当前玩法为${room.settings.lastChance ? '最后的机会' : '基础规则'}。`,
  render,
})

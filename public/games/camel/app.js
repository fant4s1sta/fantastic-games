import { $, choices, table } from '../../shared/table.js'
import { escapeText, playerBadge } from '../../shared/rooms/ui.js'
import { icon } from '../../shared/icons.js'
import { label, slots, width, height } from './track.js'
import { landscape } from './desert.js'
import { createRace } from './race.js'
import { camel, names, paints } from './art.js'
import { rules } from './rules.js'

const game = table('camel', rules)
const colors = [0, 1, 2, 3, 4]
const sides = ['冠军', '末名']
const gain = (n) => (n > 0 ? '+' + n : String(n))
const face = (n) => (n > 0 ? '加油' : '嘘声')
const coin = '<i class="coin" aria-label="金币"></i>'
const chip = (c, text = names[c]) => `<b class="chip" style="background:${paints[c]}">${text}</b>`
const back = '<button data-panel="main">返回</button>'
$('.board').innerHTML = `<div class="viewport">
  <svg class="terrain" viewBox="0 0 ${width} ${height}" aria-hidden="true">${landscape}</svg>
  <div class="overview" aria-label="全程位置"></div>
  <svg class="race" viewBox="0 0 ${width} ${height}" role="img" aria-label="环形沙漠赛道"></svg>
</div>
<div class="pit"></div>`
const race = createRace($('.race'))
let room,
  panel = 'main',
  side = 0,
  selection = -1

function describe(e, who) {
  if (!e) return '彩驼顺时针跑，点格号查看叠驼顺序'
  const { seat, op, target: t, value: v, hit, owner } = e
  const subject = who(seat)
  switch (op) {
    case 0:
      return (
        `${subject}摇出${t >= 5 ? '灰骰，' : ''}${names[t]}驼${t >= 5 ? '逆行' : '前进'} ${v} 格` +
        (hit ? ` · ${who(owner)}${face(hit)} +1 金币` : '')
      )
    case 1:
      return `${subject}拿了${names[t]}驼 ${v} 金币券`
    case 2:
      return `${subject}在第 ${t} 格放了${face(v)}板块`
    case 3:
      return `${subject}暗押了${sides[t]}`
    case 4:
      return `${subject}与${who(t)}结盟`
  }
}

function cell(g, x, legal) {
  const owner = g.seats.findIndex((p) => p.space === x)
  const stack = g.track[x] || []
  const marker = owner >= 0 ? g.seats[owner].face : 0
  const description =
    `第${x}格` + (stack.length ? '，从下到上' + stack.map((c) => names[c]).join('、') : '')
  const pos = label(x)
  const control = legal
    ? `data-action="2,${x},${side}"`
    : panel === 'tile'
      ? 'disabled'
      : `data-view="${x}"`
  const tile = marker
    ? `<small class="marker ${marker > 0 ? 'plus' : 'minus'}">${x}<b>${gain(marker)}</b></small>`
    : `<small>${x}</small>`
  return `<button class="cell ${stack.length ? 'occupied' : ''}" style="left:${(pos.x / width) * 100}%;top:${(pos.y / height) * 100}%" aria-label="${description}${marker ? '，' + (owner + 1) + '号' + face(marker) : ''}" ${control}>
    ${tile}</button>`
}

function dicePanel(g, active) {
  const used = g.dice.filter(Boolean).length
  const dice = g.dice
    .map(
      (v, c) =>
        `<span class="die ${v ? 'used' : ''}" style="--paint:${c === 5 ? '#b9b6bf' : paints[c]}" aria-label="${c === 5 ? '灰' : names[c]}骰${v || '未摇'}">${v || '?'}</span>`,
    )
    .join('')
  let main = `<button class="primary shake" data-action="0" ${active && panel === 'main' ? '' : 'disabled'}>${icon('dice', 23)}摇金字塔</button>`
  if (panel === 'tile') main = '<strong>点绿色格放板块</strong>'
  if (g.winners) {
    const crossed = g.track[17]?.length ? g.track[17] : g.track[0]
    main = `<strong>${crossed.map((c) => names[c]).join('、')}驼${g.track[0] ? '逆向' : ''}越线</strong>`
  }
  return `<div class="dice">${dice}<b>${used}/5</b></div>${main}`
}

function menu(g, s, me, active) {
  const p = g.seats[me]
  const disabled = active ? '' : 'disabled'
  const bets = g.supply
    .map((n, c) => {
      const value = [0, 2, 2, 3, 5][n]
      return `<button style="background:${paints[c]}" data-action="1,${c}" ${n ? disabled : 'disabled'} aria-label="${names[c]}驼赛段券，面值${value}，剩余${n}张">
    ${camel(c)}<span>${names[c]} · ${value || '空'}</span></button>`
    })
    .join('')
  const partner = g.seats.some((other, j) => j !== me && other.ally < 0)
  const alliance =
    g.seats.length >= 6
      ? `<button data-panel="ally" ${p.ally < 0 && partner ? disabled : 'disabled'}>${p.ally < 0 ? '结盟' : '已结盟'}</button>`
      : ''
  return `<div class="tickets">${bets}</div>
    <div class="actions-row">
    <button data-panel="tile" ${s.spaces?.length ? '' : 'disabled'}>${p.space ? '移动' : '放'}观众板块</button>
    <button data-panel="final" ${disabled}>押终局</button>${alliance}</div>`
}

function options(g, s, me, who) {
  if (panel === 'tile')
    return `<div class="actions-row">${back}
    ${[1, -1].map((v) => `<button data-side="${v}" aria-pressed="${v === side}">${face(v)} ${gain(v)}</button>`).join('')}</div>
    <p>加油多走一格，嘘声退一格并垫底。落在这里你得 1 金币。</p>`
  if (panel === 'ally')
    return `<div class="actions-row">${back}
    ${g.seats.map((p, i) => (i !== me && p.ally < 0 ? `<button data-action="4,${i}">${who(i)}</button>` : '')).join('')}</div>
    <p>双方各获得盟友收益最高的一张正分券的收益。</p>`
  return `<div class="actions-row">${back}
    ${sides.map((name, i) => `<button data-side="${i}" aria-pressed="${i === side}">${name} · ${s.counts[i]} 张</button>`).join('')}</div>
    <div class="tickets">${colors.map((c) => `<button data-pick="${c}" style="background:${paints[c]}" aria-pressed="${selection === c}" ${s.cards[c] ? 'disabled' : ''}>${camel(c)}${sides[s.cards[c] - 1] || names[c] + '驼'}</button>`).join('')}</div>
    ${selection < 0 ? '<p>每色仅一张，暗押后不能更改。</p>' : `<button class="primary confirm" data-action="3,${selection},${side}">确认押${names[selection]}驼为${sides[side]}</button>`}`
}

function seats(g) {
  return `<div class="players">${g.seats
    .map((p, i) => {
      const tickets = (p.tickets || []).map((t) => chip(t.color, names[t.color] + t.value)).join('')
      const hand =
        i === room.me
          ? room.game.cards.map((side, c) => (side ? chip(c, names[c] + sides[side - 1]) : '')).join('')
          : ''
      const detail = `${coin}${p.coins} ${p.ally >= 0 ? '· 盟友 ' + (p.ally + 1) + '号' : ''}`
      return `<div class="seat ${(g.winners ? g.winners.includes(i) : g.turn === i) ? 'active' : ''}">
      <div class="identity">${playerBadge(room, i, detail)}<small>${i + 1}号</small></div>
      <div class="holdings">${tickets}${p.rolls ? `<b>金字塔×${p.rolls}</b>` : ''}${p.space ? `<b>${p.space}格${face(p.face)}</b>` : ''}</div>
      ${hand ? `<div class="holdings">暗牌 ${hand}</div>` : ''}</div>`
    })
    .join('')}</div>`
}

function ledger(g, s, who) {
  const previous = g.results?.at(-1)
  if (!previous) return ''
  const finals = (s.piles || [])
    .map(
      (pile, i) =>
        `<h3>${sides[i]} · ${names[s.rank[i ? 4 : 0]]}驼</h3>${pile?.map((b) => `<div>${who(b.seat)} ${chip(b.color)} ${gain(b.points)}</div>`).join('') || '无人竞猜'}`,
    )
    .join('')
  const legs = g.results
    .slice()
    .reverse()
    .map(
      (r) => `<h3>第 ${r.leg} 赛段 · ${r.rank.map((c) => names[c]).join(' › ')}</h3>
    ${r.change.map((n, i) => `<div>${who(i)} ${gain(n)} ${r.bonus[i] ? '（含结盟 +' + r.bonus[i] + '）' : ''}</div>`).join('')}`,
    )
    .join('')
  return `<details class="ledger" ${$('.ledger')?.open ? 'open' : ''}><summary>${g.winners ? '查看终局与赛段计分' : `上段 · ${names[previous.rank[0]]}驼第一，你 ${gain(previous.change[room.me])} 金币 · 计分明细`}</summary>${finals}${legs}</details>`
}

function draw() {
  const { game: s, me, finished } = room
  const g = s.race
  const who = (i) => (i === me ? '你' : escapeText(room.players[i].name))
  const active = g.turn === me && !finished
  const message = finished
    ? names[s.rank[0]] + '驼夺冠，' + g.winners.map(who).join('、') + '获胜！'
    : active
      ? '轮到你了'
      : '等待' + who(g.turn) + '行动'
  $('.score').innerHTML =
    `<strong>第 ${g.leg} 赛段</strong><span class="order">${icon('trophy', 20)}${s.rank.map((c) => chip(c)).join('')}</span>`
  $('.overview').innerHTML = slots
    .map((x) => cell(g, x, panel === 'tile' && s.spaces?.includes(x)))
    .join('')
  $('.pit').innerHTML = dicePanel(g, active)
  const hint = {
    main: '点击拿赛段券或选择其他行动',
    tile: '选择板块面，再点赛道',
    final: '选择名次和彩驼',
    ally: '选择一位盟友',
  }
  $('.status').innerHTML = `<div class="news">${describe(g.last, who)}</div>
    <div class="prompt"><strong>${message}</strong>${active ? `<small>${hint[panel]}</small>` : ''}</div>
    ${finished ? '' : panel === 'main' ? menu(g, s, me, active) : options(g, s, me, who)}
    ${seats(g)}${ledger(g, s, who)}`
}

function render(s, me, finished, next) {
  const fresh = room?.code !== next.code || (room.finished && !finished) || next.rev < room.rev
  const previous = room?.game.race
  const consecutive = !fresh && next.rev === room.rev + 1
  room = next
  if (fresh || s.race.turn !== me || previous.turn !== me) panel = 'main'
  draw()
  if (
    fresh ||
    previous.leg !== s.race.leg ||
    previous.dice.join() !== s.race.dice.join() ||
    s.race.seats.some(
      (seat, i) => seat.space !== previous.seats[i].space || seat.face !== previous.seats[i].face,
    )
  ) {
    race.show(s.race, consecutive ? previous : null)
  }
}

$('#play').addEventListener('click', (e) => {
  const button = e.target.closest('button:enabled')
  if (!button) return
  const d = button.dataset
  if (d.view != null) {
    $('.cell.selected')?.classList.remove('selected')
    button.classList.add('selected')
    $('.news').textContent = button.getAttribute('aria-label')
    return
  }
  if (d.action) return game.act(d.action.split(',').map(Number))
  if (d.panel) {
    panel = d.panel
    side = panel === 'tile' ? 1 : 0
    selection = -1
  } else if (d.side != null) side = Number(d.side)
  else if (d.pick != null) selection = Number(d.pick)
  else return
  draw()
})

game.open({
  soloOptions: choices(
    'size',
    '对局人数（含你）',
    ['3 人', '4 人', '5 人', '6 人', '7 人', '8 人'],
    3,
    4,
  ),
  createOptions: () => ({ solo: Number($('[name=size]:checked')?.value || 0) }),
  waitingOptions: (r) =>
    choices(
      'first',
      '选择年龄最小的玩家先手',
      r.players.map((p) => escapeText(p.name)),
      0,
      Number($('[name=first]:checked')?.value || 0) % r.players.length,
    ),
  startOptions: () => ({ settings: { first: Number($('[name=first]:checked').value) } }),
  hint: '3～8 人，可添加 AI。6 人及以上可结盟。',
  render,
})

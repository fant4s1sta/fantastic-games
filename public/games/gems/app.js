import { $, choices, table } from '../../shared/table.js'
import { icon } from '../../shared/icons.js'
import { escapeText, playerBadge } from '../../shared/rooms/ui.js'
import { payment, canTake, differentCount } from './preview.js'
import { prepareMotion } from './motion.js'

const rules = `<b>2～4 人 · 15 分触发终局</b><br>
<b>准备</b>　90 张发展卡分为三级（40、30、20 张），每级翻开 4 张。10 位贵族随机翻出人数加 1 位。2、3、4 人局每色宝石分别有 4、5、7 枚，黄金始终有 5 枚。<br><br>
最年轻的玩家先手，按座号循环。每回合从以下四项中选择一项。<br><br>
<b>拿不同色</b>　选 3 种不同的普通宝石，各拿 1 枚。只剩 1～2 种颜色时各拿 1 枚。<br>
<b>拿同色</b>　连点同色拿 2 枚，拿取前该色至少剩 4 枚。两种方式都不能拿黄金。<br><br>
<b>预留</b>　点明牌预留，或点左侧牌堆盲抽。若有黄金，额外拿 1 枚。最多预留 3 张，仅自己可买，不能丢弃，未购买不计分也不提供折扣。预留牌上的「缺」表示算上宝石卡折扣、手中宝石和黄金后，还差几枚筹码。<br><br>
<b>购买</b>　点明牌或预留牌。上方是声望和永久折扣，下方是费用，绿色对勾表示买得起。每张已购卡让之后每次购买少付 1 枚对应颜色，折扣可叠加。默认优先使用同色筹码，也可以点「代付」，每点一次颜色就用 1 枚黄金替换该色筹码。点「完成」后确认购买。支付后筹码回到公共库存。公开卡被拿走后从本级补牌，牌堆耗尽则留空。<br><br>
<b>回合结束</b>　宝石与黄金合计超过 10 枚时，自己选择退回多余筹码。贵族只看已购卡的折扣，达标必须接待 1 位，得 3 分，多位达标时自选。点玩家头像可查看各色宝石、黄金、预留数和已购卡。<br><br>
<b>胜负</b>　有人在回合结束时达到 15 分，打完当前轮。总声望最高者胜，同分时买卡较少者胜，再同则共享胜利。`
const game = table('gems', rules)
const symbols = ['diamond', 'azure', 'jade', 'ruby', 'onyx', 'gold']
const colors = ['钻石', '蓝宝石', '祖母绿', '红宝石', '缟玛瑙', '黄金']
const tiers = ['Ⅰ', 'Ⅱ', 'Ⅲ']
const gem = (i) =>
  `<svg class="gem" role="img" aria-label="${colors[i]}" viewBox="-17 -17 34 34"><use href="./cover.svg#${symbols[i]}"/></svg>`
const cost = (amounts, unit = '枚') =>
  amounts
    .map((n, i) =>
      n ? `<span class="unit color${i}" aria-label="${colors[i]}${n}${unit}">${gem(i)}${n}</span>` : '',
    )
    .join('')
const who = (room, i) => (room.me === i ? '你' : escapeText(room.players[i].name))
const count = (list, id) => list.filter((x) => x === id).length
const button = (action, label, disabled = false) =>
  `<button data-action="${action.join(',')}" class="primary" ${disabled ? 'disabled' : ''}>${label}</button>`
let current, expanded, cardId
let editingGold = false
let selected = [],
  substitutions = []
function reset() {
  cardId = null
  editingGold = false
  selected = []
  substitutions = []
}
const total = (values) => values.reduce((sum, n) => sum + n, 0)
function players(s, room) {
  return `<div class="players">${s.seats
    .map(
      (p, i) => `
    <button data-player="${i}" class="player ${s.turn === i ? 'active' : ''}" aria-expanded="${expanded === i}">
      ${playerBadge(room, i, `<span>★${p.points}</span>${s.first === i ? '<small>先手</small>' : ''}`)}
    </button>`,
    )
    .join('')}</div>`
}
function details(p, name, first) {
  return `<div class="details">
    <div><b>${name}</b>${first ? ' · 先手' : ''} · 预留 ${p.held} 张 · 贵族 ${p.visits} 位</div>
    <div>宝石 ${cost(p.gems) || '暂无'}</div><div>宝石卡 ${cost(p.bonus, '张') || '暂无'}</div>
    ${p.cards?.length ? `<div class="collection">已购 ${p.cards.map((c) => `<span>${gem(c.color)}★${c.points}</span>`).join('')}</div>` : ''}</div>`
}
// Each noble requires two or three consecutive colors, wrapping around the palette.
function portrait(need) {
  const start = need.findIndex((n, i) => n && !need[(i + 4) % 5])
  return `<span class="portrait" style="background-position:${start * 25}% ${need[start] === 3 ? '100%' : '0%'}"></span>`
}
function patrons(s, room) {
  const pick = s.turn === room.me ? s.offers : null
  return `<div class="patrons" aria-label="贵族">${s.patrons
    .map(
      (p, i) => `
    <button data-patron="${i}" class="patron ${p.owner >= 0 ? 'claimed' : ''}" ${pick?.includes(i) ? '' : 'disabled'}>
      ${portrait(p.need)}
      <b>${p.owner < 0 ? '★3' : who(room, p.owner)}</b>
      <span class="requirements">${cost(p.need, '张')}</span>
    </button>`,
    )
    .join('')}</div>`
}
function card(c, p, active, held = false) {
  if (!c) return '<span class="empty">售罄</span>'
  const { missing } = payment(p, c)
  let hint = ''
  if (!missing) hint = '<span class="ready" aria-label="可购买">✓</span>'
  else if (held) hint = `<span class="shortfall">缺${missing}</span>`
  return `<button class="tile color${c.color}${held ? ' held' : ''}" data-card="${c.id}" aria-pressed="${cardId === c.id}" ${active ? '' : 'disabled'}>
    <span class="topline"><b>${c.points ? '★' + c.points : ''}</b>${gem(c.color)}${hint}</span>
    <span class="price">${cost(c.cost)}</span></button>`
}
function market(s, p, active) {
  return `<div class="market">${[2, 1, 0]
    .map(
      (t) => `
 <button class="deck tier${t}" data-card="-${t + 1}" aria-label="盲抽${t + 1}级牌，剩余${s.left[t]}张" aria-pressed="${cardId === -t - 1}" ${active && p.held < 3 && s.left[t] ? '' : 'disabled'}>
 <b>${tiers[t]}</b><small>${s.left[t]}</small></button>
 ${s.market
   .slice(4 * t, 4 * t + 4)
   .map((c) => card(c, p, active))
   .join('')}`,
    )
    .join('')}</div>`
}
function reservations(hand, p, active) {
  if (!hand?.length)
    return `<span class="reserve-hint">${icon('cards', 22)}点明牌预留，或点左侧牌堆盲抽</span>`
  const slot = '<span class="slot" aria-hidden="true"></span>'
  return hand.map((c) => card(c, p, active, true)).join('') + slot.repeat(3 - hand.length)
}
function wallet(s, me, active) {
  const p = s.seats[me]
  const returning = me === s.turn && s.excess > 0
  const gemCount = total(p.gems)
  return `<div class="bank">
    <b>公共库存</b>
    ${s.supply
      .map((n, i) => {
        const enabled = active && i < 5 && n > 0
        const picked = active ? count(selected, i) : 0
        return `<button data-token="${i}" class="supply color${i}${n ? '' : ' zero'}" aria-label="公共${colors[i]} ${n} 枚" aria-pressed="${!!picked}" ${enabled ? '' : 'disabled'}>
        ${gem(i)}${n}${picked ? `<i>×${picked}</i>` : ''}</button>`
      })
      .join('')}
  </div><div class="wallet">
    <b>我的宝石<small class="${returning ? 'over' : ''}">${gemCount}/10</small></b>
    ${p.gems
      .map((n, i) => {
        const picked = returning ? count(selected, i) : 0
        return `<button data-owned="${i}" class="owned color${i}${n ? '' : ' zero'}" aria-label="我的${colors[i]} ${n} 枚" aria-pressed="${!!picked}" ${returning && n ? '' : 'disabled'}>
        <span>${n}</span>${i === 5 ? '万能' : ''}${picked ? `<i>−${picked}</i>` : ''}</button>`
      })
      .join('')}
    <b>宝石卡<small>${total(p.bonus)} 张</small></b>
    ${p.bonus
      .map(
        (n, i) =>
          `<span class="bonus color${i}${n ? '' : ' zero'}" data-bonus="${i}" aria-label="${colors[i]}卡 ${n} 张">${gem(i)}${n}</span>`,
      )
      .join('')}
    <b>预留牌<small>${p.held}/3</small></b>
    <div class="reserved">${reservations(s.hand, p, active)}</div>
  </div>`
}
function trade(s) {
  const returning = !!s.excess
  const valid = returning ? selected.length === s.excess : canTake(s.supply, selected)
  const double = selected.length === 1 && s.supply[selected[0]] >= 4
  let label = '拿取'
  if (returning) label = valid ? '归还' : `从我的宝石退 ${s.excess - selected.length} 枚`
  else if (!valid) label = `选 ${differentCount(s.supply)} 色${double ? ' 或再点同色' : ''}`
  const clear = selected.length ? '<button data-clear>重选</button>' : ''
  return clear + button([returning ? 4 : 0, ...selected], label + selected.map(gem).join(''), !valid)
}
function goldOptions(pay, gold) {
  const choices = pay.slice(0, 5).map((n, i) => {
    if (!n && !substitutions.includes(i)) return ''
    return `<button data-gold="${i}" aria-label="用黄金替换一枚${colors[i]}，当前支付${n}枚" ${!n || pay[5] >= gold ? 'disabled' : ''}>${gem(i)}${n}</button>`
  })
  return `<span class="gold-used" aria-label="使用黄金 ${pay[5]} 枚，共 ${gold} 枚">${gem(5)}${pay[5]}/${gold}</span>
    ${choices.join('')}
    <button data-reset ${substitutions.length ? '' : 'disabled'}>还原</button>
    <button data-edit class="primary">完成</button>`
}
function controls(s, room) {
  const p = s.seats[room.me]
  if (s.turn !== room.me)
    return '等待 ' + who(room, s.turn) + ' ' + (s.excess ? '归还筹码' : s.offers ? '选择贵族' : '行动')
  if (s.offers) return '请点选一位高亮的贵族，获得 3 分'
  if (s.excess || selected.length) return trade(s)
  if (!cardId)
    return differentCount(s.supply)
      ? '点公共宝石拿取，点卡牌购买或预留'
      : '普通宝石已取完，请购买或预留卡牌'
  const cancel = '<button data-clear>取消</button>'
  const extra = s.supply[5] ? '+' + gem(5) : '（无黄金）'
  if (cardId < 0) return cancel + button([1, cardId], `盲抽 ${tiers[-cardId - 1]} 级牌` + extra)
  const reserved = s.hand?.find((c) => c.id === cardId)
  const card = reserved || s.market.find((c) => c?.id === cardId)
  const { pay, missing } = payment(p, card, substitutions)
  if (editingGold) return goldOptions(pay, p.gems[5])
  const reserve = reserved
    ? cancel
    : button([1, cardId], p.held >= 3 ? '预留已满' : '预留' + extra, p.held >= 3)
  const canEdit =
    substitutions.length || (!missing && pay[5] < p.gems[5] && pay.slice(0, 5).some(Boolean))
  const gold = canEdit ? `<button data-edit>${gem(5)}代付</button>` : ''
  const bill = missing ? card.cost.map((n, i) => Math.max(0, n - p.bonus[i])) : pay
  const buy = total(bill) ? '购买' + cost(bill) : '免费购买'
  const shortfall = missing ? `<b>缺${missing}枚</b>` : ''
  return reserve + gold + button([2, cardId, ...substitutions], buy + shortfall, !!missing)
}

function render(s, me, finished, room) {
  const sameGame =
    current?.code === room.code &&
    !current.finished &&
    current.me === me &&
    current.game.seats.length === s.seats.length
  const motion = sameGame && current.game !== s ? prepareMotion(current.game, s, me, finished) : null
  if (
    !sameGame ||
    current.count !== room.count ||
    current.game.turn !== s.turn ||
    current.game.round !== s.round ||
    current.game.excess !== s.excess ||
    !!current.game.offers !== !!s.offers
  ) {
    reset()
    expanded = null
  }
  current = room
  const p = s.seats[me]
  const active = s.turn === me && !s.offers && !s.excess
  $('.score').innerHTML = `<strong>${finished ? '最终排名' : '第 ' + s.round + ' 轮'}</strong>
 <span>${finished ? '对局结束' : s.final ? '最后一轮' : s.turn === me ? '轮到你了' : who(room, s.turn) + '行动中'}</span>`
  if (finished) {
    const ranking = s.seats
      .map((_, i) => i)
      .sort(
        (a, b) =>
          s.seats[b].points - s.seats[a].points ||
          (s.seats[a].cards?.length || 0) - (s.seats[b].cards?.length || 0),
      )
    $('.board').innerHTML = ranking
      .map(
        (i) =>
          `<div class="room-seat" data-seat="${i}">${playerBadge(room, i, '买卡 ' + (s.seats[i].cards?.length || 0) + ' 张 · 贵族 ' + s.seats[i].visits + ' 位')}<b>★ ${s.seats[i].points} 分</b></div>`,
      )
      .join('')
    $('.status').innerHTML = s.winners.map((i) => who(room, i)).join('、') + '获胜！'
    motion?.()
    return
  }
  if (!room.solo) {
    const other = room.players.length === 2 ? room.players[1 - me] : null
    const state = other?.left ? ' · 已离开' : other?.away ? ' · 离线' : ''
    $('.room-label').textContent = '房间 ' + room.code + state
  }
  $('.board').innerHTML =
    players(s, room) +
    (expanded != null ? details(s.seats[expanded], who(room, expanded), expanded === s.first) : '') +
    patrons(s, room) +
    market(s, p, active) +
    wallet(s, me, active)
  $('.status').innerHTML = `<div class="turn-actions">${controls(s, room)}</div>`
  if (s.turn === me) {
    if (s.offers) $('.patron:enabled')?.scrollIntoView({ block: 'nearest' })
    else if (s.excess || selected.length || cardId) $('.status').scrollIntoView({ block: 'nearest' })
  }
  motion?.()
}

$('#play').addEventListener('click', (e) => {
  const el = e.target.closest('button:enabled')
  if (!el || !current) return
  const d = el.dataset
  if (d.action) return game.act(d.action.split(',').map(Number))
  if (d.patron != null) return game.act([3, Number(d.patron)])
  const s = current.game
  if (d.player != null) expanded = expanded === +d.player ? null : +d.player
  else if (d.clear != null) reset()
  else if (d.edit != null) editingGold = !editingGold
  else if (d.reset != null) substitutions = []
  else if (d.gold != null) substitutions.push(+d.gold)
  else if (d.card != null) {
    const same = cardId === +d.card
    reset()
    if (!same) cardId = +d.card
  } else if (d.token != null || d.owned != null) {
    const x = Number(d.token ?? d.owned)
    if (cardId) reset()
    if (s.excess) {
      if (selected.length < s.excess && count(selected, x) < s.seats[current.me].gems[x])
        selected.push(x)
      else if (selected.includes(x)) selected.splice(selected.lastIndexOf(x), 1)
    } else if (selected.length === 1 && selected[0] === x && s.supply[x] >= 4) selected.push(x)
    else if (selected.includes(x)) selected = selected.filter((i) => i !== x)
    else if (canTake(s.supply, selected)) selected = [x]
    else selected.push(x)
  } else return
  render(s, current.me, current.finished, current)
  const key = Object.keys(d)[0]
  $(`[data-${key}="${d[key]}"]`)?.focus({ preventScroll: true })
})
game.open({
  soloOptions: choices('size', '对局人数（含你）', ['2 人', '3 人', '4 人'], 2, 3),
  createOptions: () => ({ solo: Number($('[name=size]:checked')?.value || 0) }),
  waitingOptions: (room) =>
    choices(
      'first',
      '选择年龄最小的玩家先手',
      room.players.map((p) => escapeText(p.name)),
      0,
      Number($('[name=first]:checked')?.value || 0) % room.players.length,
    ),
  startOptions: () => ({ settings: { first: Number($('[name=first]:checked').value) } }),
  hint: '2～4 人，可添加 AI。有人达到 15 分后完成本轮，同分时买卡少者胜。',
  render,
})

import { $, choices, table } from '../../shared/table.js'
import { escapeText, playerBadge } from '../../shared/rooms/ui.js'
import { payment, canTake, differentCount } from './preview.js'

const rules = `<b>2～4 人 · 15 分触发终局</b><br>
<b>准备</b>　90 张发展卡分为三级（40、30、20 张），每级翻开 4 张。10 位贵族随机翻出人数加 1 位。2、3、4 人局每色宝石分别有 4、5、7 枚，黄金始终有 5 枚。<br><br>
最年轻的玩家先手，按座号循环。每回合从以下四项中选择一项。<br><br>
<b>拿不同色</b>　选 3 种不同的普通宝石，各拿 1 枚。只剩 1～2 种颜色时各拿 1 枚。<br>
<b>拿同色</b>　连点同色拿 2 枚，拿取前该色至少剩 4 枚。两种方式都不能拿黄金。<br><br>
<b>预留</b>　点明牌预留，或点左侧牌堆盲抽。若有黄金，额外拿 1 枚。最多预留 3 张，仅自己可买，不能丢弃，未购买不计分也不提供折扣。<br><br>
<b>购买</b>　点明牌或预留牌。上方是声望和永久折扣，下方是费用，深绿条表示买得起。每张已购卡让之后每次购买少付 1 枚对应颜色，折扣可叠加。默认优先使用同色筹码，也可以用黄金代付。支付后筹码回到公共库存。公开卡被拿走后从本级补牌，牌堆耗尽则留空。<br><br>
<b>回合结束</b>　宝石与黄金合计超过 10 枚时，自己选择退回多余筹码。贵族只看已购卡的折扣，达标必须接待 1 位，得 3 分，多位达标时自选。点玩家头像可查折扣和已购卡。<br><br>
<b>胜负</b>　有人在回合结束时达到 15 分，打完当前轮。总声望最高者胜，同分时买卡较少者胜，再同则共享胜利。`
const game = table('gems', rules)
const symbols = ['diamond', 'azure', 'jade', 'ruby', 'onyx', 'gold']
const colors = ['钻石', '蓝宝石', '祖母绿', '红宝石', '缟玛瑙', '黄金']
const tiers = ['Ⅰ', 'Ⅱ', 'Ⅲ']
const gem = (i) =>
  `<svg class="gem" role="img" aria-label="${colors[i]}" viewBox="-17 -17 34 34"><use href="./cover.svg#${symbols[i]}"/></svg>`
const cost = (amounts) =>
  amounts
    .map((n, i) =>
      n ? `<span class="unit color${i}" aria-label="${colors[i]}${n}枚">${gem(i)}${n}</span>` : '',
    )
    .join('')
const who = (room, i) => (room.me === i ? '你' : escapeText(room.players[i].name))
const count = (list, id) => list.filter((x) => x === id).length
const button = (action, label, disabled = false) =>
  `<button data-action="${action.join(',')}" class="primary" ${disabled ? 'disabled' : ''}>${label}</button>`
let current, expanded, cardId
let selected = [],
  substitutions = []
function reset() {
  cardId = null
  selected = []
  substitutions = []
}
function players(s, room) {
  return `<div class="players">${s.seats
    .map(
      (p, i) => `
 <button data-player="${i}" class="player ${s.turn === i ? 'active' : ''}" aria-expanded="${expanded === i}">
 ${playerBadge(room, i, '★' + p.points + (s.first === i ? ' 先手' : ''))}
 <span class="stock">${p.gems.map((n, k) => `<span>${gem(k)}${n}</span>`).join('')}</span></button>`,
    )
    .join('')}</div>`
}
function details(p) {
  return `<div class="details"><span>折扣　${cost(p.bonus) || '暂无'}</span>
 <span>已购 ${p.cards?.length || 0} 张 · 预留 ${p.held} 张 · 贵族 ${p.visits} 位</span>
 ${p.cards ? `<div class="collection">${p.cards.map((c) => `<span>${gem(c.color)}★${c.points}</span>`).join('')}</div>` : ''}</div>`
}
function patrons(s, room) {
  const pick = s.turn === room.me ? s.offers : null
  return `<div class="patrons">${s.patrons
    .map(
      (p, i) => `
 <button data-patron="${i}" class="patron ${p.owner >= 0 ? 'claimed' : ''}" ${pick?.includes(i) ? '' : 'disabled'}>
 <b>${p.owner < 0 ? '贵族 +3' : who(room, p.owner)}</b><span>${cost(p.need)}</span></button>`,
    )
    .join('')}</div>`
}
function jewel(c) {
  return `<span class="jewel t${c.tier}">${c.tier ? `<svg class="mount" viewBox="-20 -16 40 32"><use href="./cover.svg#mount${c.tier}"/></svg>` : ''}${gem(c.color)}</span>`
}
function card(c, p, active) {
  if (!c) return '<span class="empty">售罄</span>'
  const ready = !payment(p, c).missing
  return `<button class="tile color${c.color} ${ready ? 'ready' : ''}" data-card="${c.id}" aria-pressed="${cardId === c.id}" ${active ? '' : 'disabled'}>
 <span class="topline"><b>★${c.points}</b>${jewel(c)}</span>
 <span class="price">${cost(c.cost)}</span></button>`
}
function market(s, p, active) {
  return `<div class="market">${[2, 1, 0]
    .map(
      (t) => `
 <button class="deck" data-card="-${t + 1}" aria-label="盲抽${t + 1}级牌，剩余${s.left[t]}张" aria-pressed="${cardId === -t - 1}" ${active && p.held < 3 && s.left[t] ? '' : 'disabled'}>
 <b>${tiers[t]}</b><small>${s.left[t]}</small></button>
 ${s.market
   .slice(4 * t, 4 * t + 4)
   .map((c) => card(c, p, active))
   .join('')}`,
    )
    .join('')}</div>`
}
function wallet(s, me) {
  const p = s.seats[me]
  const returning = s.excess > 0
  return `<div class="wallet"><div><b>${returning ? '退还' : '拿取'}</b><span>公共</span><span>持有</span><span>折扣</span></div>
 ${p.gems
   .map((n, i) => {
     const enabled = me === s.turn && !s.offers && (returning ? n > 0 : i < 5 && s.supply[i] > 0)
     const picked = count(selected, i)
     return `<button data-token="${i}" aria-pressed="${!!picked}" ${enabled ? '' : 'disabled'}>
 ${gem(i)}<b>${s.supply[i]}</b><strong>${n}</strong><span>${i === 5 ? '万能' : p.bonus[i]}</span>${picked ? `<i>×${picked}</i>` : ''}</button>`
   })
   .join('')}</div>`
}
function trade(s) {
  const returning = !!s.excess
  const valid = returning ? selected.length === s.excess : canTake(s.supply, selected)
  const info =
    '选 ' +
    differentCount(s.supply) +
    ' 色' +
    (selected.length === 1 && s.supply[selected[0]] >= 4 ? ' 或再点同色' : '')
  return `<div class="confirm"><span>${returning ? '需退 ' + s.excess + ' 枚' : valid ? '已选' : info}${selected.map(gem).join('')}</span>
 ${selected.length ? '<button data-clear>重选</button>' : ''}
 ${button([returning ? 4 : 0, ...selected], returning ? '归还' : '拿取', !valid)}</div>`
}
function controls(s, room) {
  const p = s.seats[room.me]
  if (s.turn !== room.me)
    return '等待' + who(room, s.turn) + (s.excess ? '归还筹码' : s.offers ? '选择贵族' : '行动')
  if (s.offers) return '请点选一位高亮的贵族，获得 3 分'
  if (s.excess || selected.length) return trade(s)
  if (!cardId)
    return differentCount(s.supply) ? '点宝石拿取，点卡牌购买或预留' : '普通宝石已取完，请购买或预留卡牌'
  const reserve = button(
    [1, cardId],
    p.held === 3 ? '预留已满' : s.supply[5] ? '预留 + ' + gem(5) : '预留（无黄金）',
    p.held >= 3,
  )
  if (cardId < 0)
    return `<div class="confirm"><span>盲抽 ${tiers[-cardId - 1]} 级牌</span>${reserve}</div>`
  const c = [...s.market, ...(s.hand || [])].find((c) => c?.id === cardId)
  const { pay, missing } = payment(p, c)
  const reserved = s.hand?.some((c) => c.id === cardId)
  const options = pay
    .slice(0, 5)
    .map((n, i) =>
      n
        ? `<button data-gold="${i}" ${pay[5] + substitutions.length >= p.gems[5] || count(substitutions, i) >= n ? 'disabled' : ''}>${gem(i)}换${gem(5)}</button>`
        : '',
    )
    .join('')
  const gold =
    !missing && pay[5] < p.gems[5] && options
      ? `<div class="replace">${options}${substitutions.length ? '<button data-reset>还原</button>' : ''}</div>`
      : ''
  for (const i of substitutions) {
    pay[i]--
    pay[5]++
  }
  const bill = missing
    ? `折后所需 ${cost(c.cost.map((n, i) => Math.max(0, n - p.bonus[i])))} <b>缺 ${missing} 颗</b>`
    : cost(pay)
      ? '实付 ' + cost(pay)
      : '折扣已抵全部费用'
  return `<div class="bill">${bill}</div>${gold}<div class="confirm">${reserved ? '' : reserve}${button([2, cardId, ...substitutions], '购买 · ' + c.points + ' 分', !!missing)}</div>`
}

function render(s, me, finished, room) {
  if (
    current?.code !== room.code ||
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
          `<div class="room-seat">${playerBadge(room, i, '买卡 ' + (s.seats[i].cards?.length || 0) + ' 张 · 贵族 ' + s.seats[i].visits + ' 位')}<b>★ ${s.seats[i].points} 分</b></div>`,
      )
      .join('')
    $('.status').innerHTML = s.winners.map((i) => who(room, i)).join('、') + '获胜！'
    return
  }
  $('.board').innerHTML =
    players(s, room) +
    (expanded != null ? details(s.seats[expanded]) : '') +
    patrons(s, room) +
    market(s, p, active) +
    `<div class="reserved"><b>预留 ${p.held}/3</b>${(s.hand || []).map((c) => card(c, p, active)).join('') || '<small>点左侧牌堆盲抽，或选明牌预留</small>'}</div>` +
    wallet(s, me)
  $('.status').innerHTML = controls(s, room)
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
  else if (d.reset != null) substitutions = []
  else if (d.gold != null) substitutions.push(+d.gold)
  else if (d.card != null) {
    const same = cardId === +d.card
    reset()
    if (!same) cardId = +d.card
  } else if (d.token != null) {
    const x = +d.token
    cardId = null
    substitutions = []
    if (s.excess) {
      if (selected.length < s.excess && count(selected, x) < s.seats[current.me].gems[x])
        selected.push(x)
    } else if (selected.length === 1 && selected[0] === x && s.supply[x] >= 4) selected.push(x)
    else if (selected.includes(x)) selected = selected.filter((i) => i !== x)
    else if (canTake(s.supply, selected)) selected = [x]
    else selected.push(x)
  } else return
  render(s, current.me, current.finished, current)
  if (d.card != null || d.token != null || d.gold != null)
    $('.status').scrollIntoView({ block: 'nearest' })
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

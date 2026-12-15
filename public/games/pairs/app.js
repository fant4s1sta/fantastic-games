import { $, table, onlineScores } from '../../shared/table.js'
import { initial, flip, hide } from './engine.js'
import { faces } from './faces.js'

const rules =
  '每次翻两张，找出相同的图案。单人挑战比拼最少步数。双人轮流翻牌，配对成功得 1 分并继续，翻错交换回合。全部配完，得分高者获胜。'
let game, timer, room
const { store, setup, open, act } = table('pairs', rules, (saved, mode) => {
  clearTimeout(timer)
  room = null
  game = saved ?? initial(mode)
  draw()
})

function draw() {
  const { mode, deck, revealed, matched, moves, score, turn } = game
  const end = matched.length === deck.length
  const single = mode === 'single'
  const online = !!room
  const blocked = online && (room.me !== turn || room.finished)
  const name = (i) => (online ? (i === room.me ? '你' : room.players[i].name) : '玩家 ' + (i + 1))
  if (!online) store.put('save', end ? null : game)
  const best = Math.min(store.get('best', Infinity), end && single ? moves : Infinity)
  if (end && single) store.put('best', best)
  $('.score').innerHTML = single
    ? `<div class="active">已配对 ${matched.length / 2} / ${faces.length}</div><div>最佳 ${best === Infinity ? '—' : best + ' 步'}</div>`
    : online
      ? onlineScores(
          room,
          turn,
          score.map((n) => n + ' 分'),
        )
      : score
          .map((n, i) => `<div class="${turn === i ? 'active' : ''}">${name(i)}　${n} 分</div>`)
          .join('')
  $('.board').innerHTML = deck
    .map((id, i) => {
      const face = matched.includes(i) || revealed.includes(i)
      return `<button data-index="${i}" class="${matched.includes(i) ? 'matched' : ''}" aria-label="${face ? faces[id].name : '翻开第 ' + (i + 1) + ' 张'}" ${face || blocked || revealed.length === 2 ? 'disabled' : ''}>${face ? '<img src="' + faces[id].src + '" alt="">' : ''}</button>`
    })
    .join('')
  let message = single ? '已翻 ' + moves + ' 步' : '轮到' + name(turn) + '翻牌'
  if (end)
    message = single
      ? '全部配对成功！共用 ' + moves + ' 步'
      : score[0] === score[1]
        ? '平局！'
        : name(score[0] > score[1] ? 0 : 1) + ' 获胜！'
  $('.status').textContent = revealed.length === 2 ? '未配对，稍后盖回' : message
  if (online) return
  $('.controls').innerHTML =
    `<button id="again" class="primary">${end ? '再来一局' : '重新开局'}</button><a href="/">返回大厅</a>`
  $('#again').onclick = setup
  if (revealed.length === 2)
    timer = setTimeout(() => {
      game = hide(game)
      draw()
    }, 850)
}
$('.board').onclick = (e) => {
  const button = e.target.closest('button')
  if (!button || button.disabled) return
  if (room) return act(Number(button.dataset.index))
  game = flip(game, Number(button.dataset.index))
  draw()
}
open({
  hint: '两人对战 · 房主先翻，配对成功继续翻牌。',
  pause() {
    clearTimeout(timer)
  },
  render(state, _me, _over, next) {
    game = state
    room = next
    draw()
  },
})

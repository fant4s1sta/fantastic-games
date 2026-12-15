import { $, table, onlineScores } from './table.js'

export function mountBoard(id, engine) {
  const { size } = engine
  const reversi = id === 'reversi'
  let history, mode, timer
  const { store, setup, open, act } = table(id, engine.rules, (saved, selected) => {
    clearTimeout(timer)
    mode = saved?.mode ?? selected
    history = saved?.history ?? [{ turn: 1, board: engine.initial() }]
    draw()
  })
  const board = $('.board')
  board.style.setProperty('--n', size)
  const aiTurn = (state) => state.turn === 2 && mode === 'single'
  function localName(p) {
    if (mode === 'single') return p === 1 ? '你' : 'AI'
    return p === 1 ? '黑方' : '白方'
  }

  function play(at) {
    const state = history.at(-1)
    if (!state.turn) return
    const next = engine.move(state.board, at, state.turn)
    if (!next) return
    history.push({ ...next, last: at })
    draw()
  }
  function undo() {
    clearTimeout(timer)
    do {
      history.pop()
    } while (history.length > 1 && aiTurn(history.at(-1)))
    draw()
  }
  board.onclick = (e) => {
    const target = e.target.closest('[data-at]')
    if (!target || aiTurn(history.at(-1))) return
    if (target.disabled) return
    if (mode === 'online') act(Number(target.dataset.at))
    else play(Number(target.dataset.at))
  }
  function draw(room) {
    const state = history.at(-1)
    const { turn, winner, last } = state
    const online = !!room
    const name = (p) => (online ? (p === room.me + 1 ? '你' : room.players[p - 1].name) : localName(p))
    const blocked = online && (room.me + 1 !== turn || room.finished)
    if (!online) store.put('save', turn ? { mode, history } : null)
    const legal = new Set(turn ? engine.legal(state.board, turn) : [])
    board.innerHTML = state.board
      .map((stone, i) => {
        const marker = state.winning?.includes(i) ? 'win' : i === last ? 'last' : ''
        const label = Math.floor(i / size) + 1 + ' 行 ' + ((i % size) + 1) + ' 列'
        return `<button data-at="${i}" aria-label="${label}" ${legal.has(i) && !aiTurn(state) && !blocked ? '' : 'disabled'} class="${marker}">${stone ? `<i class="stone s${stone}"></i>` : reversi && legal.has(i) ? '<i class="hint"></i>' : ''}</button>`
      })
      .join('')
    const stone = (p) => `<i class="stone s${p}" aria-label="${p === 1 ? '黑棋' : '白棋'}"></i>`
    const counts = [1, 2].map((p) => state.board.filter((x) => x === p).length)
    $('.score').innerHTML = online
      ? onlineScores(
          room,
          turn - 1,
          counts.map((n, i) => stone(i + 1) + n + ' 子'),
        )
      : counts
          .map(
            (n, i) =>
              `<div class="${turn === i + 1 ? 'active' : ''}">${stone(i + 1)}${name(i + 1)} <b>${n}</b></div>`,
          )
          .join('')
    let text = turn
      ? aiTurn(state)
        ? 'AI 思考中…'
        : name(turn) + '落子'
      : winner
        ? name(winner) + '获胜！'
        : '平局！'
    if (state.pass) text = name(3 - turn) + '无棋可下，' + text
    $('.status').textContent =
      online && turn && !state.pass ? (blocked ? '等待 ' + name(turn) + ' 落子' : '轮到你落子') : text
    if (online) return
    $('.controls').innerHTML =
      `<button id="again" class="primary">${turn ? '重新开局' : '再来一局'}</button>${turn ? '<button id="undo" ' + (history.length === 1 ? 'disabled' : '') + '>悔棋</button>' : '<a href="/">返回大厅</a>'}`
    $('#again').onclick = setup
    if (turn) $('#undo').onclick = undo
    if (aiTurn(state)) timer = setTimeout(() => play(engine.choose(state.board, turn)), 500)
  }
  open({
    hint: '两人对战 · 房主执黑先行，联机对局不可悔棋。',
    pause() {
      clearTimeout(timer)
    },
    render(state, _me, _over, room) {
      mode = 'online'
      history = [state]
      draw(room)
    },
  })
}

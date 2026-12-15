export const size = 8
export const rules =
  '黑方先手。落在圆点处，用新棋子和已有棋子在横、竖或斜线上夹住对方棋子，夹住的棋子都会翻色。无合法落点自动让手，双方都无棋可下时，棋子多的一方获胜。'
export function initial() {
  const board = Array(64).fill(0)
  board[27] = board[36] = 2
  board[28] = board[35] = 1
  return board
}
const directions = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
]
function captures(board, at, stone) {
  if (board[at] !== 0) return []
  const caught = []
  for (const [dr, dc] of directions) {
    let r = Math.floor(at / 8) + dr,
      c = (at % 8) + dc
    const ray = []
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const p = r * 8 + c
      if (board[p] !== 3 - stone) {
        if (board[p] === stone) caught.push(...ray)
        break
      }
      ray.push(p)
      r += dr
      c += dc
    }
  }
  return caught
}
export function legal(board, stone) {
  const spots = []
  for (let at = 0; at < 64; at++) if (captures(board, at, stone).length) spots.push(at)
  return spots
}
export function move(board, at, stone) {
  const caught = captures(board, at, stone)
  if (!caught.length) return null
  const next = board.slice()
  for (const i of [...caught, at]) next[i] = stone
  if (legal(next, 3 - stone).length) return { board: next, turn: 3 - stone }
  if (legal(next, stone).length) return { board: next, turn: stone, pass: true }
  const margin = next.reduce((sum, x) => sum + (x === 1 ? 1 : x === 2 ? -1 : 0), 0)
  return { board: next, turn: 0, winner: margin > 0 ? 1 : margin < 0 ? 2 : 0 }
}

// Corners cannot be recaptured. Avoid giving the opponent an easy corner.
const weight = [
  100, -22, 15, 6, 6, 15, -22, 100, -22, -38, -3, -3, -3, -3, -38, -22, 15, -3, 6, 2, 2, 6, -3, 15, 6,
  -3, 2, 1, 1, 2, -3, 6,
]
function evaluate(state, player, depth) {
  const { board, turn, winner } = state
  if (!turn) return winner === 0 ? 0 : winner === player ? 10000 : -10000
  if (!depth) {
    const mobility = legal(board, player).length - legal(board, 3 - player).length
    return (
      4 * mobility +
      board.reduce((sum, x, i) => sum + (x === player ? 1 : x ? -1 : 0) * weight[Math.min(i, 63 - i)], 0)
    )
  }
  const values = legal(board, turn).map((i) => evaluate(move(board, i, turn), player, depth - 1))
  return turn === player ? Math.max(...values) : Math.min(...values)
}
export function choose(board, stone) {
  let best,
    score = -Infinity
  for (const at of legal(board, stone)) {
    const state = move(board, at, stone)
    const value = evaluate(state, stone, board.filter((x) => !x).length <= 5 ? 4 : 1)
    if (value > score) {
      score = value
      best = at
    }
  }
  return best
}

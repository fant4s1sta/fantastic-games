export const size = 15
export const rules =
  '黑方先手。双方轮流在空交叉点落子，横、竖或斜向连续五子及以上即获胜。自由规则，无禁手，棋盘下满仍未分出胜负则和棋。'
const directions = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
]
export const initial = () => Array(size * size).fill(0)
export function legal(board) {
  return board.flatMap((piece, i) => (piece ? [] : [i]))
}

function line(board, at, stone, [dr, dc]) {
  const cells = [at]
  let open = 0
  for (const sign of [-1, 1]) {
    let row = Math.floor(at / size) + sign * dr
    let col = (at % size) + sign * dc
    while (row >= 0 && col >= 0 && row < size && col < size) {
      const i = row * size + col
      if (board[i] !== stone) {
        if (!board[i]) open++
        break
      }
      cells.push(i)
      row += sign * dr
      col += sign * dc
    }
  }
  return { cells, open }
}

export function move(board, at, stone) {
  if (board[at] !== 0) return null
  const next = board.slice()
  next[at] = stone
  for (const dir of directions) {
    const { cells } = line(next, at, stone, dir)
    if (cells.length >= 5) return { board: next, turn: 0, winner: stone, winning: cells }
  }
  return { board: next, turn: next.includes(0) ? 3 - stone : 0, winner: 0 }
}

// Evaluate attacks and blocks separately so forced wins take priority over defense.
function strength(board, at, stone) {
  let value = 0
  for (const dir of directions) {
    const { cells, open } = line(board, at, stone, dir)
    if (cells.length >= 5) return 1e7
    if (open > 0) value += [0, 1, 12, 160, 3000][cells.length] * (open === 2 ? 8 : 1)
  }
  return value
}
export function choose(board, stone) {
  let best,
    score = -Infinity
  for (const at of legal(board)) {
    const distance = Math.abs(Math.floor(at / size) - 7) + Math.abs((at % size) - 7)
    const value = strength(board, at, stone) + 0.93 * strength(board, at, 3 - stone) - distance
    if (value > score) {
      score = value
      best = at
    }
  }
  return best
}

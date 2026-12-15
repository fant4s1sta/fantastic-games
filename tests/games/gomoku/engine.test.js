import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initial, choose, move } from '../../../public/games/gomoku/engine.js'

test('五子棋四个方向都能连五，边界两端不能相连', () => {
  for (const stride of [1, 15, 14, 16]) {
    let board = initial()
    for (let i = 0; i < 4; i++) board[40 + stride * i] = 2
    const result = move(board, 40 + stride * 4, 2)
    assert.equal(result.winner, 2)
    assert.equal(result.turn, 0)
    assert.equal(result.winning.length, 5)
  }
  const board = initial()
  board.fill(1, 12, 16)
  assert.equal(move(board, 16, 1).turn, 2)
  assert.equal(move(board, 15, 1), null)
})
test('五子棋 AI 优先获胜，其次封堵四连', () => {
  const board = initial()
  board.fill(1, 0, 4)
  assert.equal(choose(board, 2), 4)
  board.fill(2, 15, 19)
  assert.equal(choose(board, 2), 19)
})

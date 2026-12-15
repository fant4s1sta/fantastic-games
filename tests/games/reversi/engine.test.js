import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initial, choose, move, legal } from '../../../public/games/reversi/engine.js'

test('黑白棋开局合法落点与翻子', () => {
  const board = initial()
  assert.deepEqual(legal(board, 1), [19, 26, 37, 44])
  assert.equal(move(board, 0, 1), null)
  assert.equal(move(board, 19, 1).board[27], 1)
  assert.equal(board[27], 2)
})
test('黑白棋无棋可下时自动让手，全部翻色时结算', () => {
  const board = Array(64).fill(1)
  board[0] = board[56] = 0
  board[1] = board[57] = 2
  const first = move(board, 0, 1)
  assert.equal(first.pass, true)
  assert.equal(first.turn, 1)
  const end = move(first.board, 56, 1)
  assert.equal(end.turn, 0)
  assert.equal(end.winner, 1)
})
test('黑白棋双方 AI 可合法完赛', () => {
  let state = { board: initial(), turn: 1 }
  for (let i = 0; state.turn && i < 60; i++) {
    state = move(state.board, choose(state.board, state.turn), state.turn)
    assert.ok(state)
  }
  assert.equal(state.turn, 0)
})

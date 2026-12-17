import { test } from 'node:test'
import assert from 'node:assert/strict'
import { movesSince, steps } from '../../../public/games/athletics/motion.js'

test('逐格经过两个弯道、后退、返回起点和冲线', () => {
  const route = (from, to) => steps([{ id: 3, from, to }]).map(([m]) => m.pos)
  assert.deepEqual(route(10, 16), [11, 12, 13, 14, 15, 16])
  assert.deepEqual(route(16, 12), [15, 14, 13, 12])
  assert.deepEqual(route(3, 0), [2, 1, 0])
  assert.deepEqual(route(28, 30), [29, 30])
  assert.deepEqual(route(4, 4), [])
})

test('换位的两枚棋子在同一步相向移动', () => {
  const batch = [
    { id: 12, from: 2, to: 5 },
    { id: 8, from: 5, to: 2 },
  ]
  assert.deepEqual(
    steps(batch).map((row) => row.map((m) => m.pos)),
    [
      [3, 4],
      [4, 3],
      [5, 2],
    ],
  )
})

test('重复推送不重播，漏掉更新时先补到本次连锁移动的起点', () => {
  const field = {
    querySelectorAll: () => [{ dataset: { do: 'info:12' }, parentElement: { dataset: { pos: '10' } } }],
  }
  const moves = [[{ id: 12, from: 12, to: 16 }], [{ id: 12, from: 16, to: 12 }]]
  const state = { actionNo: 8, moves, racers: [{ id: 12, pos: 12 }] }
  assert.deepEqual(movesSince(field, state, 8), [])
  assert.deepEqual(movesSince(field, state, 7), moves)
  assert.deepEqual(movesSince(field, state, 6), [[{ id: 12, from: 10, to: 12 }], ...moves])
})

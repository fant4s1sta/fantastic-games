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

test('跌倒在对应落点播放，两名选手一起跌倒后再触发下一段移动', () => {
  const moves = [
    [
      { id: 30, from: 4, to: 5 },
      { id: 34, from: 4, to: 5 },
    ],
    [{ id: 30, from: 5, to: 6 }],
  ]
  const poses = [
    { id: 30, down: true, after: 1 },
    { id: 34, down: true, after: 1 },
  ]
  const state = { actionNo: 12, moves, poses }
  assert.deepEqual(movesSince(null, state, 11, true), [moves[0], poses, moves[1]])
  assert.deepEqual(movesSince(null, state, 11, false), moves)
  assert.deepEqual(movesSince(null, state, 12, true), [])
})

test('起身无需位移，同回合再次跌倒仍按顺序播放', () => {
  const rise = { id: 12, down: false, after: 0 }
  const fall = { id: 12, down: true, after: 0 }
  const state = { actionNo: 7, moves: [], poses: [rise, fall] }
  assert.deepEqual(movesSince(null, state, 6, true), [[rise], [fall]])
})

test('旧联机快照可按姿态变化补播跌倒，原始移动记录保持不变', () => {
  const field = {
    querySelectorAll: () => [
      {
        dataset: { do: 'info:3' },
        classList: { contains: () => false },
        parentElement: { dataset: { pos: '4' } },
      },
    ],
  }
  const state = {
    actionNo: 3,
    moves: [[{ id: 3, from: 4, to: 5 }]],
    racers: [{ id: 3, pos: 5, down: true }],
  }
  assert.deepEqual(movesSince(field, state, 2, true), [
    state.moves[0],
    [{ id: 3, down: true, after: 1 }],
  ])
  assert.equal(state.moves.length, 1)
})

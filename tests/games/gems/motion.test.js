import test from 'node:test'
import assert from 'node:assert/strict'
import { transfers } from '../../../public/games/gems/motion.js'

const card = { id: 7, color: 2 }
function snapshot(player = {}) {
  return {
    turn: 0,
    seats: [{ gems: [1, 0, 0, 0, 1, 0], held: 0, cards: null, ...player }],
    market: [card],
    left: [36, 26, 16],
  }
}

test('璀璨宝石 · 动画只统计实际拿到的宝石，双取播放两次', () => {
  const before = snapshot()
  assert.deepEqual(transfers(before, snapshot()), [])
  assert.deepEqual(transfers(before, snapshot({ gems: [0, 0, 0, 0, 1, 0] })), [])
  assert.deepEqual(transfers(before, snapshot({ gems: [3, 0, 0, 0, 1, 0] })), [
    { token: 0 },
    { token: 0 },
  ])
})

test('璀璨宝石 · 预留明牌和盲抽分别从牌面和牌堆出发', () => {
  const after = snapshot({ held: 1, gems: [1, 0, 0, 0, 1, 1] })
  after.left[0]--
  assert.deepEqual(transfers(snapshot(), after), [{ token: 5 }, { card: -1 }])
  after.market[0] = { id: 13 }
  assert.deepEqual(transfers(snapshot(), after), [{ token: 5 }, { card: 7 }])
  after.market[0] = null
  assert.deepEqual(transfers(snapshot(), after), [{ token: 5 }, { card: 7 }])
})

test('璀璨宝石 · 买牌飞向对应颜色的宝石卡栏，不重复播放旧卡', () => {
  const before = snapshot({ held: 1, cards: [{ id: 1 }] })
  const after = snapshot({ cards: [{ id: 1 }, card] })
  assert.deepEqual(transfers(before, after), [{ card: 7, bonus: 2 }])
  assert.deepEqual(transfers(after, after), [])
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { payment, canTake } from '../../../public/games/gems/preview.js'

test('璀璨宝石 · 先算折扣，用同色宝石后再用黄金', () => {
  const player = { gems: [1, 1, 0, 2, 0, 1], bonus: [2, 0, 3, 0, 1] }
  assert.deepEqual(payment(player, { cost: [3, 2, 1, 0, 0] }), { pay: [1, 1, 0, 0, 0, 1], missing: 0 })
  assert.deepEqual(payment(player, { cost: [0, 2, 0, 3, 3] }), { pay: [0, 1, 0, 2, 0, 1], missing: 3 })
  assert.deepEqual(payment(player, { cost: [2, 0, 2, 0, 1] }), { pay: [0, 0, 0, 0, 0, 0], missing: 0 })
})

test('璀璨宝石 · 代付可重复替换同色，保留自动补缺的黄金并支持还原', () => {
  const player = { gems: [0, 3, 0, 1, 0, 4], bonus: [1, 0, 0, 0, 0] }
  const card = { cost: [2, 3, 0, 1, 0] }
  const original = { pay: [0, 3, 0, 1, 0, 1], missing: 0 }
  assert.deepEqual(payment(player, card), original)
  assert.deepEqual(payment(player, card, [1, 1, 3]), { pay: [0, 1, 0, 0, 0, 4], missing: 0 })
  assert.deepEqual(payment(player, card, []), original)
})

test('璀璨宝石 · 取筹码预览检查库存、颜色数及同色门槛', () => {
  const supply = [0, 4, 3, 1, 0, 5]
  assert.equal(canTake(supply, [1, 2, 3]), true)
  assert.equal(canTake(supply, [1, 1]), true)
  for (const ids of [[], [1], [1, 2], [2, 2], [1, 1, 2], [0, 2, 3], [1, 2, 5], [5, 5]]) {
    assert.equal(canTake(supply, ids), false)
  }
  assert.equal(canTake([0, 1, 0, 2, 0, 5], [1, 3]), true)
  assert.equal(canTake([0, 0, 0, 2, 0, 5], [3]), true)
})

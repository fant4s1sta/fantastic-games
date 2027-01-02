import test from 'node:test'
import assert from 'node:assert/strict'
import { heads, cost, target } from '../../../public/games/bulls/preview.js'

test('牛头王 · 预览按行尾的最小正差接牌，满行也不能跳过', () => {
  const rows = [[5, 20], [15], [34, 35, 36, 39, 41], [64]]
  assert.equal(target(rows, 14), -1)
  assert.equal(target(rows, 18), 1)
  assert.equal(target(rows, 40), 0)
  assert.equal(target(rows, 42), 2)
})

test('牛头王 · 牌面与整行罚分', () => {
  assert.deepEqual([104, 15, 100, 99, 55].map(heads), [1, 2, 3, 5, 7])
  assert.equal(cost([10, 11, 15, 16, 20]), 14)
})

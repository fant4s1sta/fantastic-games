import { test } from 'node:test'
import assert from 'node:assert/strict'
import { visibleFaces } from '../../../public/games/athletics/die.js'

test('落地时朝上的骰面与每种掷骰结果一致', () => {
  for (let value = 1; value <= 6; value++) {
    const top = visibleFaces(value, 0).at(-1)
    assert.equal(top.value, value)
    assert.ok(top.normal[2] > 0.85)
  }
})

test('翻滚中只显示相邻的三个面，面法线保持正交', () => {
  for (let value = 1; value <= 6; value++) {
    for (let spin = -0.12; spin < 11; spin += 0.2) {
      const faces = visibleFaces(value, spin)
      const pairs = faces.map(({ value }) => Math.min(value, 7 - value))
      assert.deepEqual(pairs.sort(), [1, 2, 3])
      for (const { normal, u, v } of faces) {
        assert.ok(normal[2] >= 0)
        assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-10)
        for (const axis of [u, v]) {
          const dot = normal.reduce((sum, n, i) => sum + n * axis[i], 0)
          assert.ok(Math.abs(dot) < 1e-10)
        }
      }
    }
  }
})

test('桌面视角下骰子落地后的上表面与棋盘同为 45 度且点数正确', () => {
  for (let value = 1; value <= 6; value++) {
    const top = visibleFaces(value, 0, Math.PI / 4).at(-1)
    assert.equal(top.value, value)
    assert.ok(Math.abs(top.normal[2] - Math.SQRT1_2) < 1e-10)
  }
})

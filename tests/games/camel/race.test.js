import test from 'node:test'
import assert from 'node:assert/strict'
import { distance, positions, route } from '../../../public/games/camel/race.js'

function state(stacks, last) {
  const track = Array(18).fill(null)
  Object.assign(track, stacks)
  return { turn: last ? 1 : 0, seats: [{}, {}, {}], track, last }
}

test('跟拍镜头可跨过起点，越线后有单独位置', () => {
  assert.equal(distance(16, 1), -1)
  assert.equal(distance(1, 16), 1)
  assert.equal(distance(16, 0, 17), -1)
  assert.equal(distance(1, 17, 17), 1)
  assert.equal(distance(16.5, 17, 17), -0.5)
  assert.equal(distance(0.5, 0, 17), 0.5)
})

test('叠驼从下往上，同一叠大小一致，七只时仍能看到最上面的头', () => {
  for (let count = 1; count <= 7; count++) {
    const stack = Array.from({ length: count }, (_, i) => i)
    const poses = positions(state({ 7: stack }).track)
    assert.equal(poses.length, count)
    for (const [i, p] of poses.entries()) {
      assert.equal(p.x, 7)
      assert.equal(p.scale, poses[0].scale)
      assert.ok(p.y > 155 * p.scale)
      if (i) assert.ok(p.y < poses[i - 1].y)
    }
  }
})

test('只带走目标和上方骑手，保留嘘声退回原位之前的落点', () => {
  const from = state({ 4: [0, 1, 2] })
  const to = state({ 4: [1, 2, 0] }, { op: 0, target: 1, value: 1, hit: -1 })
  const move = route(from, to)
  assert.deepEqual(move.group, [1, 2])
  assert.equal(move.landing, 5)
  assert.equal(move.end.x, 4)
  assert.equal(move.after[0].level, 2)
})

test('灰骰逆行、加油与提前越线都按实际方向跟拍', () => {
  const from = state({ 3: [5, 2], 8: [6] })
  const to = state({ 1: [5, 2], 8: [6] }, { op: 0, target: 5, value: 1, hit: 1 })
  assert.equal(route(from, to).landing, 2)
  assert.equal(route(from, to).dir, -1)
  const reverse = state({ 0: [5, 2], 8: [6] }, { op: 0, target: 5, value: 3, hit: 0 })
  assert.equal(route(from, reverse).end.x, 0)
  const finish = state({ 17: [1] }, { op: 0, target: 1, value: 3, hit: 0 })
  assert.equal(route(state({ 16: [1] }), finish).end.x, 17)
})

test('重连、跳过多次移动及非掷骰事件不补播动画', () => {
  const from = state({ 4: [0], 5: [1] })
  const to = state({ 5: [0], 6: [1] }, { op: 0, target: 0, value: 1, hit: 0 })
  assert.equal(route(null, to), null)
  assert.equal(route(from, to), null)
  assert.equal(route(from, state({ 4: [0], 5: [1] }, { op: 1 })), null)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {
  slots,
  point,
  feet,
  positions,
  width,
  height,
  lane,
  heading,
} from '../../../public/games/camel/track.js'
import { route, travel } from '../../../public/games/camel/race.js'

function state(stacks, last) {
  const track = Array(18).fill(null)
  Object.assign(track, stacks)
  return { turn: last ? 1 : 0, seats: [{}, {}, {}], track, last }
}

test('顺时针绕行一周，前排更大，两种越线均有独立位置', () => {
  assert.ok(point(1).x < point(16).x)
  assert.ok(point(9).x > point(8).x)
  assert.ok(point(1).y > point(8).y)
  assert.ok(Math.abs(point(16.5).x - point(0.5).x) < 1e-6)
  assert.ok(feet(lane(17)).x < point(0.5).x)
  assert.ok(feet(lane(0)).x > point(0.5).x)
  const layout = positions(state({ 1: [0], 8: [1] }).track)
  assert.ok(layout[0].scale > layout[1].scale)
})

test('朝向沿整圈切线连续变化，黑白驼始终面向反向', () => {
  let previous = heading(0.5, 0)
  for (let i = 1; i <= 320; i++) {
    const space = 0.5 + i / 20
    const { side, toward } = heading(space, 0)
    assert.ok(Math.abs(Math.hypot(side, toward) - 1) < 1e-9)
    assert.ok(Math.hypot(side - previous.side, toward - previous.toward) < 0.03)
    const a = point(space - 0.001)
    const b = point(space + 0.001)
    const dx = b.x - a.x
    const dy = b.y - a.y
    assert.ok(Math.abs(dx * toward * 211 - dy * side * 380) < 1e-5)
    assert.ok(dx * side + dy * toward > 0)
    for (const c of [5, 6]) assert.deepEqual(heading(space, c), { side: -side, toward: -toward })
    previous = { side, toward }
  }
})

function checkVisible(track) {
  const layout = positions(track)
  assert.equal(layout.length, 7)
  for (const [i, p] of layout.entries()) {
    assert.ok(p.scale >= 0.32)
    assert.ok(p.x >= 98 * p.scale && p.x + 98 * p.scale <= width)
    assert.ok(p.y >= 158 * p.scale && p.y < height)
    for (const q of layout.slice(0, i)) {
      if (q.space === p.space) {
        assert.equal(q.scale, p.scale)
        assert.ok(p.y < q.y)
      } else {
        const [back, front] = p.y < q.y ? [p, q] : [q, p]
        assert.ok(
          Math.abs(p.x - q.x) >= 91 * (p.scale + q.scale) || front.y - back.y >= 155 * front.scale,
        )
      }
    }
  }
}

test('七只同格、占满弯道及双向冲线都在画面内，前后组不相互遮挡', () => {
  for (const x of slots) checkVisible(state({ [x]: [0, 1, 2, 3, 4, 5, 6] }).track)
  for (const stacks of [
    { 4: [0, 1, 2], 5: [3, 4, 5], 6: [6] },
    { 11: [0], 12: [1, 2, 3], 13: [4, 5, 6] },
    { 1: [0], 2: [1], 3: [2], 4: [3], 5: [4], 6: [5], 7: [6] },
    { 1: [0], 2: [1], 3: [2], 4: [3], 17: [4, 5, 6] },
    { 0: [0], 1: [1], 2: [2], 3: [3], 14: [4], 15: [5], 16: [6] },
  ])
    checkVisible(state(stacks).track)
})

test('绕过弯道时沿赛道圆弧跑动，落点和最终位置一致', () => {
  const move = route(state({ 3: [0] }), state({ 6: [0] }, { op: 0, target: 0, value: 3, hit: 0 }))
  const mid = travel(move, 0.5)
  assert.ok(mid.x < Math.min(move.start.x, move.end.x))
  assert.equal(travel(move, 1).x, move.end.x)
  assert.equal(travel(move, 1).y, move.end.y)
})

test('只带走目标和上方骑手，保留嘘声退回原位之前的落点', () => {
  const from = state({ 4: [0, 1, 2] })
  const to = state({ 4: [1, 2, 0] }, { op: 0, target: 1, value: 1, hit: -1 })
  const move = route(from, to)
  assert.deepEqual(move.group, [1, 2])
  assert.equal(move.landing, 5)
  assert.equal(move.end.space, 4)
  assert.equal(travel(move, 0.68).x, feet(5).x)
  assert.equal(travel(move, 1).x, move.end.x)
  assert.equal(move.after[0].level, 2)
})

test('灰骰逆行、加油与提前越线都沿实际方向移动', () => {
  const from = state({ 3: [5, 2], 8: [6] })
  const to = state({ 1: [5, 2], 8: [6] }, { op: 0, target: 5, value: 1, hit: 1 })
  assert.equal(route(from, to).landing, 2)
  assert.equal(route(from, to).dir, -1)
  const reverse = state({ 0: [5, 2], 8: [6] }, { op: 0, target: 5, value: 3, hit: 0 })
  assert.equal(route(from, reverse).end.space, 0)
  const finish = state({ 17: [1] }, { op: 0, target: 1, value: 3, hit: 0 })
  assert.equal(route(state({ 16: [1] }), finish).end.space, 17)
})

test('重连、跳过多次移动及非掷骰事件不补播动画', () => {
  const from = state({ 4: [0], 5: [1] })
  const to = state({ 5: [0], 6: [1] }, { op: 0, target: 0, value: 1, hit: 0 })
  assert.equal(route(null, to), null)
  assert.equal(route(from, to), null)
  assert.equal(route(from, state({ 4: [0], 5: [1] }, { op: 1 })), null)
})

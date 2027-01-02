import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../../../public/games/athletics/game.js'
import { cards } from '../../../public/games/athletics/cards.js'
import { existsSync } from 'node:fs'

function setup(ids, pos) {
  const g = new Game(
    ids.map((n) => '玩家' + n),
    {},
    44,
  )
  g.racers = ids.map((id, i) => ({
    id,
    p: i,
    skill: id,
    pos: pos[i],
    down: false,
    done: false,
    played: 0,
  }))
  g.active = g.racers[0]
  g.out = []
  g.order = []
  g.chain = new Set()
  g.reactions = new Set()
  g.effects = 0
  g.round = 1
  return g
}
function run(gen, answer = (q) => q.ai) {
  let it = gen.next(),
    n = 0
  while (!it.done) {
    assert.ok(n++ < 60)
    it = gen.next(answer(it.value))
  }
}
test('36 张图鉴都有对应原图', () => {
  assert.equal(cards.length, 37)
  for (const c of cards.slice(1))
    assert.ok(existsSync('public/shared/assets/characters/' + c.name + '.png'))
})
test('香蕉、浪漫家和蹭蹭怪的连锁', () => {
  const g = setup([29, 30, 3], [3, 4, 5])
  run(g.move(g.active, 5))
  assert.deepEqual(
    g.racers.map((r) => r.pos),
    [10, 6, 5],
  )
  assert.equal(g.active.down, true)
})
test('尺蠖截走 1 点，起哄者前进，船长获得下回合', () => {
  const g = setup([7, 19, 16, 32], [1, 4, 8, 11])
  g.die = () => 1
  run(g.turn(g.active))
  assert.deepEqual(
    g.racers.map((r) => r.pos),
    [1, 5, 10, 11],
  )
  assert.equal(g.next.id, 32)
})
test('较真怪限制额外移动，冲线后技能失效', () => {
  const g = setup([14, 33, 7], [29, 29, 20])
  run(g.move(g.active, 2))
  assert.equal(g.active.pos, 29)
  run(g.move(g.find(33), 3))
  run(g.move(g.active, 2))
  assert.deepEqual(g.order, [33, 14])
  assert.deepEqual(
    g.players.map((p) => p.score),
    [1, 3, 0],
  )
})
test('互相触发的跟随只结算一轮', () => {
  const g = setup([30, 34, 31], [0, 0, 0])
  run(g.trigger(g.find(31)))
  assert.deepEqual(
    g.racers.map((r) => r.pos),
    [2, 2, 0],
  )
})
test('预测自己夺冠可包揽前两名', () => {
  const g = setup([25, 19, 30], [29, 0, 1])
  g.active.prediction = 25
  run(g.move(g.active, 2))
  assert.deepEqual(g.order, [25, 25])
  assert.equal(g.players[0].score, 4)
})
test('两条赛道的每个落点都按图结算，箭头方向随上下排变化', () => {
  for (const round of [1, 2, 3, 4]) {
    for (let pos = 1; pos < 30; pos++) {
      const g = setup([13, 14, 33], [pos - 1, 0, 0])
      g.round = round
      run(g.move(g.active, 1))
      const tile = round % 2 === 0 ? pos : 0
      const destinations = { 7: 10, 11: 12, 16: 12, 23: 25, 24: 22 }
      assert.equal(g.active.pos, destinations[tile] ?? pos)
      assert.equal(g.active.down, [5, 17, 26].includes(tile))
      assert.equal(g.players[0].score, [1, 13].includes(tile) ? 1 : 0)
    }
  }
})

test('旧单机存档按原赛道重放，续玩部分使用新赛道', () => {
  // The last two rolls on the old board land on 2 (advance three) and 6 (trip).
  const save = {
    names: ['a', 'b', 'c'],
    seed: 2,
    // prettier-ignore
    actions: [
      [0,[35]],[1,[12]],[2,[21]],[2,0],[0,0],[1,35],[2,0],[0,0],[1,21],[2,0],[0,0],[1,0],
      [2,0],[0,0],[1,35],[2,0],[0,0],[1,0],[2,0],[0,0],[1,21],[2,0],[0,0],[1,0],[2,0],
      [0,0],[1,0],[2,0],[0,0],[0,1],[1,1],[2,1],[0,[32]],[1,[20]],[2,[2]],[2,0],[0,0],
    ],
  }
  const restored = Game.restore(save)
  assert.deepEqual(
    restored.racers.map((a) => [a.pos, a.down]),
    [
      [6, true],
      [5, false],
      [3, false],
    ],
  )
  assert.equal(restored.legacyActions, save.actions.length)
  save.legacyActions = restored.legacyActions
  while (restored.round === 2) {
    const seat = restored.q.who.find((i) => restored.waiting(i))
    assert.ok(restored.act(seat, restored.bot(seat)))
  }
  save.actions = restored.actions
  assert.deepEqual(Game.restore(save).view(0), restored.view(0))
})
test('双人蛇形选秀和暗选校验', () => {
  const g = new Game(['a', 'b'], { draft: true }, 80)
  const s = g.q.who[0]
  for (const next of [0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1]) {
    assert.deepEqual(g.q.who, [s ^ next])
    assert.ok(g.act(s ^ next, g.q.pool[0]))
  }
  const [a, b] = g.players[0].hand
  assert.equal(g.act(0, [a, a]), false)
  assert.equal(g.act(0, [a, g.players[1].hand[0]]), false)
  assert.ok(g.act(0, [b, a]))
  assert.equal(g.view(1).players[0].hand.length, 0)
  assert.deepEqual(g.view(1).racers, [])
  assert.ok(g.act(1, g.bot(1)))
  assert.deepEqual(
    g.racers.slice(0, 2).map((a) => a.id),
    [b, a],
  )
})
test('多种人数、发牌方式、四场完赛与存档重放', () => {
  for (const k of [1089, 3338, 4269, ...Array.from({ length: 250 }, (_, i) => i)]) {
    const names = Array.from({ length: 2 + (k % 5) }, (_, i) => 'AI ' + i)
    const g = new Game(names, { draft: k % 2, dual: k % 3 }, k)
    while (g.q) {
      const i = g.q.who.find((i) => g.waiting(i))
      assert.ok(g.act(i, g.bot(i)))
      assert.ok(g.actions.length < 1200)
    }
    assert.equal(g.phase, 'final')
    assert.equal(g.history.length, 4)
    const ids = g.history.flatMap((h) => h.lineup.map((a) => a.id))
    assert.equal(new Set(ids).size, names.length * 4 * g.width)
    const copy = new Game(names, g.settings, k)
    for (const [i, choice] of g.actions) assert.ok(copy.act(i, choice))
    assert.deepEqual(copy.view(0), g.view(0))
  }
})

test('移动记录按结算顺序保留先前进后退回的经过，未移动不产生记录', () => {
  const g = setup([13, 14, 33], [12, 0, 0])
  g.round = 2
  run(g.move(g.active, 4))
  assert.deepEqual(g.moves, [[{ id: 13, from: 12, to: 16 }], [{ id: 13, from: 16, to: 12 }]])
  run(g.move(g.active, 19))
  assert.equal(g.moves.length, 2)
})

test('跟随与换位同时移动，后续技能单独记录', () => {
  const follow = setup([7, 34, 30], [2, 2, 7])
  run(follow.move(follow.active, 2))
  assert.deepEqual(follow.moves[0], [
    { id: 7, from: 2, to: 4 },
    { id: 34, from: 2, to: 4 },
  ])
  assert.deepEqual(follow.moves[1], [{ id: 30, from: 7, to: 8 }])
  const swap = setup([12, 3, 4], [4, 12, 0])
  run(swap.main(swap.active, 4), () => 3)
  assert.deepEqual(swap.moves, [
    [
      { id: 12, from: 4, to: 12 },
      { id: 3, from: 12, to: 4 },
    ],
  ])
})

test('只发布当前行动的位移，技能响应时不会重复上一次的移动', () => {
  const g = setup([7, 34, 30], [4, 5, 5])
  g.iterator = (function* () {
    yield* g.move(g.active, 1)
    yield* g.ask(g.find(34), '跟随？', [[0, '放弃']], 0)
  })()
  g.advance()
  const before = g.view(0)
  assert.deepEqual(before.moves, [[{ id: 7, from: 4, to: 5 }]])
  assert.equal(g.act(0, 0), false)
  assert.deepEqual(g.moves, before.moves)
  assert.equal(g.act(1, 0), true)
  assert.deepEqual(g.view(0).moves, [])
  assert.equal(g.view(0).actionNo, before.actionNo + 1)
})

test('经过香蕉后先跌倒再触发蹭蹭怪，重复跌倒不重复播放', () => {
  const g = setup([1, 3, 30], [2, 3, 8])
  run(g.move(g.active, 2))
  assert.deepEqual(g.view(0).poses, [{ id: 1, down: true, after: 1 }])
  assert.equal(g.moves.length, 2)
  g.setDown(g.active, true)
  assert.equal(g.poses.length, 1)
  run(g.turn(g.active))
  assert.deepEqual(g.poses.at(-1), { id: 1, down: false, after: 2 })
})

test('跟随者与行动者同格跌倒，起身时只记录当前选手', () => {
  const g = setup([1, 34, 3], [4, 4, 11])
  g.round = 2
  run(g.move(g.active, 1))
  assert.deepEqual(g.poses, [
    { id: 1, down: true, after: 1 },
    { id: 34, down: true, after: 1 },
  ])
  run(g.turn(g.active))
  assert.equal(g.poses.length, 3)
  assert.deepEqual(g.poses[2], { id: 1, down: false, after: 1 })
  assert.equal(g.find(34).down, true)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { command, advance } from './api.mjs'
import { games } from '../../public/catalog.js'

async function setup(gameId) {
  const host = await command({ op: 'create', gameId, name: '同名' })
  const { code } = host
  const guest = await command({ op: 'join', gameId, code, name: '同名' })
  const send = (user, op, extra = {}) => command({ op, code, gameId, token: user.token, ...extra })
  const poll = (user) => send(user, 'poll')
  const act = async (user, action) => send(user, 'act', { count: (await poll(user)).count, action })
  return { host, guest, send, poll, act }
}

test('清单中所有联机游戏均已注册，房号跨游戏唯一，查询不泄漏玩家凭证', async () => {
  const codes = new Set()
  for (const game of games.filter((g) => g.online)) {
    const { code } = await command({ op: 'create', gameId: game.id })
    assert.match(code, /^\d{6}$/)
    assert.ok(!codes.has(code))
    codes.add(code)
    assert.deepEqual(await command({ op: 'lookup', code }), { gameId: game.id })
    await assert.rejects(() => command({ op: 'join', code, gameId: 'other' }), /其他游戏/)
  }
})
test('骆驼大赛 · 先手、终局暗牌保密、重连及终局揭晓', async () => {
  const { host, guest, send, poll, act } = await setup('camel')
  await assert.rejects(() => send(host, 'start'), /还需要/)
  const third = await send(host, 'join')
  await assert.rejects(() => send(host, 'start', { settings: { first: 3 } }), /先手/)
  const start = await send(host, 'start', { settings: { first: 1 } })
  assert.equal(start.game.race.turn, 1)
  await assert.rejects(() => act(host, [0]), /回合/)
  await act(guest, [3, 4, 1])
  const other = (await poll(third)).game
  assert.deepEqual(other.cards, [0, 0, 0, 0, 0])
  assert.deepEqual(other.counts, [0, 1])
  assert.equal(other.race.last.target, 1)
  assert.ok(!('piles' in other) && !('piles' in other.race))
  assert.ok(other.race.seats.every((p) => !('cards' in p)))
  const mine = (await send(guest, 'resume')).game
  assert.deepEqual(mine.cards, [0, 0, 0, 0, 2])
  assert.deepEqual(mine.race, other.race)
  await act(third, [2, 8, -1])
  await act(host, [1, 2])
  await assert.rejects(() => act(guest, [3, 4, 0]), /回合/)
  let next = await act(guest, [0])
  const seats = [host, guest, third]
  for (let i = 0; i < 200 && !next.finished; i++) next = await act(seats[next.game.race.turn], [0])
  assert.ok(next.finished)
  const { piles, race } = next.game
  assert.equal(piles[1][0].color, 4)
  assert.equal(piles[1][0].seat, 1)
  assert.ok(race.winners.length > 0)
  assert.equal(race.results.length, race.leg)
  assert.deepEqual((await poll(host)).game.piles, piles)
  assert.ok(!(await send(host, 'again')).game)
})

test('牛头王 · 房主权限、重复请求、掉线恢复和房间过期', async () => {
  const { host, guest, send, poll, act } = await setup('bulls')
  assert.notEqual(guest.players[0].name, guest.players[1].name)
  await assert.rejects(() => send(guest, 'start'), /房主/)
  await assert.rejects(() => send({ token: 'bad' }, 'poll'), /已离开/)
  const start = await send(host, 'start')
  for (const invalid of [-1, 999, 0.5, '0', [], null]) await assert.rejects(() => act(host, invalid))
  const action = [start.game.hand[0], 0]
  await act(host, action)
  await assert.rejects(() => send(host, 'act', { count: start.count, action }))
  await assert.rejects(() => send(host, 'again'))
  await advance(41000)
  assert.equal((await poll(host)).players[1].away, true)
  assert.equal((await send(guest, 'resume')).players[1].away, false)
  await send(host, 'leave')
  assert.equal((await poll(guest)).host, 1)
  await advance(3600001)
  await assert.rejects(() => command({ op: 'lookup', code: host.code }), /过期/)
})

test('运动会支持 AI 补位和自动暗选', async () => {
  const { host, send, poll } = await setup('athletics')
  await send(host, 'add')
  await send(host, 'start')
  await advance(1000)
  assert.deepEqual((await poll(host)).game.q.waiting, [0, 1])
})

test('所有联机游戏都向双方同步昵称和头像，重连时仅更新本人资料', async () => {
  for (const { id: gameId } of games.filter((g) => g.online)) {
    const host = await command({ gameId, op: 'create', name: ' 阿七 ', avatarId: 7 })
    const send = (op, extra) => command({ gameId, code: host.code, op, ...extra })
    const guest = await send('join', { name: '团子', avatarId: 8 })
    const identities = (room) => room.players.map((p) => [p.name, p.avatarId])
    const expected = [
      ['阿七', 7],
      ['团子', 8],
    ]
    assert.deepEqual(identities(guest), expected)
    for (let i = 2; i < host.min; i++) {
      const name = '玩家' + (i + 1)
      await send('join', { name, avatarId: 9 })
      expected.push([name, 9])
    }
    assert.deepEqual(identities(await send('start', { token: host.token })), expected)
    const resume = await send('resume', { token: guest.token, name: '天星', avatarId: 6 })
    assert.deepEqual(identities(resume), [['阿七', 7], ['天星', 6], ...expected.slice(2)])
    if (gameId === 'athletics') assert.equal(resume.game.players[1].name, '天星')
    const seen = await send('poll', { token: host.token, name: '不更改', avatarId: 9 })
    assert.deepEqual(seen.players, resume.players)
    assert.ok(seen.players.every((p) => !('token' in p)))
    assert.deepEqual((await send('resume', { token: guest.token })).players, seen.players)
    await send('leave', { token: guest.token })
    const departed = (await send('poll', { token: host.token })).players[1]
    if (host.bots) {
      assert.ok(departed.bot)
      assert.notEqual(departed.avatarId, 6)
    } else {
      assert.ok(departed.left)
      assert.equal(departed.avatarId, 6)
    }
  }
})

test('头像只接受清单内的数字编号，旧版请求和无效值使用默认头像', async () => {
  for (const avatarId of [undefined, null, 0, 99, 0.5, '8', {}, '/test.png']) {
    const room = await command({ gameId: 'bulls', op: 'create', avatarId })
    assert.equal(room.players[0].avatarId, 1)
  }
})

test('骷髅牌 · 暗盖、盲抽、重连和秘密自弃均按座位保密', async () => {
  const { host, guest, send, poll, act } = await setup('skull')
  await assert.rejects(() => send(host, 'start'), /还需要/)
  const third = await send(host, 'join')
  const seats = [host, guest, third]
  const start = await send(host, 'start')
  const i = start.game.first
  const [a, b, c] = [seats[i], seats[(i + 1) % 3], seats[(i + 2) % 3]]
  await act(b, [0, 3])
  await act(c, [0, 1])
  const mine = (await send(b, 'resume')).game
  assert.deepEqual(mine.hand, [1, 1, 1])
  assert.deepEqual(mine.seats[b.me].pile, [2])
  const other = (await poll(a)).game
  assert.deepEqual(other.seats[b.me].pile, [0])
  assert.deepEqual(other.seats[c.me].pile, [0])
  assert.ok(other.seats.every((p) => !('hand' in p) && !('deck' in p)))
  await act(a, [0, 0])
  await act(a, [1, 3])
  await act(a, [3, a.me])
  const fail = (await act(a, [3, b.me])).game
  assert.equal(fail.phase, 'discard')
  assert.deepEqual(fail.seats[b.me].shown, [2])
  await assert.rejects(() => act(a, [4, 0]))
  const after = (await act(b, [4, 3])).game
  assert.equal(after.lost, 0)
  assert.equal(after.first, a.me)
  assert.equal(after.seats[a.me].count, 3)
  assert.deepEqual(Object.keys(after.last).sort(), ['bid', 'challenger', 'source'])
  const back = (await send(a, 'resume')).game
  assert.equal(back.hand.length, 3)
  assert.equal(back.lost, back.hand.includes(2) ? 1 : 2)
  await act(b, [0, 3])
  await act(c, [0, 0])
  await act(a, [0, 0])
  await act(a, [1, 1])
  await act(b, [1, 3])
  await act(b, [3, b.me])
  await act(b, [4, 3])
  assert.deepEqual((await poll(b)).game.hand, [1, 1, 1])
  assert.equal((await poll(a)).game.lost, 0)
  assert.equal((await poll(c)).game.lost, 0)
})

test('骷髅牌 · 单人模式按指定人数开局，AI 等待真人盖牌', async () => {
  const create = (solo) =>
    command({ gameId: 'skull', op: 'create', solo, settings: { lastChance: true } })
  for (const n of [2, 7]) await assert.rejects(() => create(n))
  const room = await create(6)
  assert.equal(room.players.filter((p) => p.bot).length, 5)
  assert.equal(room.settings.lastChance, true)
  assert.equal(room.solo, true)
  for (let k = 0; k < 6; k++) await advance(1000)
  const { gameId, token, code } = room
  const { game } = await command({ gameId, token, code, op: 'poll' })
  assert.equal(game.seats[0].ready, true)
  assert.equal(game.total, game.first === 0 ? 5 : 4)
})

test('牛头王 · 暗选和摇铃保密，重连后保留选择，全部锁定才亮牌', async () => {
  const { host, guest, send, poll, act } = await setup('bulls')
  const start = await send(host, 'start')
  const before = (await poll(guest)).game
  const card = start.game.hand.at(-1)
  await act(host, [card, 1])
  await assert.rejects(() => act(host, [card, 0]), /回合/)
  const other = (await poll(guest)).game
  before.seats[0].ready = true
  assert.deepEqual(other, before)
  assert.ok(other.seats.every((p) => !('hand' in p) && !('pick' in p) && !('ring' in p)))
  const mine = (await send(host, 'resume')).game
  assert.equal(mine.pick, card)
  assert.equal(mine.ring, true)
  const revealed = (await act(guest, [other.hand[0], 0])).game
  assert.equal(revealed.phase, 'reveal')
  assert.deepEqual(revealed.queue.map((m) => m.card), [card, other.hand[0]])
  assert.equal(revealed.hand.length, 9)
  await send(host, 'leave')
  assert.equal((await poll(guest)).players[0].bot, true)
})

test('牛头王 · 十人单人房间的 AI 同时选牌', async () => {
  const gameId = 'bulls'
  for (const solo of [1, 11]) await assert.rejects(() => command({ op: 'create', gameId, solo }))
  const { token, code } = await command({ op: 'create', gameId, solo: 10 })
  await advance(1000)
  const { game } = await command({ op: 'poll', gameId, token, code })
  assert.equal(game.seats.filter((p) => p.ready).length, 9)
  assert.equal(game.phase, 'pick')
})

test('璀璨宝石 · 盲抽不泄露牌面，重连恢复私牌，离开后由 AI 接手', async () => {
  const { host, guest, send, act, poll } = await setup('gems')
  await assert.rejects(() => send(host, 'start', { settings: { first: 2 } }), /先手/)
  const start = await send(host, 'start', { settings: { first: 1 } })
  assert.equal(start.game.turn, guest.me)
  await assert.rejects(() => act(host, [0, 1, 2, 3]))
  const own = (await act(guest, [1, -2])).game
  const other = (await poll(host)).game
  assert.equal(own.hand.length, 1)
  assert.equal(own.hand[0].tier, 1)
  assert.equal(other.hand, null)
  assert.equal(other.seats[guest.me].held, 1)
  assert.ok(other.seats.every((p) => !('hand' in p)))
  assert.ok(!('decks' in other))
  assert.deepEqual((await send(guest, 'resume')).game, own)
  await send(host, 'leave')
  await advance(1000)
  const after = await poll(guest)
  assert.equal(after.players[host.me].bot, true)
  assert.equal(after.game.turn, guest.me)
})

test('璀璨宝石 · 超限必须先退还，重连后仍能自选筹码', async () => {
  const { host, guest, send, act } = await setup('gems')
  await send(host, 'start')
  for (const action of [
    [0, 0, 1, 2],
    [0, 0, 3, 4],
    [0, 1, 2, 3],
  ]) {
    await act(host, action)
    await act(guest, action)
  }
  const pending = (await act(host, [0, 4])).game
  assert.equal(pending.excess, 0)
  await act(guest, [1, -1])
  const over = (await act(host, [1, -3])).game
  assert.equal(over.turn, host.me)
  assert.equal(over.excess, 1)
  await assert.rejects(() => act(guest, [1, -1]))
  await assert.rejects(() => act(host, [4, 1, 2]))
  assert.deepEqual((await send(host, 'resume')).game, over)
  const next = (await act(host, [4, 5])).game
  assert.equal(next.excess, 0)
  assert.equal(next.supply[5], 4)
  assert.equal(next.turn, guest.me)
})

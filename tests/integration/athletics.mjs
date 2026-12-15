import test from 'node:test'
import assert from 'node:assert/strict'
import { command } from './api.mjs'

const handle = (body) => command(body, '/api/games/athletics')

test('联机房间验证房主权限、暗选、重连、防重和四场结算', async () => {
  const host = await handle({ op: 'create', name: '甲' })
  const { code } = host
  const guest = await handle({ op: 'join', code, name: '乙' })
  const post = (user, op, data = {}) => handle({ code, op, token: user.token, ...data })
  await assert.rejects(() => post(guest, 'start'), /房主/)
  await assert.rejects(() => post({ token: 'invalid' }, 'poll'), /离开/)
  const r = await post(host, 'start')
  assert.equal(r.game.players[0].hand.length, 8)
  assert.equal(r.game.players[1].hand.length, 0)
  const pick = { count: r.count, action: r.game.players[0].hand.slice(0, 2) }
  await post(host, 'act', pick)
  await assert.rejects(() => post(host, 'act', pick), /回合/)
  assert.deepEqual((await post(guest, 'poll')).game.racers, [])
  assert.equal((await post(host, 'resume')).me, 0)
  let finished = false
  for (let turn = 0; turn < 2500; turn++) {
    const a = await post(host, 'poll')
    const b = await post(guest, 'poll')
    assert.equal(a.rev, b.rev)
    assert.deepEqual(a.game.racers, b.game.racers)
    assert.deepEqual(a.game.history, b.game.history)
    if (a.game.phase === 'final') {
      assert.equal(a.game.history.length, 4)
      finished = true
      break
    }
    const current = a.game.q.waiting.includes(0) ? a : b
    const { options, kind } = current.game.q
    await post(current, 'act', {
      count: current.count,
      action: kind === 'select' ? options.slice(0, 2).map((o) => o[0]) : options[0][0],
    })
  }
  assert.ok(finished)
  assert.equal((await post(host, 'again')).game, undefined)
  await post(host, 'leave')
  assert.equal((await post(guest, 'poll')).host, 0)
  await post(guest, 'leave')
  await assert.rejects(() => post(host, 'poll'), /过期/)
})

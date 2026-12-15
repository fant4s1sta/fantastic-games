import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initial, flip, hide } from '../../../public/games/pairs/engine.js'

test('翻牌错误时锁住第三张，盖回后交换玩家', () => {
  let game = initial('double', () => 0.999)
  game = flip(game, 0)
  assert.equal(flip(game, 0), game)
  game = flip(game, 1)
  assert.equal(flip(game, 2), game)
  assert.equal(hide(game).turn, 1)
  assert.equal(game.moves, 1)
})
test('所有牌恰好配对八次，配对成功继续翻牌', () => {
  let game = initial('single')
  for (let i = 0; i < 8; i++) {
    const a = game.deck.indexOf(i),
      b = game.deck.lastIndexOf(i)
    assert.notEqual(a, b)
    game = flip(flip(game, a), b)
    assert.equal(flip(game, b), game)
  }
  assert.deepEqual(game.score, [8, 0])
  assert.equal(game.matched.length, 16)
})

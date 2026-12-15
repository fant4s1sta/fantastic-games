import { test } from 'node:test'
import assert from 'node:assert/strict'
import { faces } from '../../public/games/pairs/faces.js'
import { initial } from '../../public/games/pairs/engine.js'
import { waitingPanel } from '../../public/shared/rooms/ui.js'
import { onlineScores } from '../../public/shared/table.js'
import { games, gamePath } from '../../public/catalog.js'
import { gameHome } from '../../public/shared/game-home.js'
import { base } from './api.mjs'
import { avatars } from '../../public/shared/avatars.js'
import { characters } from '../../public/shared/characters.js'

async function request(route) {
  const res = await fetch(base + route, { redirect: 'manual' })
  return {
    status: res.status,
    headers: { Location: res.headers.get('location'), 'Content-Type': res.headers.get('content-type') },
    content: await res.text(),
  }
}
test('清单中的每款游戏都能独立加载，入口资源和封面存在', async () => {
  assert.equal(new Set(games.map((g) => g.id)).size, games.length)
  assert.equal((await request('/')).status, 200)
  for (const game of games) {
    const root = gamePath(game.id)
    assert.match(game.id, /^[a-z0-9-]+$/)
    assert.equal((await request(root.slice(0, -1))).headers.Location, root)
    const page = await request(root)
    assert.equal(page.status, 200)
    assert.ok(page.content.includes(game.name))
    for (const file of [game.cover, game.logo, game.scenery, 'app.js'].filter(Boolean)) {
      assert.equal((await request(root + file)).status, 200, root + file)
    }
  }
})
test('游戏首页直接提供主要模式、返回入口和可选的续玩操作', async () => {
  for (const ext of ['js', 'css']) assert.equal((await request('/shared/game-home.' + ext)).status, 200)
  for (const game of games) {
    const home = gameHome(game)
    assert.match(home, /class="home"/)
    assert.doesNotMatch(home, /<dialog|resume-links/)
    assert.ok(home.includes(game.name))
    assert.ok(home.includes('href="/"'))
    assert.ok(home.includes(game.soloChallenge ? '单人挑战' : '单人对战 AI'))
    assert.equal(home.includes('data-do="online"'), game.online)
    assert.ok(gameHome(game, { resume: '<button>继续对局</button>' }).includes('继续对局'))
  }
})
test('中文角色图片路径有效，服务端和文档不作为静态资源提供', async () => {
  for (const { src } of characters) assert.equal((await request(src)).status, 200, src)
  for (const route of [
    '/cmd/server/main.go',
    '/server/rooms/room.go',
    '/go.mod',
    '/tests/integration/catalog.mjs',
    '/package.json',
    '/../README.md',
  ]) {
    assert.equal((await request(route)).status, 404)
  }
})
test('玩家头像独立于运动员卡图，已保存的头像编号均能加载', async () => {
  assert.ok(avatars.length >= 36)
  assert.equal(new Set(avatars.map((a) => a.src)).size, avatars.length)
  for (const [index, avatar] of avatars.entries()) {
    assert.equal(avatar.id, index + 1)
    assert.match(avatar.src, /^\/shared\/assets\/avatars\/[a-z-]+\.svg$/)
    const response = await request(avatar.src)
    assert.equal(response.status, 200, avatar.src)
    assert.equal(response.headers['Content-Type'], 'image/svg+xml')
  }
})

test('房间与计分栏使用同一头像和转义后的昵称，仅标识本人', () => {
  const room = {
    players: [
      { name: '<b>&', avatarId: 8 },
      { name: '对手', avatarId: 32 },
    ],
    me: 1,
    host: 0,
    code: '123456',
    min: 2,
    max: 2,
  }
  const lobby = waitingPanel(room)
  const score = onlineScores(room, 0, ['1 分', '0 分'])
  for (const html of [lobby, score]) {
    assert.match(html, /&lt;b&gt;&amp;/)
    assert.ok(html.includes(avatars[7].src))
    assert.ok(html.includes(avatars[31].src))
    assert.equal(html.match(/<small>我<\/small>/g).length, 1)
  }
})

test('翻翻配对的每种牌面都有独立图案，牌组编号与素材一一对应', async () => {
  const back = '/games/pairs/assets/back.svg'
  assert.equal((await request(back)).status, 200)
  assert.ok(faces.every((face) => face.src !== back))
  const { deck } = initial('single')
  assert.deepEqual(
    [...new Set(deck)].sort(),
    faces.map((_, i) => i),
  )
  assert.equal(new Set(faces.map((face) => face.src)).size, faces.length)
  for (const { name, src } of faces) {
    assert.match(src, /^\/games\/pairs\/assets\/[a-z-]+\.svg$/)
    const file = await request(src)
    assert.equal(file.status, 200, src)
    assert.ok(file.content.includes('<title>' + name + '</title>'))
  }
})

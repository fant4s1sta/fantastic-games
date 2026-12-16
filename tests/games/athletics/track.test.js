import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FINISH, CORNER, wild } from '../../../public/games/athletics/game.js'
import { board } from '../../../public/games/athletics/track.js'

test('环形跑道从底部起跑，第 15 格位于对面，狂野格沿用规则位置', () => {
  const normal = board({ round: 1, racers: [] })
  const labels = [
    ...normal.matchAll(/class="space" aria-label="第 (\d+) 格">\s*<text x="([\d.]+)" y="([\d.]+)"/g),
  ]
  assert.deepEqual(
    labels.map((m) => Number(m[1])),
    Array.from({ length: FINISH - 1 }, (_, i) => i + 1),
  )
  assert.ok(Number(labels[0][2]) > 180 && Number(labels.at(-1)[2]) < 180)
  const [, , x, y] = labels[CORNER - 1]
  assert.equal(Number(x), 180)
  assert.ok(Number(y) > 0 && Number(y) < 40)
  const alternate = board({ round: 2, racers: [] })
  for (const [pos, tile] of Object.entries(wild)) {
    const text =
      tile === 'star'
        ? '得 1 分'
        : tile === 'trip'
          ? '跌倒'
          : (tile > 0 ? '前进 ' : '后退 ') + Math.abs(tile) + ' 格'
    assert.ok(alternate.includes('第 ' + pos + ' 格，' + text))
  }
})

test('起点和同格容纳六名选手，冲线和淘汰后从赛道移除', () => {
  const racers = Array.from({ length: 6 }, (_, p) => ({ p, id: p + 1, pos: 0 }))
  const render = () => board({ round: 2, turn: 1, racers })
  assert.match(render(), /count6" data-pos="0"/)
  for (const racer of racers) racer.pos = 17
  assert.match(render(), /count6" data-pos="17"/)
  assert.equal(render().match(/class="piece /g).length, 6)
  racers[0].down = true
  racers[1].done = '淘汰'
  racers[2].done = '冠军'
  const html = render()
  assert.match(html, /piece p0 down active/)
  assert.doesNotMatch(html, /info:[23]"/)
  assert.doesNotMatch(html, /冠军|亚军/)
})

test('棋子进入、同格或离开时，普通和狂野赛道的格号及标记保持不变', () => {
  for (const round of [1, 2]) {
    const track = (racers) => board({ round, racers }).split('</svg>')[0]
    const empty = track([])
    for (let pos = 1; pos < FINISH; pos++) {
      const racer = { id: 1, p: 0, pos }
      assert.equal(track([racer]), empty)
      assert.equal(track([racer, { id: 2, p: 1, pos }]), empty)
    }
  }
})

test('起点、普通格和弯道都以格心为棋子落点，多人同格保持居中', () => {
  const html = board({ round: 2, racers: [] })
  const centers = [...html.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g)]
  assert.equal(centers.length, FINISH - 1)
  for (let pos = 0; pos < FINISH; pos++) {
    const [x, y] = pos ? centers[pos - 1].slice(1).map(Number) : [180, 317]
    for (const count of [1, 2, 6]) {
      const racers = Array.from({ length: count }, (_, p) => ({ p, id: p + 1, pos }))
      const markup = board({ round: 2, racers })
      const [, left, top] = markup.match(/style="left:([\d.]+)%;top:([\d.]+)%"/)
      assert.ok(Math.abs(Number(left) * 3.6 - x) < 0.01)
      assert.ok(Math.abs(Number(top) * 3.6 - y) < 0.01)
    }
  }
})

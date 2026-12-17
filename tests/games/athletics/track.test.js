import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FINISH, CORNER, wild } from '../../../public/games/athletics/game.js'
import { board, trackPreview } from '../../../public/games/athletics/track.js'

function spaces(html) {
  const matches = html.matchAll(
    /class="space" aria-label="第 (\d+) 格[^"]*" transform="translate\((\d+) (\d+)\)">\s*<path fill="([^"]+)" d="([^"]+)"/g,
  )
  return [...matches].map(([, pos, x, y, color, shape]) => ({ pos: +pos, x: +x, y: +y, color, shape }))
}

test('规则图和实战图均从左上出发，顺时针走到左下，只有三个外角格带圆弧', () => {
  for (const round of [1, 2]) {
    for (const html of [trackPreview(round), board({ round, racers: [] })]) {
      const tiles = spaces(html)
      assert.deepEqual(
        tiles.map((t) => t.pos),
        Array.from({ length: FINISH - 1 }, (_, i) => i + 1),
      )
      assert.deepEqual(
        tiles.filter((t) => t.shape.includes('Q')).map((t) => t.pos),
        [12, CORNER, 29],
      )
      assert.match(html, /START/)
      assert.match(html, /aria-label="终点"/)
      assert.equal(new Set(tiles.map((t) => t.color)).size, 5)
      const step = tiles[1].x - tiles[0].x
      const row = tiles[12].y - tiles[11].y
      assert.ok(step > 0 && row > 0)
      assert.equal(tiles[0].x - tiles.at(-1).x, 3 * step)
      for (const [i, tile] of tiles.entries()) {
        if (i >= 5) assert.equal(tile.color, tiles[i - 5].color)
        if (!i) continue
        const delta = [tile.x - tiles[i - 1].x, tile.y - tiles[i - 1].y]
        assert.deepEqual(delta, i < 12 ? [step, 0] : i < 15 ? [0, row] : [-step, 0])
      }
    }
  }
})

test('普通赛道每五格标记距离，狂野赛道按行进方向显示特殊格', () => {
  const normal = board({ round: 1, racers: [] })
  assert.match(normal, /mild-mile.svg/)
  assert.deepEqual(
    [...normal.matchAll(/font-size="29">(\d+)<\/text>/g)].map((m) => +m[1]),
    [5, 10, 15, 20, 25],
  )
  const alternate = board({ round: 2, racers: [] })
  assert.match(alternate, /wild-wilds.svg/)
  const tiles = alternate.split('class="space"')
  for (const [pos, tile] of Object.entries(wild)) {
    const text =
      tile === 'star'
        ? '得 1 分'
        : tile === 'trip'
          ? '跌倒'
          : (tile > 0 ? '前进 ' : '后退 ') + Math.abs(tile) + ' 格'
    assert.ok(tiles[pos].includes('第 ' + pos + ' 格，' + text))
    if (typeof tile === 'number') {
      const direction = Number(pos) === 23 ? -1 : 1
      assert.ok(tiles[pos].includes('scale(' + direction + ' 1)'))
    }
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

test('棋子在起点、直道和弯角格内，始终给上方标记留出空间', () => {
  const html = board({ round: 2, racers: [] })
  const [, width, height] = html.match(/viewBox="0 0 (\d+) (\d+)"/)
  const tiles = spaces(html)
  const w = tiles[1].x - tiles[0].x
  const h = tiles[12].y - tiles[11].y
  const start = { x: tiles.at(-1).x, y: tiles[0].y }
  for (let pos = 0; pos < FINISH; pos++) {
    const { x, y } = pos ? tiles[pos - 1] : start
    for (const count of [1, 2, 6]) {
      const racers = Array.from({ length: count }, (_, p) => ({ p, id: p + 1, pos }))
      const markup = board({ round: 2, racers })
      const [, left, top] = markup.match(/style="left:([\d.]+)%;top:([\d.]+)%"/)
      assert.ok(Math.abs((left * width) / 100 - x - (pos ? w : w * 3) / 2) < 0.01)
      const offset = (top * height) / 100 - y
      assert.ok(offset > h / 2 && offset < h)
    }
  }
})

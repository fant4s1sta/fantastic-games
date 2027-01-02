import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FINISH, CORNER, wild } from '../../../public/games/athletics/game.js'
import { board, trackPreview } from '../../../public/games/athletics/track.js'
import { characters } from '../../../public/shared/characters.js'

function spaces(html) {
  const matches = html.matchAll(
    /class="space" aria-label="第 (\d+) 格[^"]*" transform="translate\((\d+) (\d+)\)">\s*<path fill="([^"]+)" d="([^"]+)"/g,
  )
  return [...matches].map(([, pos, x, y, color, shape]) => ({ pos: +pos, x: +x, y: +y, color, shape }))
}

test('竖屏实战与横版示意的格序、配色及三个圆弧外角一致', () => {
  for (const round of [1, 2]) {
    const preview = trackPreview(round)
    const live = board({ round, racers: [] })
    assert.deepEqual(
      spaces(live).map((t) => t.color),
      spaces(preview).map((t) => t.color),
    )
    for (const html of [preview, live]) {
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
      const portrait = html === live
      const [first, last] = [tiles[0], tiles.at(-1)]
      const step = portrait ? first.y - tiles[1].y : tiles[1].x - first.x
      assert.ok(step > 0)
      assert.equal(portrait ? last.y - first.y : first.x - last.x, step * 3)
      for (let i = 1; i < tiles.length; i++) {
        const tile = tiles[i]
        if (i >= 5) assert.equal(tile.color, tiles[i - 5].color)
        const dx = tile.x - tiles[i - 1].x
        const dy = tile.y - tiles[i - 1].y
        const delta = portrait ? [Math.sign(dx), Math.sign(dy)] : [Math.sign(dy), Math.sign(-dx) || 0]
        assert.deepEqual(delta, i < 12 ? [0, -1] : i < 15 ? [1, 0] : [0, 1])
      }
    }
  }
})

test('两条竖屏赛道的直道、顶部和转角均占一个等宽等高的格子', () => {
  for (const round of [1, 2]) {
    const tiles = spaces(board({ round, racers: [] }))
    const width = (tiles.at(-1).x - tiles[0].x) / 3
    const height = tiles[0].y - tiles[1].y
    const top = tiles.slice(11, 15)
    assert.deepEqual(
      top.map((t) => t.x),
      [0, 1, 2, 3].map((n) => tiles[0].x + n * width),
    )
    for (const tile of tiles) {
      assert.ok(tile.shape.includes('H' + width) || tile.shape.includes(' ' + width + ' '))
      assert.ok(tile.shape.includes('V' + height) || tile.shape.includes(' ' + height + ' '))
    }
  }
})

test('普通赛道每五格标记距离，狂野赛道按行进方向显示特殊格', () => {
  const normal = board({ round: 1, racers: [] })
  assert.match(normal, /mild-mile.svg/)
  assert.deepEqual(
    [...normal.matchAll(/font-size="20">(\d+)<\/text>/g)].map((m) => +m[1]),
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
      assert.ok(tiles[pos].includes('rotate(-90) scale(' + direction + ' 1)'))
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

test('竖版棋子落在格内，标记与棋子分开，直道和拐角共用移动坐标', () => {
  const html = board({ round: 2, racers: [] })
  const [, width, height] = html.match(/viewBox="0 0 (\d+) (\d+)"/)
  assert.ok(+height > +width)
  const tiles = spaces(html)
  const step = tiles[0].y - tiles[1].y
  const lane = tiles[12].x - tiles[11].x
  for (let pos = 0; pos < FINISH; pos++) {
    const { x, y } = pos ? tiles[pos - 1] : { x: tiles[0].x, y: tiles[0].y + step }
    for (const count of [1, 2, 6]) {
      const racers = Array.from({ length: count }, (_, p) => ({ p, id: p + 1, pos }))
      const markup = board({ round: 2, racers })
      const [, left, top] = markup.match(/style="left:([\d.]+)%;top:([\d.]+)%"/)
      const dx = (left * width) / 100 - x
      const dy = (top * height) / 100 - y
      assert.ok(dx >= 16 && dx <= lane - 16)
      if (!pos) {
        assert.ok(dy > step && dy < 3 * step)
      } else {
        assert.ok(Math.abs(dy - step / 2) < 0.01)
        assert.ok(pos < CORNER ? dx < lane / 2 : dx > lane / 2)
      }
    }
  }
})

test('技能响应期间高亮当前决策角色，主回合恢复后切回原角色', () => {
  const state = {
    round: 2,
    racers: [
      { id: 1, p: 0, pos: 2 },
      { id: 2, p: 1, pos: 3 },
    ],
    turn: 1,
  }
  const reaction = board({ ...state, q: { actor: 2 } })
  assert.match(reaction, /piece p1 active/)
  assert.doesNotMatch(reaction, /piece p0 active/)
  assert.match(board(state), /piece p0 active/)
})

test('每位选手的立牌使用独立轮廓、原角色插画与底座', () => {
  const contours = new Set()
  for (const { id, src } of characters) {
    const state = { round: 1, turn: id, racers: [{ id, pos: 4, p: 0 }] }
    const html = board(state, '', true)
    assert.ok(html.includes(`<image href="${src}"`))
    assert.ok(html.includes(`clip-path="url(#cut-${id})"`))
    assert.match(html, /class="disc"/)
    assert.doesNotMatch(html, /undefined|NaN/)
    const [, contour] = html.match(/<path id="shape-\d+" d="(M[^"]+Z)"/)
    contours.add(contour)
  }
  assert.equal(contours.size, characters.length)
})

test('切换视角保留格子、回合和跌倒状态，仅在纵向相邻时缩小立牌', () => {
  const state = {
    round: 2,
    turn: 1,
    racers: [
      { id: 1, pos: 11, p: 0, down: true },
      { id: 2, pos: 12, p: 1 },
      { id: 3, pos: 13, p: 2 },
      { id: 4, pos: 14, p: 3, done: '淘汰' },
    ],
  }
  const flat = board(state)
  const tabletop = board(state, '', true)
  assert.deepEqual(spaces(tabletop), spaces(flat))
  const positions = (html) => [...html.matchAll(/data-pos="\d+" style="[^"]+"/g)].map((m) => m[0])
  assert.deepEqual(positions(tabletop), positions(flat))
  assert.doesNotMatch(flat, /acrylic|compact/)
  assert.equal(tabletop.match(/class="acrylic"/g).length, 3)
  assert.equal(tabletop.match(/tokens compact/g).length, 2)
  assert.match(tabletop, /tokens count1" data-pos="13"/)
  assert.match(tabletop, /piece p0 down active/)
  assert.doesNotMatch(tabletop, /info:4"/)
})

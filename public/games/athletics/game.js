import { cards } from './cards.js'

export const FINISH = 30
export const CORNER = 15
export const prizes = [
  [3, 1],
  [4, 2],
  [5, 3],
  [6, 4],
]
export const wild = {
  1: 'star',
  5: 'trip',
  7: 3,
  11: 1,
  13: 'star',
  16: -4,
  17: 'trip',
  23: 2,
  24: -2,
  26: 'trip',
}

// Saves are action logs. Replay the pre-update prefix on its original course.
const legacyWild = {
  2: 3,
  4: 'star',
  6: 'trip',
  8: 2,
  11: 'star',
  13: -3,
  15: 3,
  17: 'trip',
  19: 'star',
  22: -2,
  24: 3,
  25: 'star',
  28: 'trip',
  29: -3,
}
const title = (id) => cards[id].name
const seq = (n) => Array.from({ length: n }, (_, i) => i)
const yesNo = (yes, no = '放弃') => [
  [1, yes],
  [0, no],
]
const targets = (list, skip = true) => [
  ...list.map((a) => [a.id, title(a.id), a.id]),
  ...(skip ? [[0, '放弃']] : []),
]
const rotate = (list, n) => list.slice(n).concat(list.slice(0, n))

// The coroutine pauses at each decision, including reactions during another player's move.
export class Game {
  constructor(names, settings = {}, seed = Math.floor(Math.random() * 4294967296)) {
    this.seed = this.rnd = seed
    this.settings = {
      draft: !!settings.draft,
      dual: names.length === 2 || (names.length === 3 && !!settings.dual),
    }
    this.players = names.map((name, i) => ({ name, i, score: 0, hand: [] }))
    this.width = this.settings.dual ? 2 : 1
    this.seats = seq(names.length)
    this.deck = cards.slice(1).map((c) => c.id)
    for (let i = 35; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1))
      ;[this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]]
    }
    this.history = []
    this.log = []
    this.racers = []
    this.moves = []
    this.poses = []
    this.actions = []
    this.legacyActions = 0
    this.round = 0
    this.iterator = this.play()
    this.advance()
  }
  static restore({ names, settings, seed, actions, legacyActions = actions.length }) {
    const game = new Game(names, settings, seed)
    game.legacyActions = legacyActions
    for (const [i, choice] of actions) game.act(i, choice)
    return game
  }
  random() {
    this.rnd = (1664525 * this.rnd + 1013904223) >>> 0
    return this.rnd / 4294967296
  }
  die() {
    return 1 + Math.floor(this.random() * 6)
  }
  first(seats = this.seats) {
    if (seats.length === 1) return seats[0]
    while (true) {
      const rolls = seats.map(() => this.die())
      for (let v = 6; v > 0; v--)
        if (rolls.indexOf(v) >= 0 && rolls.indexOf(v) === rolls.lastIndexOf(v))
          return seats[rolls.indexOf(v)]
    }
  }
  note(s) {
    this.log.unshift(s)
    this.log.length = Math.min(80, this.log.length)
  }
  advance(answer) {
    this.q = this.iterator.next(answer).value
    this.answers = {}
  }
  waiting(i) {
    return !!this.q?.who.includes(i) && !(i in this.answers)
  }
  options(i) {
    if (!this.waiting(i)) return []
    if (this.q.kind === 'select') return this.players[i].hand.map((id) => [id, title(id), id])
    return this.q.options
  }
  act(i, choice) {
    if (!this.waiting(i)) return false
    const multi = this.q.kind === 'select'
    const values = multi ? choice : [choice]
    if (
      !Array.isArray(values) ||
      values.length !== (multi ? this.width : 1) ||
      new Set(values).size !== values.length ||
      !values.every((x) => this.options(i).some((o) => o[0] === x))
    )
      return false
    this.moves = []
    this.poses = []
    this.actions.push([i, choice])
    this.answers[i] = choice
    if (this.q.who.every((k) => k in this.answers))
      this.advance(this.q.who.length === 1 ? choice : this.answers)
    return true
  }
  view(i) {
    const q = this.q
    const waiting = q?.who.filter((k) => this.waiting(k)) || []
    return {
      me: i,
      actionNo: this.actions.length,
      moves: this.moves,
      poses: this.poses,
      settings: this.settings,
      round: this.round,
      phase: this.phase,
      players: this.players.map(({ hand, ...p }) => ({
        ...p,
        count: hand.length,
        hand: p.i === i ? hand : [],
      })),
      racers: this.racers,
      turn: this.active?.id,
      dice: this.dice,
      history: this.history,
      log: this.log,
      first: this.start,
      q: q && {
        kind: q.kind,
        waiting,
        actor: q.actor,
        options: this.options(i),
        text: this.waiting(i) ? q.text : '',
        pool: q.pool,
        stage: q.stage,
      },
    }
  }
  *play() {
    const n = this.seats.length
    if (this.settings.draft) {
      this.phase = 'draft'
      const first = this.first()
      const rounds = n === 2 ? 2 : 2 * this.width
      for (let r = 0; r < rounds; r++) {
        const order = rotate(this.seats, (first + r) % n)
        const snake = order.concat([...order].reverse())
        const turns = n === 2 ? snake.concat(snake) : snake
        const pool = this.deck.splice(0, turns.length)
        for (const i of turns) {
          const id = yield {
            kind: 'draft',
            who: [i],
            pool,
            stage: [r + 1, rounds],
            options: pool.map((x) => [x, title(x), x]),
          }
          this.players[i].hand.push(id)
          pool.splice(pool.indexOf(id), 1)
        }
      }
    } else for (const p of this.players) p.hand = this.deck.splice(0, 4 * this.width)
    this.start = this.first()
    for (this.round = 1; this.round <= 4; this.round++) {
      this.phase = 'select'
      this.racers = []
      this.active = this.dice = null
      const picks = yield { kind: 'select', who: this.seats }
      for (const p of this.players) {
        for (const id of picks[p.i]) {
          this.racers.push({ id, p: p.i, pos: 0, skill: id, down: false, done: false, played: 0 })
          p.hand.splice(p.hand.indexOf(id), 1)
        }
      }
      this.phase = 'race'
      this.log = []
      this.order = []
      this.out = []
      this.ended = false
      const before = this.players.map((p) => p.score)
      yield* this.race()
      const points = this.players.map((p, i) => p.score - before[i])
      this.history.push({
        points,
        order: this.order,
        lineup: this.racers.map((a) => ({ id: a.id, p: a.p, skill: a.skill })),
      })
      if (this.round === 4) {
        this.phase = 'final'
        return
      }
      const min = Math.min(...this.live.map((x) => x.pos))
      const last =
        this.width === 2
          ? this.seats.filter((i) => points[i] === Math.min(...points))
          : this.out.length
            ? [this.out[0].p]
            : this.live.filter((a) => a.pos === min).map((a) => a.p)
      this.start = this.first(last.length ? last : this.seats)
      this.phase = 'result'
      yield { kind: 'next', who: this.seats, options: [[1, '下一场']] }
    }
  }
  get live() {
    return this.racers.filter((a) => !a.done)
  }
  get ordered() {
    return rotate(this.racers, Math.max(0, this.racers.indexOf(this.active))).filter((a) => !a.done)
  }
  has(a, s) {
    return !a.done && (a.copy || a.skill) === s
  }
  with(s) {
    return this.ordered.filter((a) => this.has(a, s)).sort((a, b) => Number(!!a.copy) - Number(!!b.copy))
  }
  other(a) {
    return this.ordered.filter((b) => b !== a)
  }
  same(a) {
    return this.other(a).filter((b) => b.pos === a.pos)
  }
  find(id) {
    return this.racers.find((x) => x.id === id)
  }
  *ask(a, text, options, ai, kind = 'skill') {
    if (this.ended || a.done) return 0
    return yield { kind, who: [a.p], actor: a.id, text, options, ai }
  }
  score(a, k) {
    const p = this.players[a.p]
    p.score = Math.max(0, p.score + k)
    this.note(title(a.id) + (k > 0 ? ' +' : ' ') + k + ' 分')
  }
  finish(a) {
    if (this.ended) return
    const rank = this.order.length
    this.order.push(a.id)
    a.done = rank ? '亚军' : '冠军'
    this.score(a, prizes[this.round - 1][rank])
    this.note(title(a.id) + ' 获得' + a.done)
    if (rank) {
      this.ended = true
      return
    }
    const mastermind = [a, ...this.ordered].find((x) => x.prediction === a.id)
    if (mastermind) {
      this.note('幕后军师预测成功')
      this.finish(mastermind)
    } else this.checkLast()
  }
  checkLast() {
    if (!this.ended && this.live.length <= 1) {
      if (this.live.length) this.finish(this.live[0])
      this.ended = true
    }
  }
  *copySkills(reselect = false) {
    for (const a of this.live.filter((a) => a.skill === 8)) {
      const front = Math.max(...this.live.map((x) => x.pos))
      const candidates = this.live.filter((b) => b.pos === front && b.skill !== 8)
      const leaders = candidates.map((x) => x.id).join('/')
      if (!reselect && leaders === a.leaders) continue
      const b =
        candidates.length < 2
          ? candidates[0]
          : this.find(
              yield* this.ask(a, '模仿猫 · 选择领跑者', targets(candidates, false), candidates[0].id),
            )
      a.copy = b?.skill || 0
      a.leaders = leaders
    }
  }
  *race() {
    let index = this.start * this.width
    this.active = this.racers[index]
    this.chain = new Set()
    this.reactions = new Set()
    this.effects = 0
    for (const a of this.ordered) {
      if (this.ended) return
      if (a.done) continue
      if (a.skill === 36 && this.history.some((h) => h.order.length)) {
        const winners = this.history
          .filter((h) => h.order.length)
          .map((h) => h.lineup.find((b) => b.id === h.order[0]))
        const id = yield* this.ask(a, '双胞胎 · 选择历届冠军', targets(winners), winners.at(-1).id)
        if (id) a.skill = winners.find((b) => b.id === id).skill
      }
      if (a.skill === 11) {
        const ids = this.deck.splice(0, 3)
        a.skill = yield* this.ask(
          a,
          '蛋蛋 · 选择一种能力',
          ids.map((x) => [x, title(x), x]),
          ids[0],
        )
      }
      if (a.skill !== a.id) this.note(title(a.id) + ' 获得了' + title(a.skill) + '的能力')
      if (a.skill === 31) {
        this.score(a, 4)
        yield* this.trigger(a)
      }
    }
    const repeats = new Map()
    for (let turn = 0; !this.ended && turn < 240; turn++) {
      const a = (this.active = this.racers[index])
      const state = [index, ...this.live.map((x) => x.id * 100 + x.pos * 2 + Number(x.down))].join('/')
      repeats.set(state, (repeats.get(state) || 0) + 1)
      if (repeats.get(state) > 4) break
      this.next = null
      this.effects = 0
      yield* this.copySkills(true)
      yield* this.turn(a)
      index =
        this.next && !this.next.done ? this.racers.indexOf(this.next) : (index + 1) % this.racers.length
      while (!this.ended && this.racers[index].done) index = (index + 1) % this.racers.length
    }
    if (!this.ended) this.note('比赛陷入僵局，保留已取得的积分')
  }
  *turn(a) {
    const start = a.pos
    const soloLead = this.other(a).every((b) => b.pos < start)
    a.played++
    if (this.has(a, 23) && this.other(a).every((b) => b.pos > start)) {
      this.score(a, 1)
      yield* this.trigger(a)
    }
    if (this.has(a, 25) && a.played === 1) {
      a.prediction = yield* this.ask(a, '幕后军师 · 预测冠军', targets(this.live, false), a.id)
      this.note(title(a.id) + ' 看好' + title(a.prediction))
      yield* this.trigger(a)
    }
    if (this.has(a, 6) && (yield* this.ask(a, '为末位加油，随后自己前进 1 格？', yesNo('加油'), 1))) {
      const min = Math.min(...this.live.map((x) => x.pos))
      for (const b of this.ordered.filter((x) => x.pos === min)) yield* this.move(b, 2)
      yield* this.move(a, 1)
      yield* this.trigger(a)
    }
    if (this.has(a, 18) || this.has(a, 35)) {
      const pull = this.has(a, 18)
      const choices = this.other(a).filter((b) => b.pos !== a.pos && (pull || this.same(b).length === 1))
      if (choices.length) {
        const best = choices
          .filter(
            (b) => !pull || (b.p !== a.p && !this.has(b, 2) && !this.has(b, 26) && !this.has(b, 17)),
          )
          .sort((x, y) => y.pos - x.pos)[0]
        const b = this.find(
          yield* this.ask(
            a,
            pull ? '将谁传送到身边？' : '传送到谁所在的格子？',
            targets(choices),
            best?.pos > a.pos ? best.id : 0,
          ),
        )
        if (b) {
          yield* this.move(pull ? b : a, pull ? a.pos : b.pos, true)
          yield* this.trigger(a)
        }
      }
    }
    if (this.has(a, 27)) {
      for (const b of this.other(a)) if (!a.done) yield* this.move(b, Math.sign(a.pos - b.pos))
      yield* this.trigger(a)
    }
    yield* this.copySkills()
    yield* this.duels()
    if (this.ended) return
    if (!a.done) {
      if (a.down || (this.has(a, 15) && soloLead)) {
        yield* this.ask(
          a,
          a.down ? '跌倒了，本回合起身' : '独自领先，野兔休息一回合',
          [[1, a.down ? '起身' : '休息']],
          1,
          'skip',
        )
        if (!a.down) yield* this.trigger(a)
        this.setDown(a, false)
        this.note(title(a.id) + ' 跳过主要移动')
      } else yield* this.main(a, start)
    }
    yield* this.copySkills()
    if (!this.ended && Math.abs(a.pos - start) <= 1) {
      for (const b of this.with(16)) {
        yield* this.move(b, 2)
        yield* this.trigger(b)
      }
    }
    yield* this.duels()
  }
  *duels() {
    for (const a of this.with(10)) {
      while (!this.ended && !a.done && this.same(a).length) {
        const list = this.same(a)
        const b = this.find(yield* this.ask(a, '向同格选手发起决斗？', targets(list), list[0].id))
        if (!b) break
        const x = this.die(),
          y = this.die(),
          win = x >= y ? a : b
        this.note('决斗 ' + x + ' 对 ' + y + '，' + title(win.id) + '胜出')
        const pos = win.pos
        yield* this.move(win, 2)
        yield* this.trigger(a)
        if (pos === win.pos) break
      }
    }
  }
  *main(a, start) {
    const choices = [[0, '掷骰子']]
    let best = 0
    if (this.has(a, 12)) {
      const list = this.other(a)
        .filter((x) => x.pos !== a.pos)
        .sort((b, c) => c.pos - b.pos)
      for (const b of list) choices.push([b.id, '换位 · ' + title(b.id), b.id])
      if (list[0]?.pos > a.pos + 4 && list[0].p !== a.p) best = list[0].id
    }
    if (this.has(a, 22)) {
      choices.push([5, '固定走 5 格'])
      if (a.pos + 5 <= FINISH || !this.with(33).length) best = 5
    }
    if (this.has(a, 13)) {
      for (let i = 1; i <= 6; i++) choices.push([i, '猜 ' + i])
      best = 1 + (this.actions.length % 6)
    }
    const pick = yield* this.ask(
      a,
      this.has(a, 13) ? '猜中点数可再行动一次' : '主要移动',
      choices,
      best,
      'roll',
    )
    if (pick && this.has(a, 12)) {
      const b = this.find(pick)
      this.relocate([
        [a, b.pos],
        [b, a.pos],
      ])
      this.note(title(a.id) + ' 与' + title(b.id) + '互换位置')
      yield* this.land(a, true)
      yield* this.land(b, true)
      yield* this.trigger(a)
      return
    }
    const fixed = pick && this.has(a, 22)
    let d = fixed ? 5 : this.roll(a)
    let magic = 0,
      merchant = false
    while (!fixed && !a.done && !this.ended) {
      const seller = !merchant && this.with(9)[0]
      const spell = this.has(a, 24) && magic < 2
      if (!seller && !spell) break
      const opts = [[0, '走 ' + d + ' 格']]
      if (spell) opts.push([1, '魔术重掷 ×' + (2 - magic)])
      if (seller) opts.push([2, '商人重掷'])
      const reroll = yield* this.ask(a, '掷出 ' + d + ' 点，是否重掷？', opts, d < 4 ? opts[1][0] : 0)
      if (!reroll) break
      d = this.roll(a)
      if (reroll === 1) {
        magic++
        yield* this.trigger(a)
      } else {
        merchant = true
        if (seller !== a) yield* this.move(seller, 1)
        yield* this.trigger(seller)
      }
    }
    if (fixed) {
      this.dice = null
      yield* this.trigger(a)
    }
    if (pick && this.has(a, 13) && pick === d) {
      this.next = a
      this.note('猜中了！再行动一次')
      yield* this.trigger(a)
    }
    let steps = d,
      rocket = false,
      skip = false
    for (const b of this.ordered) {
      if (d === 1 && this.has(b, 32)) {
        this.next = b
        yield* this.trigger(b)
      }
      if (b !== a && d === 1 && this.has(b, 19)) {
        skip = true
        yield* this.move(b, 1)
        yield* this.trigger(b)
      }
      if (b !== a && d === 6 && this.has(b, 20)) {
        yield* this.move(b, 2)
        yield* this.trigger(b)
      }
    }
    if (skip || a.done || this.ended) return
    if (d === 6 && this.has(a, 31)) {
      this.score(a, -1)
      yield* this.move(a, 0, true)
      yield* this.trigger(a)
      return
    }
    const strict = this.with(33).some((x) => x !== a)
    if (
      d <= 2 &&
      this.has(a, 1) &&
      (yield* this.ask(
        a,
        '掷出 ' + d + ' 点，使用炼金术？',
        yesNo('改走 4 格', '保留点数'),
        strict && a.pos + 4 > FINISH ? 0 : 1,
      ))
    ) {
      steps = 4
      yield* this.trigger(a)
    }
    const double = (!strict || a.pos + 2 * d <= FINISH) && (d >= 4 || a.pos + 2 * d >= FINISH)
    if (
      this.has(a, 28) &&
      (yield* this.ask(
        a,
        '掷出 ' + d + ' 点，翻倍后会跌倒',
        yesNo('翻倍走 ' + d * 2 + ' 格', '走 ' + d + ' 格'),
        double ? 1 : 0,
      ))
    ) {
      steps *= 2
      rocket = true
      yield* this.trigger(a)
    }
    for (const b of this.ordered) {
      let add = 0
      if (b === a && this.has(a, 4)) add = start < CORNER ? 3 : -1
      if (b === a && this.has(a, 15)) add = 2
      if (b === a && this.has(a, 27)) add = this.same(a).length
      if (b !== a && this.has(b, 14)) add = -1
      if (b.pos === a.pos && this.has(b, 7)) add = 1
      if (add) {
        steps += add
        yield* this.trigger(b)
      }
    }
    yield* this.move(a, Math.max(0, steps))
    if (rocket && !a.done) this.setDown(a, true)
  }
  roll(a) {
    const value = this.die()
    this.dice = { id: a.id, value, n: this.actions.length }
    this.note(title(a.id) + ' 掷出 ' + value + ' 点')
    return value
  }
  *trigger(a) {
    if (this.ended) return
    for (const b of this.with(30)) {
      const key = a.id + '>' + b.id
      if (a === b || this.reactions.has(key)) continue
      this.reactions.add(key)
      try {
        yield* this.move(b, 1)
      } finally {
        this.reactions.delete(key)
      }
    }
  }
  // Keep the point in the move sequence where the standee actually tips or rises.
  setDown(runner, down) {
    if (runner.down === down) return
    runner.down = down
    this.poses.push({ id: runner.id, down, after: this.moves.length })
  }
  // One batch per effect. Followers and swaps move together, before landing reactions.
  relocate(destinations) {
    this.moves.push(destinations.map(([runner, to]) => ({ id: runner.id, from: runner.pos, to })))
    for (const [runner, to] of destinations) runner.pos = to
  }
  // Re-entrant reactions are stopped when the same movement and board repeat.
  *move(a, n, teleport = false) {
    if (this.ended || a.done || (!n && !teleport) || this.chain.size >= 48 || ++this.effects > 180)
      return
    const key = [a.id, n, teleport, ...this.live.map((x) => x.id * 100 + x.pos)].join('/')
    if (this.chain.has(key)) return
    this.chain.add(key)
    try {
      const from = a.pos
      let to = teleport ? n : from + n,
        jumps = 0
      if (this.has(a, 21) && !teleport) {
        to = from
        for (let i = 0; i < Math.abs(n); i++) {
          to += Math.sign(n)
          while (to > 0 && to < FINISH && this.other(a).some((b) => b.pos === to)) {
            to += Math.sign(n)
            jumps++
          }
        }
      }
      to = Math.max(0, to)
      if (to === from) return
      const strict = this.with(33).find((b) => b !== a)
      if (strict && to > FINISH) {
        this.note('较真怪要求刚好冲线，移动取消')
        yield* this.trigger(strict)
        return
      }
      const followers = []
      if (!teleport)
        for (const b of this.same(a)) {
          if (
            this.has(b, 34) &&
            (yield* this.ask(
              b,
              '跟随' + title(a.id) + '移动 ' + (to - from) + ' 格？',
              yesNo('跟随'),
              to > from ? 1 : 0,
            ))
          )
            followers.push(b)
        }
      const group = [a, ...followers]
      const passed = this.ordered.filter((b) => !teleport && (b.pos - from) * (b.pos - to) < 0)
      this.relocate(group.map((x) => [x, Math.min(FINISH, to)]))
      this.note(
        title(a.id) +
          (teleport
            ? ' 传送到 '
            : to > from
              ? ' 前进 ' + (to - from) + ' 格 → '
              : ' 后退 ' + (from - to) + ' 格 → ') +
          a.pos,
      )
      for (const x of group) {
        if (x.done || this.ended) continue
        if (to >= FINISH) this.finish(x)
        for (const y of passed) {
          if (this.has(y, 3) && !x.done) {
            this.setDown(x, true)
            this.note(title(x.id) + ' 踩到香蕉跌倒')
            yield* this.trigger(y)
          }
          if (this.has(x, 5)) {
            yield* this.move(y, -2)
            yield* this.trigger(x)
          }
        }
        if (!x.done) yield* this.land(x, group.length > 1)
        if (x !== a) yield* this.trigger(x)
      }
      while (jumps-- > 0) yield* this.trigger(a)
    } finally {
      this.chain.delete(key)
    }
  }
  *land(a, together = false) {
    if (this.ended || a.done) return
    const pos = a.pos
    const others = this.same(a)
    for (const b of this.ordered) {
      if (this.ended || a.done || a.pos !== pos) return
      const here = b === a || others.includes(b)
      if (here && pos > 0 && this.has(b, 17)) {
        for (const x of this.same(b)) {
          const banana = this.has(x, 3) && a === b
          yield* this.move(x, pos - 1, true)
          yield* this.trigger(b)
          if (banana && !b.done) {
            this.setDown(b, true)
            this.note(title(b.id) + ' 踩到香蕉跌倒')
            yield* this.trigger(x)
          }
        }
      }
      if (!together && others.length && here && this.has(b, 2)) {
        for (const x of b === a ? others : [a]) {
          if (!x.done && x.pos === pos) {
            this.setDown(x, true)
            this.note(title(x.id) + ' 被绊倒')
            yield* this.trigger(b)
          }
        }
      }
      if (!together && others.length === 1) {
        if (b === a && this.has(b, 26) && !others[0].done && others[0].pos === pos) {
          const x = others[0]
          x.done = '淘汰'
          this.out.push(x)
          this.note(title(x.id) + ' 被淘汰')
          this.checkLast()
          yield* this.trigger(a)
        }
        if (this.has(b, 29)) {
          yield* this.move(b, 2)
          yield* this.trigger(b)
        }
      }
    }
    if (this.round % 2 === 0 && !this.ended && !a.done && pos === a.pos) {
      const course =
        this.legacyActions > 0 && this.actions.length <= this.legacyActions ? legacyWild : wild
      const tile = course[pos]
      if (tile === 'star') this.score(a, 1)
      else if (tile === 'trip') {
        this.setDown(a, true)
        this.note(title(a.id) + ' 跌倒了')
      } else if (tile) yield* this.move(a, tile)
    }
  }
  bot(i) {
    const q = this.q
    const power = (id) =>
      [4, 7, 15, 22, 28, 30, 34].includes(id)
        ? 3
        : [1, 6, 9, 11, 13, 19, 24, 31, 36].includes(id)
          ? 2
          : 1
    if (q.kind === 'draft') return [...q.pool].sort((a, b) => power(b) - power(a))[0]
    if (q.kind === 'select') {
      const ids = [...this.players[i].hand].sort((a, b) => power(a) - power(b))
      return this.round <= 2 ? ids.slice(0, this.width) : ids.slice(-this.width)
    }
    return q.ai ?? q.options[0][0]
  }
}

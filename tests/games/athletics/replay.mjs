// Feed the Go engine complete, deterministic matches from the browser engine.
import { Game } from '../../../public/games/athletics/game.js'

for (let seed = 1; seed <= Number(process.argv[2]); seed++) {
  const names = Array.from({ length: 2 + (seed % 5) }, (_, i) => '选手' + i)
  const settings = { draft: seed % 2 === 0, dual: seed % 3 === 0 }
  const game = new Game(names, settings, seed)
  for (let step = 0; ; step++) {
    const seat = game.q?.who.find((i) => game.waiting(i)) ?? 0
    const view = structuredClone(game.view(seat))
    if (view.q) view.q.text ??= ''
    for (const racer of view.racers) {
      if (!racer.copy) delete racer.copy
      if (!racer.leaders) delete racer.leaders
    }
    const auto = seed % 4 !== 1
    const action = !game.q
      ? null
      : auto || game.q.kind === 'select'
        ? game.bot(seat)
        : game.options(seat)[(step + seed) % game.options(seat).length][0]
    if (
      !process.stdout.write(
        JSON.stringify({ seed, step, names, settings, seat, view, auto, action }) + '\n',
      )
    )
      await new Promise((resolve) => process.stdout.once('drain', resolve))
    if (action === null) break
    if (!game.act(seat, action) || step > 5000) throw new Error('invalid replay')
  }
}

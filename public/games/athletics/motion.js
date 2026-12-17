import { FINISH } from './game.js'
import { tokenClass, tokenStyle } from './track.js'

// Each batch is simultaneous. Keep the individual landings even if the next
// effect takes the same piece straight back to where it started.
export function steps(batch) {
  const count = Math.max(...batch.map(({ from, to }) => Math.abs(to - from)))
  return Array.from({ length: count }, (_, i) =>
    batch
      .filter(({ from, to }) => i < Math.abs(to - from))
      .map(({ id, from, to }) => ({
        id,
        pos: from + Math.sign(to - from) * (i + 1),
      })),
  )
}

// If a poll missed an action, make up the distance to the first recorded
// position, then play the latest action's actual chain of effects.
export function movesSince(field, state, lastAction) {
  if (state.actionNo !== undefined && state.actionNo === lastAction) return []
  const moves = state.moves || []
  if (state.actionNo === lastAction + 1) return moves
  const start = new Map(state.racers.map((r) => [r.id, r.pos]))
  for (let i = moves.length - 1; i >= 0; i--) {
    for (const { id, from } of moves[i]) start.set(id, from)
  }
  const missed = []
  for (const piece of field.querySelectorAll('.piece')) {
    const id = Number(piece.dataset.do.split(':')[1])
    const from = +piece.parentElement.dataset.pos
    const to = start.get(id)
    if (to !== undefined && to !== from) missed.push({ id, from, to })
  }
  return missed.length ? [missed, ...moves] : moves
}

// Measure in board coordinates, before the perspective transform.
function location(piece) {
  const group = piece.parentElement
  return [
    group.offsetLeft + piece.offsetLeft + (piece.offsetWidth - group.offsetWidth) / 2,
    group.offsetTop + piece.offsetTop + (piece.offsetHeight - group.offsetHeight) / 2,
  ]
}

function hop(piece, start, duration) {
  const [x, y] = location(piece)
  const dx = start[0] - x,
    dy = start[1] - y
  const flat = !piece.querySelector('.disc')
  const lift = Math.min(14, piece.offsetWidth * 0.4)
  const frames = [
    { translate: `${dx}px ${dy}px` },
    { translate: `${dx / 2}px ${dy / 2 - (flat ? lift : 0)}px`, offset: 0.37 },
    { translate: '0 0', offset: 0.74 },
    { translate: '0 0' },
  ]
  // The standee and its base lift together while the shadow stays on the board.
  for (const part of piece.querySelectorAll('.disc, .acrylic')) {
    part.animate(
      [
        { translate: '0 0 0', easing: 'ease-out' },
        { translate: `0 0 ${lift}px`, offset: 0.37, easing: 'ease-in' },
        { translate: '0 0 0', offset: 0.74 },
        { translate: '0 0 0' },
      ],
      duration,
    )
  }
  return piece.animate(frames, duration).finished
}

async function advance(field, pieces, frame, duration) {
  const surface = field.querySelector('.surface')
  const starts = new Map([...pieces.values()].map((piece) => [piece, location(piece)]))
  const groups = new Map(
    [...surface.querySelectorAll('.tokens')].map((group) => [+group.dataset.pos, group]),
  )
  for (const [id, piece] of pieces)
    piece.classList.toggle(
      'active',
      frame.some((m) => m.id === id),
    )
  for (const { id, pos } of frame) {
    let group = groups.get(pos)
    if (!group) {
      group = document.createElement('div')
      group.dataset.pos = pos
      group.style.cssText = tokenStyle(pos)
      surface.append(group)
      groups.set(pos, group)
    }
    group.append(pieces.get(id))
  }
  for (const group of groups.values()) {
    if (!group.childElementCount) group.remove()
    else
      group.className = tokenClass(
        +group.dataset.pos,
        group.childElementCount,
        (j) => groups.get(j)?.childElementCount,
      )
  }
  const animations = []
  for (const [piece, start] of starts) {
    if (piece.classList.contains('active')) animations.push(hop(piece, start, duration))
    else {
      const [x, y] = location(piece)
      if (x !== start[0] || y !== start[1])
        piece.animate(
          [{ translate: `${start[0] - x}px ${start[1] - y}px` }, { translate: '0 0' }],
          duration * 0.7,
        )
    }
  }
  await Promise.allSettled(animations)
}

export async function playMoves(field, batches, quick, onBatch) {
  const race = field.closest('.race')
  const pieces = new Map(
    [...field.querySelectorAll('.piece')].map((piece) => [+piece.dataset.do.split(':')[1], piece]),
  )
  const routes = batches.map(steps)
  const total = routes.reduce((n, route) => n + route.length, 0)
  const duration = Math.min(quick ? 85 : 195, (quick ? 1000 : 3400) / total)
  const status = race.querySelector('.options button')
  status.disabled = true
  for (const [index, route] of routes.entries()) {
    const batch = batches[index]
    if (!field.isConnected || document.hidden) return
    onBatch(batch)
    for (const [i, frame] of route.entries()) {
      if (!field.isConnected || document.hidden) return
      status.textContent = `第 ${i + 1} / ${route.length} 步`
      await advance(field, pieces, frame, duration)
      for (const { id, pos } of frame) {
        const label = pos === FINISH ? '冲线' : pos ? `第 ${pos} 格` : '起点'
        race.querySelector(`.runner[data-do="info:${id}"] small`).textContent = label
      }
    }
    if (index + 1 < routes.length || batch.some((m) => m.to === FINISH))
      await new Promise((resolve) => setTimeout(resolve, duration))
  }
}

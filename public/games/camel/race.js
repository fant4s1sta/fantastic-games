import { createRacer, names } from './art.js'
import { feet, heading, lane, positions, riderStep, spriteHeight, width } from './track.js'

const mix = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)
const arch = (t) => 4 * t * (1 - t)
const tileTime = 0.68
const transform = (el, x, y, scale = 1) =>
  el.setAttribute('transform', `translate(${x} ${y}) scale(${scale})`)

// Reconstruct only a single, confirmed roll. Never play a guessed route
// when reconnecting to a snapshot that skipped turns.
export function route(previous, g) {
  const e = g.last
  if (!previous || e?.op !== 0 || previous.winners) return null
  if (g.turn !== (previous.turn + 1) % g.seats.length) return null
  const before = positions(previous.track),
    after = positions(g.track)
  const start = before[e.target],
    end = after[e.target]
  const dir = e.target >= 5 ? -1 : 1
  const landing = start.space + dir * e.value
  if (Math.min(17, Math.max(0, landing + dir * e.hit)) !== end.space) return null
  const group = previous.track[start.space].slice(start.level)
  if (!group.every((c, i) => g.track[end.space][end.level + i] === c)) return null
  if (before.some((p, c) => !group.includes(c) && after[c].space !== p.space)) return null
  return { before, after, group, start, end, landing, hit: e.hit, dir }
}

// Follow the same curve as the road. Interpolate any small lane offsets
// used to separate adjacent stacks, returning to the centre at a tile.
function along(from, to, t) {
  const a = feet(lane(from.space)),
    b = feet(lane(to.space))
  const space = mix(lane(from.space), lane(to.space), t)
  const p = feet(space)
  return {
    space,
    x: p.x + mix(from.x - a.x, to.x - b.x, t),
    y: p.y + mix(from.y - a.y, to.y - b.y, t),
  }
}

export function travel(move, t) {
  const { start, end, hit, landing } = move
  if (!hit) return along(start, end, ease(t))
  const tile = { ...feet(landing), space: landing }
  return t < tileTime
    ? along(start, tile, ease(t / tileTime))
    : along(tile, end, ease((t - tileTime) / (1 - tileTime)))
}

export function createRace(svg) {
  svg.innerHTML = `
    <g class="shadows">${names.map(() => '<g><ellipse fill="#9e4d22" opacity=".52"/></g>').join('')}</g>
    <g class="runners">${names.map((_, c) => `<g data-runner="${c}"></g>`).join('')}</g>
    <g class="dust"></g><g class="prize"></g>`
  const shadows = svg.querySelector('.shadows').children
  const runners = svg.querySelector('.runners')
  const actors = Array.from(runners.children)
  const pose = actors.map(createRacer)
  const headings = []
  const dust = svg.querySelector('.dust')
  const prize = svg.querySelector('.prize')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let frame

  function paint(poses) {
    poses.forEach(({ space, x, y, scale, level, phase, shadowY }, c) => {
      const at = lane(space)
      if (headings[c] !== at || phase != null) {
        const direction = heading(at, c)
        pose[c](direction, phase)
        headings[c] = phase == null ? at : null
        const shadow = shadows[c].firstElementChild
        shadow.setAttribute('rx', 47 + 36 * Math.abs(direction.side))
        shadow.setAttribute('ry', 17 + 11 * Math.abs(direction.toward))
        shadow.setAttribute('transform', `skewY(${32 * direction.side * direction.toward})`)
      }
      transform(actors[c], x, y, scale)
      transform(shadows[c], x, shadowY ?? y, level === 0 ? scale : 0)
    })
  }

  function rest(layout) {
    cancelAnimationFrame(frame)
    actors.forEach((actor) => actor.classList.remove('running', 'riding'))
    dust.replaceChildren()
    prize.replaceChildren()
    // Draw distant groups first, then the nearer ones, riders above carriers.
    const ordered = layout.map((p, c) => ({ c, depth: feet(p.space).y, level: p.level }))
    ordered.sort((a, b) => a.depth - b.depth || a.level - b.level)
    for (const { c } of ordered) runners.append(actors[c])
    paint(layout)
  }

  function run(move) {
    const { group, before, after, start, end, landing, hit, dir } = move
    rest(before)
    group.forEach((c, i) => {
      actors[c].classList.add(i ? 'riding' : 'running')
      runners.append(actors[c])
    })
    dust.innerHTML = Array.from(
      { length: 6 },
      (_, i) => `<circle r="${6 + i * 2}" fill="#fff9d4"/>`,
    ).join('')
    if (hit)
      prize.innerHTML =
        '<circle r="27" fill="#ffda27" stroke="#89401e" stroke-width="5"/><text y="11" fill="#633118" font-size="32" font-weight="900" text-anchor="middle">+1</text>'
    const duration = hit ? 760 : 650
    const begin = performance.now()
    function update(time) {
      const t = Math.max(0, Math.min(1, (time - begin) / duration))
      if (t === 1) return rest(after)
      const base = travel(move, t)
      const bounce = hit ? Math.max(0, (t - tileTime) / (1 - tileTime)) : 0
      // Limit the leap as a group so the top rider stays in frame.
      const leap =
        arch(t) * (start.level || end.level ? 44 : 16) +
        32 * arch(bounce) +
        7 * Math.abs(Math.sin(t * Math.PI * 4))
      const stackScale = mix(start.scale, end.scale, ease(t))
      const floor = Math.max(spriteHeight(group.length) * stackScale + 4, base.y - leap)
      const ground = feet(base.space)
      base.x = Math.max(98 * stackScale, Math.min(width - 98 * stackScale, base.x))
      const poses = before.map((p, c) => {
        const q = after[c]
        const scale = mix(p.scale, q.scale, ease(t))
        const rider = group.indexOf(c)
        if (rider < 0) {
          const lift = hit < 0 && q.level > p.level ? 46 * arch(bounce) : 0
          return { ...q, x: mix(p.x, q.x, ease(t)), y: mix(p.y, q.y, ease(t)) - lift, scale }
        }
        return {
          ...base,
          y: floor - rider * riderStep * scale,
          scale,
          level: rider,
          shadowY: ground.y,
          phase: rider ? null : (base.space - lane(start.space)) * dir * 10,
        }
      })
      paint(poses)
      const behind = feet(base.space - 0.32 * dir)
      Array.from(dust.children).forEach((dot, i) => {
        const age = (t * 2 + i / 6) % 1
        transform(
          dot,
          base.x + (behind.x - ground.x) * (1 + age),
          ground.y + (behind.y - ground.y) * (1 + age) - 25 * age * age,
          age,
        )
        dot.setAttribute('opacity', arch(t) * (1 - age))
      })
      if (hit) {
        const p = feet(landing)
        transform(prize, p.x, p.y - 72 - 75 * bounce)
        prize.setAttribute('opacity', arch(bounce))
      }
      frame = requestAnimationFrame(update)
    }
    frame = requestAnimationFrame(update)
  }

  function show(g, previous) {
    const move = route(previous, g)
    if (move && !reduced.matches) run(move)
    else rest(positions(g.track))
  }
  return { show }
}

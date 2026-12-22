import { names, racer } from './art.js'
import { finish, landscape } from './desert.js'

const step = 192
const ground = 439
const mix = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)
const arch = (t) => 4 * t * (1 - t)
const transform = (el, x, y = 0, scale = 1) =>
  el.setAttribute('transform', `translate(${x} ${y}) scale(${scale})`)

// The camera can look across the line in either direction. Slots 0 and 17
// are reserved for finishers and must stay distinct from spaces 16 and 1.
export function distance(x, center, period = 16) {
  return x - center - period * Math.round((x - center) / period)
}

export function positions(track) {
  const result = []
  track.forEach((stack, x) => {
    if (!stack?.length) return
    const scale = Math.min(1, 402 / (150 + 102 * (stack.length - 1)))
    stack.forEach((c, i) => {
      result[c] = { x, y: ground - i * 102 * scale, scale, level: i }
    })
  })
  return result
}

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
  const landing = start.x + dir * e.value
  if (Math.min(17, Math.max(0, landing + dir * e.hit)) !== end.x) return null
  const group = previous.track[start.x].slice(start.level)
  if (!group.every((c, i) => g.track[end.x][end.level + i] === c)) return null
  if (before.some((p, c) => !group.includes(c) && after[c].x !== p.x)) return null
  return { before, after, group, start, end, landing, hit: e.hit, dir }
}

const slots = Array.from({ length: 16 }, (_, i) => i + 1)
const trackMarks = slots
  .map(
    (x) => `<g>
  <path d="M-94 459l-8 25" stroke="#fff4c0" stroke-width="7"/>
  <text y="526" text-anchor="middle" fill="#653629" font-family="Arial,sans-serif" font-size="32" font-weight="900">${x}</text>
</g>`,
  )
  .join('')

function spectators(g) {
  return g.seats
    .map((p, i) =>
      p.space
        ? `<g data-space="${p.space}">
    <ellipse rx="62" ry="13" fill="#c97b32" opacity=".6"/>
    <path d="M0 0v-76" stroke="#653125" stroke-width="16"/>
    <g transform="translate(0 -78) rotate(-6)" stroke="#352238" stroke-width="5">
      <rect x="-51" y="-44" width="102" height="94" rx="14" fill="${p.face > 0 ? '#5ff0b1' : '#ff756c'}"/>
      <text text-anchor="middle" y="-9" stroke="none" fill="#251d2b" font-weight="900" font-size="30">${i + 1}号</text>
      <text text-anchor="middle" y="35" stroke="none" fill="#251d2b" font-size="47" font-family="Arial,sans-serif" font-weight="900">${p.face > 0 ? '+1' : '−1'}</text>
    </g></g>`
        : '',
    )
    .join('')
}

export function createRace(svg) {
  svg.innerHTML = `${landscape}${finish}
    <g class="marks">${trackMarks}</g>
    <g class="signs"></g>
    <g class="shadows"></g>
    <g class="runners">${names.map((_, c) => racer(c)).join('')}</g>
    <g class="dust"></g><g class="prize"></g>`
  const layers = ['hills', 'crowd', 'gravel'].map((id) => svg.querySelector(`[data-layer="${id}"]`))
  const line = svg.querySelector('.finish')
  const marks = svg.querySelector('.marks').children
  const signs = svg.querySelector('.signs')
  const shadows = svg.querySelector('.shadows')
  const runners = svg.querySelector('.runners')
  const actors = Array.from(runners.children)
  const dust = svg.querySelector('.dust')
  const prize = svg.querySelector('.prize')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let frame,
    center = 2,
    game,
    layout,
    period = 16

  function screen(x) {
    return 480 + distance(x, center, period) * step
  }

  function camera(x) {
    center = x
    for (const [i, speed] of [23, 91, step].entries()) {
      transform(layers[i], -(((((center - 2) * speed) % 960) + 960) % 960))
    }
    transform(line, screen(game.track[17]?.length ? 16.5 : 0.5))
    slots.forEach((n) => transform(marks[n - 1], screen(n)))
    for (const sign of signs.children) transform(sign, screen(+sign.dataset.space), ground)
  }

  function paint(poses) {
    poses.forEach(({ x, y, scale }, c) => transform(actors[c], screen(x), y, scale))
    for (const shadow of shadows.children)
      transform(shadow, screen(poses[+shadow.dataset.base].x), ground)
  }

  function rest() {
    cancelAnimationFrame(frame)
    actors.forEach((actor) => actor.classList.remove('running', 'riding'))
    dust.replaceChildren()
    prize.replaceChildren()
    signs.innerHTML = spectators(game)
    shadows.innerHTML = layout
      .map(({ level, scale }, c) =>
        level
          ? ''
          : `<ellipse data-base="${c}" rx="${82 * scale}" ry="13" fill="#ac5c29" opacity=".52"/>`,
      )
      .join('')
    // Draw feet first and the top rider last, even after a boo.
    for (const stack of game.track) for (const c of stack || []) runners.append(actors[c])
    camera(center)
    paint(layout)
  }

  function animate(ms, tick, done) {
    const start = performance.now()
    function update(time) {
      const t = Math.max(0, Math.min(1, (time - start) / ms))
      tick(t)
      if (t < 1) frame = requestAnimationFrame(update)
      else done()
    }
    frame = requestAnimationFrame(update)
  }

  function lookAt(x) {
    rest()
    const from = center,
      delta = distance(x, from, period)
    if (reduced.matches || Math.abs(delta) > 5) {
      camera(x)
      paint(layout)
      return
    }
    animate(
      350,
      (t) => {
        camera(from + delta * ease(t))
        paint(layout)
      },
      rest,
    )
  }

  function run(move) {
    const { group, before, after, start, end, landing, hit, dir } = move
    const focus = end.x
    const takeoff = start.x + dir * 0.65
    const delta = distance(start.x, center)
    const from = Math.abs(delta) > 1.7 || game.winners ? takeoff : start.x - delta
    group.forEach((c, i) => {
      actors[c].classList.add(i ? 'riding' : 'running')
      runners.append(actors[c])
    })
    dust.innerHTML = Array.from(
      { length: 6 },
      (_, i) => `<circle r="${8 + i * 2}" fill="#fff2ba"/>`,
    ).join('')
    if (hit)
      prize.innerHTML =
        '<circle r="27" fill="#ffda27" stroke="#89401e" stroke-width="5"/><text y="11" fill="#633118" font-size="32" font-weight="900" text-anchor="middle">+1</text>'
    const split = hit ? 0.68 : 1
    animate(
      hit ? 760 : 620,
      (t) => {
        const u = Math.min(1, t / split)
        const bounce = hit ? Math.max(0, (t - split) / (1 - split)) : 0
        const x = hit
          ? mix(start.x, landing, ease(u)) + dir * hit * ease(bounce)
          : mix(start.x, end.x, ease(u))
        camera(mix(from, focus, ease(t)))
        const poses = before.map((p, c) => {
          const q = after[c]
          const moving = group.includes(c)
          const lift = hit < 0 && !moving && q.level > p.level ? 65 * arch(bounce) : 0
          const y = mix(p.y, q.y, ease(t)) - lift
          if (!moving) return { ...q, y, scale: mix(p.scale, q.scale, t) }
          const leap = arch(u) * (start.level || end.level ? 72 : 24) + 54 * arch(bounce)
          return {
            x,
            y: Math.max(
              158 * mix(p.scale, q.scale, t),
              y - leap - 9 * Math.abs(Math.sin(t * Math.PI * 4)),
            ),
            scale: mix(p.scale, q.scale, t),
          }
        })
        paint(poses)
        Array.from(dust.children).forEach((dot, i) => {
          const age = (t * 2 + i / 6) % 1
          transform(dot, screen(x) - dir * (55 + 115 * age), ground - 9 - 44 * age * age, age)
          dot.setAttribute('opacity', arch(t) * (1 - age))
        })
        if (hit) {
          transform(prize, screen(landing), ground - 150 - 130 * bounce)
          prize.setAttribute('opacity', arch(bounce))
        }
      },
      () => {
        center = focus
        rest()
      },
    )
  }

  function show(g, previous) {
    drag = null
    const move = route(previous, g)
    if (game) rest()
    game = g
    // Insert a separate finish position only after the race, so a camel
    // still waiting on space 1 cannot cover one that just crossed from 16.
    period = g.winners ? 17 : 16
    layout = positions(g.track)
    if (g.winners && !move) center = g.track[17]?.length ? 17 : 0
    else if (!previous) center = layout[g.last?.op === 0 ? g.last.target : 0].x
    if (!g.last) center = 1
    if (move && !reduced.matches) run(move)
    else {
      if (move) center = move.end.x
      rest()
      if (previous && g.last?.op === 2) lookAt(g.last.target)
    }
  }
  let drag
  svg.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return
    drag = { x: e.clientX, from: center }
    svg.setPointerCapture(e.pointerId)
  })
  svg.addEventListener('pointermove', (e) => {
    if (!drag || !e.isPrimary) return
    const dx = e.clientX - drag.x
    if (!drag.active) {
      if (Math.abs(dx) < 6) return
      rest()
      drag.active = true
    }
    camera(drag.from - (dx * 960) / (step * svg.clientWidth))
    paint(layout)
  })
  svg.addEventListener('lostpointercapture', (e) => {
    if (!e.isPrimary) return
    if (drag?.active) lookAt(Math.round(center))
    drag = null
  })
  return { show, lookAt }
}

// A lap is 16 equal angular steps. The front straight is nearest the
// viewer. 0 and 17 are the server's separate, post-finish stacks.
export const slots = Array.from({ length: 16 }, (_, i) => i + 1)
export const width = 1000
export const height = 790

export function point(space, radius = 1) {
  const angle = ((space - 0.5) * Math.PI) / 8
  const depth = Math.cos(angle)
  return {
    x: 500 - 380 * radius * Math.sin(angle) * (1 + 0.09 * radius * depth),
    y: 445 + 211 * radius * depth,
    depth,
  }
}

export function label(space) {
  // At the bends keep the numbers on the outside, clear of the next stack.
  const index = Math.min(space, 17 - space)
  const [x, y] = [
    null,
    [412, 715],
    [259, 681],
    [110, 614],
    [35, 516],
    [34, 412],
    [58, 301],
    [328, 331],
    [433, 297],
  ][index]
  return { x: space <= 8 ? x : width - x, y }
}
export const feet = (space) => {
  const p = point(space)
  return { ...p, y: p.y + 18 }
}

export const riderStep = 104
export const spriteHeight = (count) => 158 + (count - 1) * riderStep

// A finisher stops just across the stripe instead of covering a runner
// still on the other side. Keep both edge spaces in the normal layout.
export const lane = (space) => (space === 0 ? 0.44 : space === 17 ? 16.56 : space)

// Try a few footholds across each lane. Fixed bounds keep the numbered
// controls clear and the hooves near the ground mark for that space.
const signs = slots.map(label)
function options(space, count) {
  const foot = feet(lane(space))
  const h = spriteHeight(count)
  const choices = []
  const finish = space === 0 || space === 17
  for (const dx of finish ? [0] : [0, 16, -16, 32, -32, 48, -48, 64, -64]) {
    for (const dy of [0, 14, -14, 28]) {
      const x = foot.x + dx,
        y = foot.y + dy
      let max = Math.min(0.64 + 0.09 * foot.depth, (y - 10) / h, (Math.min(x, width - x) - 7) / 98)
      for (const sign of signs) {
        if (y < sign.y - 30) continue
        max = Math.min(max, Math.max((Math.abs(x - sign.x) - 29) / 89, (y - sign.y - 28) / h))
      }
      if (max < 0.31) continue
      choices.push({ space, x, y, max, h, cost: 0.0016 * (Math.abs(dx) + Math.abs(dy)) })
    }
  }
  return choices.sort((a, b) => a.cost - b.cost)
}
const cache = new Map()
function choices(space, count) {
  const key = space * 8 + count
  if (!cache.has(key)) cache.set(key, options(space, count))
  return cache.get(key)
}

// Search near the lane centre first. Look ahead before settling on a
// footprint so a deep stack on the near bend still has room to stand.
function clearance(a, b) {
  return Math.max((Math.abs(a.x - b.x) - b.scale * 92 - 1) / 92, (a.y - b.y - 3) / a.h)
}
function arrange(groups, minimum, cap = 1) {
  const placed = []
  const remaining = groups.map((g) => choices(g.space, g.stack.length))
  for (const [index, options] of remaining.entries()) {
    let best
    for (const candidate of options) {
      let scale = Math.min(candidate.max, cap)
      for (const p of placed) scale = Math.min(scale, clearance(candidate, p))
      if (scale < minimum) continue
      const score = scale - candidate.cost
      if (best && score <= best.score) continue
      const current = { ...candidate, scale, score }
      // Reserve space for each group that has yet to be drawn.
      if (
        remaining
          .slice(index + 1)
          .some((cols) => !cols.some((p) => p.max >= minimum && clearance(p, current) >= minimum))
      )
        continue
      best = current
    }
    if (!best) return null
    placed.push(best)
    for (let j = index + 1; j < remaining.length; j++) {
      remaining[j] = remaining[j].filter((p) => clearance(p, best) >= minimum)
    }
  }
  return placed
}

export function positions(track) {
  const groups = []
  for (const [space, stack] of track.entries()) {
    if (stack?.length) groups.push({ space, stack, depth: feet(space).y })
  }
  groups.sort((a, b) => a.depth - b.depth)
  const placed =
    arrange(groups, 0.45) ||
    arrange(groups, 0.38) ||
    arrange(groups, 0.35, 0.47) ||
    arrange(groups, 0.32, 0.38) ||
    groups.map((g) => ({ ...feet(lane(g.space)), scale: 0.31 }))
  const result = []
  groups.forEach(({ space, stack }, i) => {
    const { x, y, scale } = placed[i]
    stack.forEach((c, level) => {
      result[c] = { space, x, y: y - level * riderStep * scale, scale, level }
    })
  })
  return result
}

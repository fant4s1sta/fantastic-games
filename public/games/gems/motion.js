// Compare public snapshots so local selections, rejected actions and duplicate
// updates never trigger a transfer. An opponent's blind draw stays face down.
export function transfers(before, after) {
  const seat = before.turn
  const prev = before.seats[seat]
  const next = after.seats[seat]
  const moves = []
  next.gems.forEach((n, i) => {
    for (let j = prev.gems[i]; j < n; j++) moves.push({ token: i })
  })
  if ((next.cards?.length || 0) > (prev.cards?.length || 0)) {
    const card = next.cards.at(-1)
    moves.push({ card: card.id, bonus: card.color })
  } else if (next.held > prev.held) {
    const face = before.market.find((c, i) => c && after.market[i]?.id !== c.id)
    const tier = before.left.findIndex((n, i) => after.left[i] < n)
    if (face || tier >= 0) moves.push({ card: face?.id ?? -tier - 1 })
  }
  return moves
}

export function prepareMotion(before, after, me, finished) {
  document.querySelectorAll('.flight').forEach((ghost) => ghost.remove())
  if (
    document.hidden ||
    !Element.prototype.animate ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return
  const seat = before.turn
  const player = finished ? `[data-seat="${seat}"]` : `[data-player="${seat}"]`
  const moves = transfers(before, after).map(({ token, card, bonus }) => {
    const source = document.querySelector(
      token != null ? `[data-token="${token}"] .gem` : `[data-card="${card}"]`,
    )
    if (!source) return null
    let to = player
    if (seat === me && !finished) {
      if (token != null) to = `[data-owned="${token}"]`
      else if (bonus != null) to = `[data-bonus="${bonus}"]`
      else to = `.reserved [data-card="${after.hand.at(-1).id}"]`
    }
    return { source, rect: source.getBoundingClientRect(), to }
  })
  // The board is replaced on every render. Capture the origin first, then
  // measure the destination after the new cards and counts have been drawn.
  return () =>
    moves.forEach((move, i) => {
      if (!move) return
      const dest = document.querySelector(move.to)
      if (!dest) return
      const { source, rect } = move
      const target = dest.getBoundingClientRect()
      const dx = target.left + target.width / 2 - rect.left - rect.width / 2
      const dy = target.top + target.height / 2 - rect.top - rect.height / 2
      const ghost = source.cloneNode(true)
      ghost.inert = true
      ghost.setAttribute('aria-hidden', 'true')
      ghost.removeAttribute('data-card')
      ghost.removeAttribute('aria-pressed')
      ghost.classList.add('flight')
      Object.assign(ghost.style, {
        left: rect.left + 'px',
        top: rect.top + 'px',
        width: rect.width + 'px',
        height: rect.height + 'px',
      })
      document.body.append(ghost)
      const delay = i * 68
      const flight = ghost.animate(
        [
          { transform: 'scale(1)' },
          {
            transform: `translate(${dx * 0.4}px,${dy * 0.4 - 32}px) scale(1.24) rotate(-7deg)`,
            offset: 0.42,
          },
          { transform: `translate(${dx}px,${dy}px) scale(.55)`, opacity: 0.3 },
        ],
        { duration: 410, delay, fill: 'both', easing: 'ease-in-out' },
      )
      flight.onfinish = flight.oncancel = () => ghost.remove()
      dest.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.13)', filter: 'brightness(1.25)' },
          { transform: 'scale(1)' },
        ],
        { duration: 230, delay: delay + 340 },
      )
    })
}

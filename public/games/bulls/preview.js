// Preview only. Earlier plays (including bells) can still change the destination.
export function target(rows, card) {
  let best = -1
  rows.forEach((row, i) => {
    const tail = row.at(-1)
    if (tail < card && (best < 0 || tail > rows[best].at(-1))) best = i
  })
  return best
}

export function heads(card) {
  if (card === 55) return 7
  if (card % 11 === 0) return 5
  if (card % 10 === 0) return 3
  return card % 5 === 0 ? 2 : 1
}

export const cost = (row) => row.reduce((sum, card) => sum + heads(card), 0)

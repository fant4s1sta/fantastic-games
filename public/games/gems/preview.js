// Show the same discount and wildcard payment as the server.
export function payment(player, card, substitutions = []) {
  const pay = []
  let left = player.gems[5]
  let missing = 0
  for (const [i, n] of card.cost.entries()) {
    const price = Math.max(0, n - player.bonus[i])
    pay.push(Math.min(price, player.gems[i]))
    const short = price - pay[i]
    missing += Math.max(0, short - left)
    left = Math.max(0, left - short)
  }
  pay.push(player.gems[5] - left)
  for (const i of substitutions) {
    pay[i]--
    pay[5]++
  }
  return { pay, missing }
}

export function differentCount(supply) {
  return Math.min(3, supply.slice(0, 5).filter(Boolean).length)
}

export function canTake(supply, ids) {
  if (!ids.length || ids.some((i) => i >= 5 || !supply[i])) return false
  if (ids.length === 2 && ids[0] === ids[1]) return supply[ids[0]] >= 4
  return ids.length === differentCount(supply) && new Set(ids).size === ids.length
}

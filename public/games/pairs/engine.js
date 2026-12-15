export function initial(mode, random = Math.random) {
  const deck = Array.from({ length: 16 }, (_, i) => i % 8)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return { mode, deck, turn: 0, matched: [], revealed: [], score: [0, 0], moves: 0 }
}

export function flip(state, at) {
  const { revealed, matched, deck } = state
  if (
    !Number.isInteger(at) ||
    at < 0 ||
    at >= deck.length ||
    matched.includes(at) ||
    revealed.includes(at) ||
    revealed.length === 2
  )
    return state
  if (!revealed.length) return { ...state, revealed: [at] }
  const pair = [revealed[0], at]
  const next = { ...state, moves: state.moves + 1, revealed: pair }
  if (deck[pair[0]] === deck[at]) {
    next.matched = matched.concat(pair)
    next.revealed = []
    next.score = [...state.score]
    next.score[state.turn]++
  }
  return next
}
export function hide(state) {
  return state.revealed.length === 2
    ? { ...state, revealed: [], turn: state.mode === 'double' ? 1 - state.turn : 0 }
    : state
}

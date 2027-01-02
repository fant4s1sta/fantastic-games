// Package skull implements the shared rules for human and computer seats.
package skull

import (
	"crypto/rand"
	"math/big"
	"slices"
	"time"
)

const (
	hidden = iota
	flower
	skull
	chance
)

// Wire actions are [operation, argument]. Only private hand indices or public
// seat numbers are accepted, never a client-supplied card value.
const (
	play = iota
	bid
	pass
	flip
	discard
	nominate
)

type player struct {
	deck, hand, pile, shown []int
	score                   int
	passed                  bool
}

type Game struct {
	players                                        []player
	blind                                          []int // shuffled deck indices, never sent to a client
	variant                                        bool
	phase                                          string
	round, first, turn, high, leader, safe, winner int
	last                                           *result
}

type result struct {
	Challenger int `json:"challenger"`
	Source     int `json:"source"` // -1 for a successful challenge
	Bid        int `json:"bid"`
	Lost       int `json:"-"`
}

func random(n int) int {
	v, err := rand.Int(rand.Reader, big.NewInt(int64(n)))
	if err != nil {
		panic(err)
	}
	return int(v.Int64())
}

func New(n int, variant bool) *Game {
	g := &Game{players: make([]player, n), variant: variant, winner: -1}
	for i := range g.players {
		g.players[i].deck = []int{flower, flower, flower, skull}
	}
	g.begin(random(n))
	return g
}

func (g *Game) begin(first int) {
	g.blind = nil
	g.round++
	g.phase, g.first, g.turn = "opening", first, -1
	g.high, g.leader, g.safe = 0, -1, 0
	for i := range g.players {
		p := &g.players[i]
		p.hand = slices.Clone(p.deck)
		p.pile, p.shown, p.passed = nil, nil, false
	}
}

func (g *Game) Finished() bool     { return g.winner >= 0 }
func (g *Game) Rename(int, string) {}
func (g *Game) Close()             {}

func (g *Game) ready(i int) bool {
	if g.Finished() {
		return false
	}
	if g.turn >= 0 {
		return i == g.turn
	}
	p := g.players[i]
	return i != g.first && len(p.deck) > 0 && len(p.pile) == 0
}

func (g *Game) total() int {
	n := 0
	for _, p := range g.players {
		n += len(p.pile) + len(p.shown)
	}
	return n
}

func (g *Game) next() {
	for {
		g.turn = (g.turn + 1) % len(g.players)
		p := g.players[g.turn]
		if len(p.deck) > 0 && !p.passed {
			break
		}
	}
	if g.turn == g.leader {
		g.phase = "flip"
	}
}

func (g *Game) Act(i int, action any, _ time.Time) bool {
	a, ok := action.([]int)
	if !ok || len(a) != 2 || i < 0 || i >= len(g.players) || !g.ready(i) || a[1] < 0 {
		return false
	}
	p := &g.players[i]
	op, x := a[0], a[1]
	switch op {
	case play:
		if (g.phase != "opening" && g.phase != "place") || x >= len(p.hand) {
			return false
		}
		p.pile = append(p.pile, p.hand[x])
		p.hand = slices.Delete(p.hand, x, x+1)
		if g.phase == "place" {
			g.next()
		} else if i == g.first {
			g.phase = "place"
		} else {
			for j := range g.players {
				if g.ready(j) {
					return true
				}
			}
			g.turn = g.first
		}
	case bid:
		if (g.phase != "place" && g.phase != "bid") || x <= g.high || x > g.total() {
			return false
		}
		g.high, g.leader = x, i
		if x == g.total() {
			g.phase = "flip"
		} else {
			g.phase = "bid"
			g.next()
		}
	case pass:
		if g.phase != "bid" || x != 0 {
			return false
		}
		p.passed = true
		g.next()
	case flip:
		if g.phase != "flip" || x >= len(g.players) || len(g.players[x].pile) == 0 || (x != i && len(p.pile) > 0) {
			return false
		}
		g.reveal(x)
	case discard:
		if g.phase != "discard" || x >= len(g.players[g.leader].deck) {
			return false
		}
		if i != g.leader {
			x = g.blind[x]
		}
		g.lose(x)
	case nominate:
		if g.phase != "nominate" || x >= len(g.players) || len(g.players[x].deck) == 0 {
			return false
		}
		g.begin(x)
	default:
		return false
	}
	return true
}

func (g *Game) reveal(source int) {
	p := &g.players[source]
	last := len(p.pile) - 1
	card := p.pile[last]
	p.pile = p.pile[:last]
	p.shown = append(p.shown, card)
	if card == skull {
		g.phase, g.turn = "discard", source
		g.last = &result{Challenger: g.leader, Source: source, Bid: g.high}
		deck := g.players[g.leader].deck
		if len(deck) == 1 || slices.Contains(deck, chance) {
			g.lose(0)
		} else if source != g.leader {
			g.blind = make([]int, len(deck))
			for i := range deck {
				j := random(i + 1)
				g.blind[i] = g.blind[j]
				g.blind[j] = i
			}
		}
		return
	}
	g.safe++
	if g.safe == g.high {
		g.last = &result{Challenger: g.leader, Source: -1, Bid: g.high}
		g.players[g.leader].score++
		g.settle(g.leader)
	}
}

func (g *Game) lose(index int) {
	p := &g.players[g.leader]
	g.last.Lost = p.deck[index]
	p.deck = slices.Delete(p.deck, index, index+1)
	g.settle(g.turn)
}

func (g *Game) settle(source int) {
	alive, only := 0, -1
	for i := range g.players {
		p := &g.players[i]
		// A borrowed flower always expires, even if it was never played.
		p.deck = slices.DeleteFunc(p.deck, func(c int) bool { return c == chance })
		if len(p.deck) > 0 {
			alive++
			only = i
		}
	}
	p := &g.players[g.leader]
	if p.score == 2 || alive == 1 {
		g.phase, g.winner = "finished", g.leader
		if alive == 1 {
			g.winner = only
		}
		return
	}
	if len(p.deck) > 0 {
		if g.variant && g.last.Lost != 0 && len(p.deck) == 1 {
			p.deck = append(p.deck, chance)
		}
		g.begin(g.leader)
	} else if source == g.leader {
		g.phase = "nominate"
	} else {
		g.begin(source)
	}
}

// View exposes public stacks bottom first. A borrowed flower has a
// distinguishable back. Private discards never enter another seat's history.
func (g *Game) View(i int) any {
	seats := make([]map[string]any, len(g.players))
	for j, p := range g.players {
		pile := make([]int, len(p.pile))
		for k, c := range p.pile {
			if i == j || c == chance {
				pile[k] = c
			}
		}
		seats[j] = map[string]any{"score": p.score, "count": len(p.deck), "passed": p.passed,
			"pile": pile, "shown": p.shown, "ready": g.ready(j), "bonus": slices.Contains(p.deck, chance)}
	}
	hand := g.players[i].hand
	if g.phase == "discard" || g.phase == "nominate" || g.Finished() {
		hand = g.players[i].deck
	}
	lost := hidden
	if g.last != nil && g.last.Challenger == i {
		lost = g.last.Lost
	}
	return map[string]any{"seats": seats, "hand": hand, "phase": g.phase, "first": g.first, "turn": g.turn,
		"round": g.round, "bid": g.high, "leader": g.leader, "safe": g.safe, "total": g.total(),
		"winner": g.winner, "last": g.last, "lost": lost}
}

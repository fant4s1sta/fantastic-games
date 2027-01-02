package skull

import (
	"slices"
	"time"
)

// Bots use their own cards, public stack sizes and visible bonus flowers.
func (g *Game) Auto(i int) bool {
	if !g.ready(i) {
		return false
	}
	p := g.players[i]
	move := func(op, x int) bool { return g.Act(i, []int{op, x}, time.Time{}) }
	switch g.phase {
	case "opening", "place", "bid":
		if g.phase == "opening" || (g.phase == "place" && len(p.hand) > 0 && random(100) < 52) {
			return move(play, random(len(p.hand)))
		}
		safe := len(p.pile)
		if k := slices.Index(p.pile, skull); k >= 0 {
			safe -= k + 1
		}
		// Sometimes bluff with a buried skull. Bid more boldly near a rival's win.
		limit := safe
		if safe == len(p.pile) {
			limit += random(3)
			if g.leader >= 0 && g.players[g.leader].score == 1 {
				limit++
			}
		} else if random(4) == 0 {
			limit++
		}
		if g.phase == "bid" && limit <= g.high {
			return move(pass, 0)
		}
		return move(bid, min(g.total(), max(g.high+1, limit)))
	case "discard":
		if i == g.leader {
			if k := slices.Index(p.deck, flower); k >= 0 && len(p.deck) > 2 {
				return move(discard, k)
			}
			return move(discard, len(p.deck)-1)
		}
		return move(discard, 0)
	case "flip", "nominate":
		if g.phase == "flip" && len(p.pile) > 0 {
			return move(flip, i)
		}
		var targets []int
		for j, q := range g.players {
			if g.phase == "nominate" {
				if len(q.deck) > 0 {
					targets = append(targets, j)
				}
			} else if n := len(q.pile); n > 0 {
				if q.pile[n-1] == chance {
					return move(flip, j)
				}
				targets = append(targets, j)
			}
		}
		target := targets[random(len(targets))]
		if g.phase == "nominate" {
			return move(nominate, target)
		}
		return move(flip, target)
	}
	return false
}

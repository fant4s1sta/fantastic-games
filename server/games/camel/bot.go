package camel

import (
	"math/rand/v2"
	"slices"
	"time"
)

const samples = 64

// Sample the remaining dice using the same movement rules as a real turn.
// No prediction cards or future rolls are consulted.
func (g *Game) outlook() (first, second, last [colors]int) {
	var remaining []int
	for d, v := range g.Dice {
		if v == 0 {
			remaining = append(remaining, d)
		}
	}
	for range samples {
		trial := *g
		trial.Seats = slices.Clone(g.Seats)
		for x, stack := range g.Track {
			trial.Track[x] = slices.Clone(stack)
		}
		rand.Shuffle(len(remaining), func(i, j int) { remaining[i], remaining[j] = remaining[j], remaining[i] })
		for _, d := range remaining[1:] {
			if d == gray {
				d = trial.crazy(black + rand.IntN(2))
			}
			trial.move(&event{Target: d, Value: 1 + rand.IntN(3)})
			if trial.crossed() {
				break
			}
		}
		order := trial.rank()
		first[order[0]]++
		second[order[1]]++
		last[order[colors-1]]++
	}
	return
}

func (g *Game) Auto(i int) bool {
	if g.Finished() || i != g.Turn {
		return false
	}
	play := func(a ...int) bool { return g.Act(i, a, time.Time{}) }
	p := g.Seats[i]
	first, second, last := g.outlook()
	if g.Leg >= 3 && rand.IntN(3) == 0 {
		for side, hits := range [][colors]int{first, last} {
			c := slices.Index(hits[:], slices.Max(hits[:]))
			if hits[c] >= samples/2 && p.cards[c] == 0 {
				return play(bet, c, side)
			}
		}
	}
	if len(g.Seats) >= 6 && p.Ally < 0 && rand.IntN(4) == 0 {
		for j, other := range g.Seats {
			if j != i && other.Ally < 0 && len(other.Tickets) > 0 {
				return play(ally, j)
			}
		}
	}
	// A roll is worth one coin. Take a ticket if its expected return is higher.
	pick, best := -1, samples
	for c, n := range g.Supply {
		if n == 0 {
			continue
		}
		gain := first[c]*values[len(values)-n] + second[c] - (samples - first[c] - second[c])
		if gain > best {
			pick, best = c, gain
		}
	}
	if pick >= 0 && rand.IntN(5) != 0 {
		return play(take, pick)
	}
	if p.Space == 0 && rand.IntN(6) == 0 {
		for from, stack := range g.Track {
			for _, c := range stack {
				if c < colors && g.Dice[c] == 0 {
					x := from + 1 + rand.IntN(3)
					if g.legal(i, x) {
						return play(place, x, 1-2*rand.IntN(2))
					}
				}
			}
		}
	}
	return play(roll)
}

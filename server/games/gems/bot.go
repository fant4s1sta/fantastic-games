package gems

import (
	"math/rand/v2"
	"time"
)

// Include only this seat's reservations. Prefer a purchase that scores now,
// then a discount which moves us closer to one of the remaining nobles.
func (g *Game) value(p player, c card) int {
	points := c.Points
	after := p.Bonus
	after[c.Color]++
	potential := 0
	for _, v := range g.Patrons {
		if v.eligible(after) {
			points += 3
			break
		}
		if v.Owner < 0 && p.Bonus[c.Color] < v.Need[c.Color] {
			potential += 3
		}
	}
	if g.Final {
		return points * 100
	}
	if p.Points+points >= goal {
		return 1000 + points*100
	}
	return 30 + points*24 + potential + max(0, 8-3*p.Bonus[c.Color])
}

func (g *Game) takes() [][]int {
	var choices [][]int
	for i, n := range g.Supply[:colors] {
		if n >= 4 {
			choices = append(choices, []int{i, i})
		}
	}
	for mask := 1; mask < 1<<colors; mask++ {
		var ids []int
		for i := range colors {
			if mask&(1<<i) != 0 {
				ids = append(ids, i)
			}
		}
		if g.canTake(ids) {
			choices = append(choices, ids)
		}
	}
	rand.Shuffle(len(choices), func(i, j int) { choices[i], choices[j] = choices[j], choices[i] })
	return choices
}

// Keep tokens needed for the closest affordable project. Gold is always
// at least as flexible as a regular gem.
func returns(p player, cards []card) []int {
	result := []int{giveBack}
	for p.excess() > 0 {
		best, color := -1, 0
		for i, n := range p.Gems {
			if n == 0 {
				continue
			}
			next := p
			next.Gems[i]--
			score := n
			if i != gold {
				score += 20
			}
			for _, c := range cards {
				_, missing := next.payment(c)
				score += max(0, 5-missing) * 2
				if missing == 0 {
					score += 100 + c.Points*10
				}
			}
			if score > best {
				best, color = score, i
			}
		}
		p.Gems[color]--
		result = append(result, color)
	}
	return result
}

func (g *Game) Auto(i int) bool {
	if g.Finished() || i != g.Turn {
		return false
	}
	act := func(a []int) bool { return g.Act(i, a, time.Time{}) }
	if len(g.Offers) > 0 {
		return act([]int{visit, g.Offers[0]})
	}
	p := g.Seats[i]
	var cards []card
	cards = append(cards, p.hand...)
	for _, c := range g.Market {
		if c != nil {
			cards = append(cards, *c)
		}
	}
	if g.Excess > 0 {
		return act(returns(p, cards))
	}
	best := -1
	var choice []int
	consider := func(score int, a []int) {
		if score > best {
			best, choice = score, a
		}
	}
	takes := g.takes()
	for _, ids := range takes {
		consider(0, append([]int{take}, ids...))
	}
	for j, c := range cards {
		_, missing := p.payment(c)
		value := g.value(p, c)
		if missing == 0 {
			consider(value, []int{buy, c.ID})
			continue
		}
		if j >= p.Held && p.Held < 3 {
			score := 1
			if g.Supply[gold] > 0 && missing == 1 && !g.Final {
				score = value/2 + 2
			}
			consider(score, []int{hold, c.ID})
		}
		if g.Final {
			continue
		}
		for _, ids := range takes {
			next := p
			for _, k := range ids {
				next.Gems[k]++
			}
			_, rest := next.payment(c)
			if rest < missing {
				consider(value/(2+rest)+2*(missing-rest), append([]int{take}, ids...))
			}
		}
	}
	return act(choice)
}

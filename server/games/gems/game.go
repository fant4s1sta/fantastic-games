// Package gems implements the base game of Splendor.
package gems

import (
	"math/rand/v2"
	"slices"
	"time"
)

const (
	colors = 5
	gold   = 5
	goal   = 15
	limit  = 10
)

// take and giveBack specify one color index per token. Negative hold IDs
// -1..-3 draw blind from a deck. Optional buy arguments replace additional
// colored payments with gold, one color index per substitution.
const (
	take = iota
	hold
	buy
	visit
	giveBack
)

type card struct {
	ID     int         `json:"id"`
	Color  int         `json:"color"`
	Tier   int         `json:"tier"`
	Points int         `json:"points"`
	Cost   [colors]int `json:"cost"`
}
type patron struct {
	Need  [colors]int `json:"need"`
	Owner int         `json:"owner"`
}
type player struct {
	Cards  []card          `json:"cards"`
	Gems   [colors + 1]int `json:"gems"`
	Bonus  [colors]int     `json:"bonus"`
	Held   int             `json:"held"`
	Points int             `json:"points"`
	Visits int             `json:"visits"`
	hand   []card
}
type Game struct {
	Seats   []player  `json:"seats"`
	Market  [12]*card `json:"market"`
	Left    [3]int    `json:"left"`
	Patrons []patron  `json:"patrons"`
	Round   int       `json:"round"`
	Turn    int       `json:"turn"`
	Offers  []int     `json:"offers"`
	Winners []int     `json:"winners"`
	Final   bool      `json:"final"`
	First   int       `json:"first"`
	Supply  [6]int    `json:"supply"`
	Excess  int       `json:"excess"`
	decks   [3][]card
}

func New(n, first int) *Game {
	g := &Game{Seats: make([]player, n), Round: 1, First: first, Turn: first, decks: decks()}
	for i := range colors {
		g.Supply[i] = [3]int{4, 5, 7}[n-2]
	}
	g.Supply[gold] = 5
	for tier, d := range g.decks {
		rand.Shuffle(len(d), func(i, j int) { d[i], d[j] = d[j], d[i] })
		for col := range 4 {
			g.Market[4*tier+col] = g.draw(tier)
		}
	}
	all := nobles()
	rand.Shuffle(len(all), func(i, j int) { all[i], all[j] = all[j], all[i] })
	g.Patrons = all[:n+1]
	return g
}

func (g *Game) draw(tier int) *card {
	d := g.decks[tier]
	if len(d) == 0 {
		return nil
	}
	g.decks[tier] = d[1:]
	g.Left[tier] = len(d) - 1
	return &d[0]
}

func (g *Game) View(i int) any {
	return struct {
		*Game
		Hand []card `json:"hand"`
	}{g, g.Seats[i].hand}
}
func (g *Game) Finished() bool     { return len(g.Winners) > 0 }
func (g *Game) Rename(int, string) {}
func (g *Game) Close()             {}

// Apply permanent discounts first, then pay in color before using gold.
func (p player) payment(c card) ([colors + 1]int, int) {
	var pay [colors + 1]int
	for i, cost := range c.Cost {
		need := max(0, cost-p.Bonus[i])
		pay[i] = min(p.Gems[i], need)
		pay[gold] += need - pay[i]
	}
	return pay, max(0, pay[gold]-p.Gems[gold])
}

func (g *Game) marketIndex(id int) int {
	return slices.IndexFunc(g.Market[:], func(c *card) bool { return c != nil && c.ID == id })
}

func (g *Game) reserve(p *player, id int) bool {
	if len(p.hand) >= 3 {
		return false
	}
	var c *card
	if id >= -3 && id < 0 {
		c = g.draw(-id - 1)
		if c == nil {
			return false
		}
	} else {
		slot := g.marketIndex(id)
		if slot < 0 {
			return false
		}
		c = g.Market[slot]
		g.Market[slot] = g.draw(c.Tier)
	}
	p.hand = append(p.hand, *c)
	p.Held++
	if g.Supply[gold] > 0 {
		g.Supply[gold]--
		p.Gems[gold]++
	}
	return true
}

func (g *Game) purchase(p *player, id int, replace []int) bool {
	slot := g.marketIndex(id)
	h := slices.IndexFunc(p.hand, func(c card) bool { return c.ID == id })
	var c card
	switch {
	case slot >= 0:
		c = *g.Market[slot]
	case h >= 0:
		c = p.hand[h]
	default:
		return false
	}
	pay, missing := p.payment(c)
	if missing > 0 {
		return false
	}
	for _, i := range replace {
		if i < 0 || i >= colors || pay[i] == 0 || pay[gold] >= p.Gems[gold] {
			return false
		}
		pay[i]--
		pay[gold]++
	}
	if slot >= 0 {
		g.Market[slot] = g.draw(c.Tier)
	} else {
		p.hand = slices.Delete(p.hand, h, h+1)
		p.Held--
	}
	for i, v := range pay {
		p.Gems[i] -= v
		g.Supply[i] += v
	}
	p.Bonus[c.Color]++
	p.Points += c.Points
	p.Cards = append(p.Cards, c)
	return true
}

func (p patron) eligible(b [colors]int) bool {
	if p.Owner >= 0 {
		return false
	}
	for i, v := range p.Need {
		if v > b[i] {
			return false
		}
	}
	return true
}

func (g *Game) award(i int) {
	g.Patrons[i].Owner = g.Turn
	g.Seats[g.Turn].Points += 3
	g.Seats[g.Turn].Visits++
	g.Offers = nil
}

func (p player) excess() int {
	total := 0
	for _, n := range p.Gems {
		total += n
	}
	return max(0, total-limit)
}

func transfer(from, to *[6]int, ids []int) bool {
	remaining := *from
	for _, i := range ids {
		if i < 0 || i >= len(remaining) || remaining[i] == 0 {
			return false
		}
		remaining[i]--
	}
	*from = remaining
	for _, i := range ids {
		to[i]++
	}
	return true
}

func (g *Game) canTake(ids []int) bool {
	available := 0
	for _, n := range g.Supply[:colors] {
		if n > 0 {
			available++
		}
	}
	var used [colors]bool
	for _, i := range ids {
		if i < 0 || i >= colors || g.Supply[i] == 0 {
			return false
		}
		if used[i] {
			return len(ids) == 2 && g.Supply[i] >= 4
		}
		used[i] = true
	}
	return len(ids) > 0 && len(ids) == min(3, available)
}

func (g *Game) Act(seat int, action any, _ time.Time) bool {
	a, ok := action.([]int)
	if !ok || len(a) < 2 || g.Finished() || seat != g.Turn {
		return false
	}
	op, x := a[0], a[1]
	p := &g.Seats[seat]
	switch {
	case g.Excess > 0:
		if op != giveBack || len(a)-1 != g.Excess || !transfer(&p.Gems, &g.Supply, a[1:]) {
			return false
		}
	case len(g.Offers) > 0:
		if op != visit || len(a) != 2 || !slices.Contains(g.Offers, x) {
			return false
		}
		g.award(x)
		g.advance()
		return true
	case op == take:
		if !g.canTake(a[1:]) || !transfer(&g.Supply, &p.Gems, a[1:]) {
			return false
		}
	case op == hold:
		if len(a) != 2 || !g.reserve(p, x) {
			return false
		}
	case op == buy:
		if !g.purchase(p, x, a[2:]) {
			return false
		}
	default:
		return false
	}
	g.Excess = p.excess()
	if g.Excess > 0 {
		return true
	}
	for i, v := range g.Patrons {
		if v.eligible(p.Bonus) {
			g.Offers = append(g.Offers, i)
		}
	}
	if len(g.Offers) > 1 {
		return true
	}
	if len(g.Offers) == 1 {
		g.award(g.Offers[0])
	}
	g.advance()
	return true
}

// Finish the current round, including any pending patron decision.
func (g *Game) advance() {
	if g.Seats[g.Turn].Points >= goal {
		g.Final = true
	}
	g.Turn = (g.Turn + 1) % len(g.Seats)
	if g.Turn != g.First {
		return
	}
	if !g.Final {
		g.Round++
		return
	}
	g.Turn = -1
	best, fewest := 0, 0
	for i, p := range g.Seats {
		if p.Points > best || p.Points == best && len(p.Cards) < fewest {
			best, fewest = p.Points, len(p.Cards)
			g.Winners = nil
		}
		if p.Points == best && len(p.Cards) == fewest {
			g.Winners = append(g.Winners, i)
		}
	}
}

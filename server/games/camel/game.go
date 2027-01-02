// Package camel runs a race for three to eight players.
package camel

import (
	"math/rand/v2"
	"slices"
	"time"
)

const (
	roll  = iota // [roll]
	take         // [take, color]
	place        // [place, space, +/-1]
	bet          // [bet, color, winner (0) or loser (1)]
	ally         // [ally, seat]
)

const (
	colors = 5
	gray   = colors
	black  = colors
	white  = black + 1
)

var values = [...]int{5, 3, 2, 2}

type ticket struct {
	Color int `json:"color"`
	Value int `json:"value"`
}

type player struct {
	Coins   int         `json:"coins"`
	Tickets []ticket    `json:"tickets"`
	Rolls   int         `json:"rolls"`
	Ally    int         `json:"ally"`
	Space   int         `json:"space"`
	Face    int         `json:"face"`
	cards   [colors]int // 0 in hand, 1 for winner, 2 for loser
}

type prediction struct {
	Seat   int `json:"seat"`
	Color  int `json:"color"`
	Points int `json:"points"`
}

type event struct {
	Seat   int `json:"seat"`
	Op     int `json:"op"`
	Target int `json:"target"`
	Value  int `json:"value"`
	Hit    int `json:"hit"`
	Owner  int `json:"owner"`
}

type settlement struct {
	Leg    int   `json:"leg"`
	Rank   []int `json:"rank"`
	Change []int `json:"change"`
	Bonus  []int `json:"bonus"`
}

type Game struct {
	// Stacks are bottom first. Slots 0 and 17 keep finishers beyond the
	// line, so the same ranking works in both directions.
	Track   [18][]int    `json:"track"`
	Seats   []player     `json:"seats"`
	Turn    int          `json:"turn"`
	Leg     int          `json:"leg"`
	Supply  [colors]int  `json:"supply"`
	Dice    [6]int       `json:"dice"`
	Last    *event       `json:"last"`
	Results []settlement `json:"results"`
	Winners []int        `json:"winners"`
	piles   [2][]prediction
}

func New(n, first int) *Game {
	g := &Game{Seats: make([]player, n), Turn: first}
	for i := range g.Seats {
		g.Seats[i].Coins = 3
	}
	for _, c := range rand.Perm(colors) {
		x := 1 + rand.IntN(3)
		g.Track[x] = append(g.Track[x], c)
	}
	for c := black; c <= white; c++ {
		x := 16 - rand.IntN(3)
		g.Track[x] = append(g.Track[x], c)
	}
	g.begin()
	return g
}

func (g *Game) begin() {
	g.Leg++
	g.Dice = [6]int{}
	for c := range g.Supply {
		g.Supply[c] = len(values)
	}
	for i, p := range g.Seats {
		g.Seats[i] = player{Coins: p.Coins, Ally: -1, cards: p.cards}
	}
}

func (g *Game) Finished() bool     { return len(g.Winners) > 0 }
func (g *Game) Rename(int, string) {}
func (g *Game) Close()             {}

func (g *Game) rank() []int {
	order := make([]int, 0, colors)
	for _, stack := range slices.Backward(g.Track[:]) {
		for _, c := range slices.Backward(stack) {
			if c < colors {
				order = append(order, c)
			}
		}
	}
	return order
}

func (g *Game) legal(i, x int) bool {
	if x < 2 || x > 16 || len(g.Track[x]) != 0 {
		return false
	}
	for j, p := range g.Seats {
		if p.Space == x || (i != j && (p.Space == x-1 || p.Space == x+1)) {
			return false
		}
	}
	return true
}

func (g *Game) View(i int) any {
	v := map[string]any{
		"race": g, "rank": g.rank(), "cards": g.Seats[i].cards,
		"counts": [2]int{len(g.piles[0]), len(g.piles[1])},
	}
	if g.Finished() {
		v["piles"] = g.piles
	} else if i == g.Turn {
		var spaces []int
		for x := 2; x <= 16; x++ {
			if g.legal(i, x) {
				spaces = append(spaces, x)
			}
		}
		v["spaces"] = spaces
	}
	return v
}

func (g *Game) Act(i int, action any, _ time.Time) bool {
	a, ok := action.([]int)
	if !ok || len(a) == 0 || g.Finished() || i != g.Turn || i < 0 || i >= len(g.Seats) {
		return false
	}
	p := &g.Seats[i]
	e := &event{Seat: i, Op: a[0]}
	switch a[0] {
	case roll:
		if len(a) != 1 {
			return false
		}
		var available []int
		for d, v := range g.Dice {
			if v == 0 {
				available = append(available, d)
			}
		}
		d := available[rand.IntN(len(available))]
		e.Target, e.Value = d, 1+rand.IntN(3)
		g.Dice[d] = e.Value
		if d == gray {
			e.Target = g.crazy(black + rand.IntN(2))
		}
		p.Rolls++
		g.move(e)
		if g.crossed() || len(available) == 2 {
			g.settle()
		}
	case take:
		if len(a) != 2 || a[1] < 0 || a[1] >= colors || g.Supply[a[1]] == 0 {
			return false
		}
		c := a[1]
		e.Target, e.Value = c, values[len(values)-g.Supply[c]]
		g.Supply[c]--
		p.Tickets = append(p.Tickets, ticket{c, e.Value})
	case place:
		if len(a) != 3 || !g.legal(i, a[1]) || (a[2] != 1 && a[2] != -1) {
			return false
		}
		p.Space, p.Face = a[1], a[2]
		e.Target, e.Value = p.Space, p.Face
	case bet:
		if len(a) != 3 || a[1] < 0 || a[1] >= colors || p.cards[a[1]] != 0 || a[2] < 0 || a[2] > 1 {
			return false
		}
		c, side := a[1], a[2]
		p.cards[c] = side + 1
		g.piles[side] = append(g.piles[side], prediction{Seat: i, Color: c})
		e.Target = side // Never include the hidden color in the public event.
	case ally:
		if len(a) != 2 || len(g.Seats) < 6 || p.Ally != -1 || a[1] < 0 || a[1] >= len(g.Seats) || a[1] == i || g.Seats[a[1]].Ally != -1 {
			return false
		}
		e.Target = a[1]
		p.Ally, g.Seats[a[1]].Ally = a[1], i
	default:
		return false
	}
	g.Last = e
	g.Turn = (i + 1) % len(g.Seats)
	return true
}

func (g *Game) crossed() bool { return len(g.Track[0])+len(g.Track[17]) > 0 }

func (g *Game) crazy(face int) int {
	carrier := -1
	for _, stack := range g.Track {
		for j, c := range stack {
			if c < colors || j+1 == len(stack) {
				continue
			}
			if above := stack[j+1]; above >= colors {
				return above
			}
			if carrier != -1 {
				return face
			}
			carrier = c
		}
	}
	if carrier != -1 {
		return carrier
	}
	return face
}

func (g *Game) move(e *event) {
	dir := 1
	if e.Target >= colors {
		dir = -1
	}
	for from, stack := range g.Track {
		j := slices.Index(stack, e.Target)
		if j < 0 {
			continue
		}
		// Cap both slices independently: a boo can return the group to
		// its starting space, underneath the camels it just left there.
		group := stack[j:len(stack):len(stack)]
		g.Track[from] = stack[:j:j]
		to := from + dir*e.Value
		for i, p := range g.Seats {
			if p.Space != 0 && p.Space == to {
				g.Seats[i].Coins++
				e.Hit, e.Owner = p.Face, i
				to += dir * p.Face
				break
			}
		}
		to = max(0, min(17, to))
		if e.Hit < 0 {
			g.Track[to] = append(group, g.Track[to]...)
		} else {
			g.Track[to] = append(g.Track[to], group...)
		}
		return
	}
}

func (g *Game) settle() {
	order := g.rank()
	n := len(g.Seats)
	s := settlement{Leg: g.Leg, Rank: order, Change: make([]int, n), Bonus: make([]int, n)}
	best := make([]int, n)
	for i, p := range g.Seats {
		s.Change[i] = p.Rolls
		best[i] = min(1, p.Rolls)
		for _, t := range p.Tickets {
			points := -1
			switch t.Color {
			case order[0]:
				points = t.Value
			case order[1]:
				points = 1
			}
			s.Change[i] += points
			best[i] = max(best[i], points)
		}
	}
	for i, p := range g.Seats {
		// Copying a ticket is optional and does not consume it.
		if p.Ally >= 0 {
			s.Bonus[i] = best[p.Ally]
		}
		s.Change[i] = max(-p.Coins, s.Change[i]+s.Bonus[i])
		g.Seats[i].Coins += s.Change[i]
	}
	g.Results = append(g.Results, s)
	if !g.crossed() {
		g.begin()
		return
	}
	rewards := []int{8, 5, 3, 2, 1}
	for side, c := range []int{order[0], order[colors-1]} {
		correct := 0
		for j, b := range g.piles[side] {
			p := &g.Seats[b.Seat]
			points := -min(1, p.Coins)
			if b.Color == c {
				points = rewards[min(correct, len(rewards)-1)]
				correct++
			}
			p.Coins += points
			g.piles[side][j].Points = points
		}
	}
	high := -1
	for i, p := range g.Seats {
		if p.Coins > high {
			high = p.Coins
			g.Winners = nil
		}
		if p.Coins == high {
			g.Winners = append(g.Winners, i)
		}
	}
}

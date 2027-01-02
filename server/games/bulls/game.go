// Package bulls implements the bell race, including the private simultaneous picks.
package bulls

import (
	"crypto/rand"
	"math/big"
	"slices"
	"time"
)

const (
	deals = 3
	turns = 10
)

type player struct {
	Score int  `json:"score"`
	Gain  int  `json:"gain"`
	Bell  bool `json:"bell"`
	Ready bool `json:"ready"`
	hand  []int
	pick  int
	ring  bool
}

type play struct {
	Seat int  `json:"seat"`
	Card int  `json:"card"`
	Ring bool `json:"ring"`
	Row  int  `json:"row"`
	Cost int  `json:"cost"`
}

type Game struct {
	Seats   []player `json:"seats"`
	Rows    [4][]int `json:"rows"`
	Deal    int      `json:"deal"`
	Turn    int      `json:"turn"`
	Phase   string   `json:"phase"`
	Queue   []play   `json:"queue"`
	Placed  int      `json:"placed"`
	Winners []int    `json:"winners,omitempty"`
	next    time.Time
}

func New(n int) *Game {
	g := &Game{Seats: make([]player, n)}
	g.deal()
	return g
}

func (g *Game) deal() {
	var deck [104]int
	for i := range deck {
		draw, err := rand.Int(rand.Reader, big.NewInt(int64(i+1)))
		if err != nil {
			panic(err)
		}
		j := int(draw.Int64())
		deck[i], deck[j] = deck[j], i+1
	}
	g.Deal++
	g.Turn = 1
	g.Phase = "pick"
	g.Queue = nil
	g.Placed = 0
	for i := range g.Rows {
		g.Rows[i] = []int{deck[i]}
	}
	for i, p := range g.Seats {
		start := len(g.Rows) + turns*i
		hand := deck[start : start+turns : start+turns]
		slices.Sort(hand)
		g.Seats[i] = player{Score: p.Score, Bell: true, hand: hand}
	}
}

func (g *Game) Finished() bool     { return g.Phase == "finished" }
func (g *Game) Close()             {}
func (g *Game) Rename(int, string) {}

func (g *Game) View(seat int) any {
	p := g.Seats[seat]
	return struct {
		*Game
		Hand []int `json:"hand"`
		Pick int   `json:"pick"`
		Ring bool  `json:"ring"`
	}{g, p.hand, p.pick, p.ring}
}

func heads(card int) int {
	switch {
	case card == 55:
		return 7
	case card%11 == 0:
		return 5
	case card%10 == 0:
		return 3
	case card%5 == 0:
		return 2
	}
	return 1
}

func cost(row []int) int {
	total := 0
	for _, c := range row {
		total += heads(c)
	}
	return total
}

func (g *Game) target(card int) int {
	best, tail := -1, 0
	for i, row := range g.Rows {
		if last := row[len(row)-1]; last < card && last > tail {
			best, tail = i, last
		}
	}
	return best
}

// [card, 0/1] locks in a pick. [row] answers a low card after the reveal.
func (g *Game) Act(seat int, action any, now time.Time) bool {
	a, ok := action.([]int)
	if !ok || seat < 0 || seat >= len(g.Seats) {
		return false
	}
	if g.Phase == "choose" && len(a) == 1 && g.Queue[g.Placed].Seat == seat && a[0] >= 0 && a[0] < len(g.Rows) {
		g.place(a[0], now)
		return true
	}
	p := &g.Seats[seat]
	if g.Phase != "pick" || p.Ready || len(a) != 2 || (a[1] != 0 && (a[1] != 1 || !p.Bell)) || !slices.Contains(p.hand, a[0]) {
		return false
	}
	p.pick, p.ring, p.Ready = a[0], a[1] == 1, true
	if slices.ContainsFunc(g.Seats, func(p player) bool { return !p.Ready }) {
		return true
	}

	// Keep both the card and bell use private until the final player commits.
	g.Queue = make([]play, len(g.Seats))
	for i := range g.Seats {
		p := &g.Seats[i]
		g.Queue[i] = play{Seat: i, Card: p.pick, Ring: p.ring, Row: -1}
		at := slices.Index(p.hand, p.pick)
		p.hand = slices.Delete(p.hand, at, at+1)
		if p.ring {
			p.Bell = false
		}
		p.Ready, p.pick, p.ring = false, 0, false
	}
	slices.SortFunc(g.Queue, func(a, b play) int {
		if a.Ring == b.Ring {
			return a.Card - b.Card
		}
		if a.Ring {
			return -1
		}
		return 1
	})
	g.Phase, g.Placed = "reveal", 0
	g.next = now.Add(500 * time.Millisecond)
	return true
}

func (g *Game) place(i int, now time.Time) {
	move := &g.Queue[g.Placed]
	move.Row = i
	row := g.Rows[i]
	delay := 400 * time.Millisecond
	if g.Phase == "choose" || len(row) == 5 {
		move.Cost = cost(row)
		p := &g.Seats[move.Seat]
		p.Score += move.Cost
		p.Gain += move.Cost
		row = nil
		delay = 950 * time.Millisecond
	}
	g.Rows[i] = append(row, move.Card)
	g.Placed++
	g.Phase = "reveal"
	g.next = now.Add(delay)
}

func (g *Game) Tick(now time.Time) bool {
	if now.Before(g.next) {
		return false
	}
	switch g.Phase {
	case "break":
		g.deal()
	case "reveal":
		if g.Placed < len(g.Queue) {
			i := g.target(g.Queue[g.Placed].Card)
			if i < 0 {
				g.Phase = "choose"
			} else {
				g.place(i, now)
			}
		} else if g.Turn < turns {
			g.Phase = "pick"
			g.Turn++
		} else if g.Deal < deals {
			g.Phase = "break"
			g.next = now.Add(4 * time.Second)
		} else {
			g.Phase = "finished"
			for i, p := range g.Seats {
				if len(g.Winners) == 0 || p.Score < g.Seats[g.Winners[0]].Score {
					g.Winners = []int{i}
				} else if p.Score == g.Seats[g.Winners[0]].Score {
					g.Winners = append(g.Winners, i)
				}
			}
		}
	default:
		return false
	}
	return true
}

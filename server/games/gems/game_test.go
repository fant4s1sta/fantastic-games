package gems

import (
	"slices"
	"testing"
	"time"
)

func act(t *testing.T, g *Game, a ...int) {
	t.Helper()
	if !g.Act(g.Turn, a, time.Time{}) {
		t.Fatalf("rejected %v in round %d", a, g.Round)
	}
}
func reject(t *testing.T, g *Game, a ...int) {
	t.Helper()
	if g.Act(g.Turn, a, time.Time{}) {
		t.Fatalf("accepted %v", a)
	}
}

func TestSetup(t *testing.T) {
	for n := 2; n <= 4; n++ {
		g := New(n, n-1)
		k := []int{4, 5, 7}[n-2]
		if g.Turn != n-1 || g.Left != [3]int{36, 26, 16} || g.Supply != [6]int{k, k, k, k, k, 5} || len(g.Patrons) != n+1 {
			t.Fatal(g)
		}
		for slot, c := range g.Market {
			if c.Tier != slot/4 {
				t.Fatal("incorrect market")
			}
		}
	}
	var unique = map[[5]int]bool{}
	for _, v := range nobles() {
		unique[v.Need] = true
	}
	if len(unique) != 10 {
		t.Fatal("nobles")
	}
	for tier, d := range decks() {
		var totals [5]int
		for _, c := range d {
			totals[c.Color] += c.Points
		}
		for _, v := range totals {
			if v != [3]int{1, 11, 16}[tier] {
				t.Fatal(tier, totals)
			}
		}
	}
}

func TestTake(t *testing.T) {
	g := New(2, 0)
	if g.Act(1, []int{take, 1, 2, 3}, time.Time{}) {
		t.Fatal("out of turn")
	}
	reject(t, g, take, 3)
	reject(t, g, take, 3, 2)
	reject(t, g, take, 3, 3, 2)
	reject(t, g, take, 1, 2, gold)
	act(t, g, take, 0, 1, 2)
	reject(t, g, take, 0, 0)
	act(t, g, take, 3, 3)
	if g.Supply != [6]int{3, 3, 3, 2, 4, 5} {
		t.Fatal(g.Supply)
	}
	g.Supply = [6]int{1, 1, 0, 0, 0, 5}
	reject(t, g, take, 0, 0)
	act(t, g, take, 0, 1)
	g.Supply[2] = 1
	act(t, g, take, 2)
	reject(t, g, take, gold)
}

func TestReserveAndReturn(t *testing.T) {
	g := New(2, 0)
	p := &g.Seats[0]
	id := g.Market[0].ID
	act(t, g, hold, id)
	if g.Market[0].ID == id || p.hand[0].ID != id || p.Gems[5] != 1 {
		t.Fatal("reserve")
	}
	reject(t, g, buy, id)
	act(t, g, hold, -2)
	act(t, g, hold, -3)
	act(t, g, hold, -1)
	act(t, g, hold, -2)
	act(t, g, hold, -3)
	if g.Seats[1].Gems[5] != 2 || g.Supply[5] != 0 || g.Seats[1].Held != 3 {
		t.Fatal("no gold reserve")
	}
	reject(t, g, hold, -1)
	p.Gems = [6]int{2, 2, 2, 1, 0, 3}
	act(t, g, take, 0, 1, 2)
	if g.Turn != 0 || g.Excess != 3 {
		t.Fatal("excess")
	}
	before := p.Gems
	reject(t, g, take, 0, 1, 2)
	reject(t, g, giveBack, 1, 2)
	reject(t, g, giveBack, 1, 1, 4)
	if p.Gems != before {
		t.Fatal("partial return")
	}
	act(t, g, giveBack, 0, 0, 5)
	if g.Supply[5] != 1 || p.Gems[0] != 1 || g.Excess != 0 || g.Turn != 1 {
		t.Fatal("return")
	}
}

func TestPayment(t *testing.T) {
	g := New(2, 0)
	p := &g.Seats[0]
	p.hand = []card{{ID: 91, Color: 2, Points: 2, Cost: [5]int{3, 2, 1}}}
	p.Held = 1
	p.Bonus = [5]int{1, 1, 3}
	p.Gems = [6]int{2, 0, 0, 0, 0, 2}
	for i, n := range p.Gems {
		g.Supply[i] -= n
	}
	reject(t, g, buy, 91, 1)
	reject(t, g, buy, 91, 0, 0)
	reject(t, g, buy, 91, 5)
	act(t, g, buy, 91, 0)
	if p.Held != 0 || p.Gems != [6]int{1} || p.Bonus[2] != 4 || g.Supply != [6]int{3, 4, 4, 4, 4, 5} {
		t.Fatal(p, g.Supply)
	}
	g.decks[0] = nil
	g.Left[0] = 0
	g.Seats[1].Bonus = g.Market[0].Cost
	reject(t, g, hold, -1)
	act(t, g, buy, g.Market[0].ID)
	if g.Market[0] != nil || g.Seats[1].Gems != [6]int{} {
		t.Fatal("free purchase")
	}
}

func TestVisitAndFinish(t *testing.T) {
	g := New(3, 2)
	g.Round = 17
	g.Seats[2].Bonus = [5]int{4, 4, 4, 4, 4}
	g.Seats[2].Points = 12
	act(t, g, take, 0, 1, 2)
	reject(t, g, take, 0, 1, 2)
	if len(g.Offers) != 4 || g.Final {
		t.Fatal("pending choice")
	}
	act(t, g, visit, 2)
	if g.Patrons[2].Owner != 2 || g.Seats[2].Visits != 1 || !g.Final || g.Finished() {
		t.Fatal("pending last turns")
	}
	act(t, g, take, 0, 1, 2)
	g.Seats[1].Points = 14
	// A single-color cost prevents a second patron choice before scoring.
	g.Market[8] = &card{ID: 91, Tier: 2, Points: 4, Color: 0, Cost: [5]int{0, 0, 0, 0, 7}}
	g.Seats[1].Bonus = g.Market[8].Cost
	act(t, g, buy, g.Market[8].ID)
	if !slices.Equal(g.Winners, []int{1}) || g.Round != 17 || g.Auto(0) {
		t.Fatal("overtake")
	}
}

func TestTie(t *testing.T) {
	g := New(3, 0)
	for i := range 3 {
		g.Seats[i].Points = 15
		g.Seats[i].Cards = make([]card, 8+i%2)
		act(t, g, take, 1, 2, 3)
	}
	if !slices.Equal(g.Winners, []int{0, 2}) {
		t.Fatal(g.Winners)
	}
}

func TestAuto(t *testing.T) {
	for n := 2; n <= 4; n++ {
		for range 100 {
			g := New(n, n-1)
			supply := g.Supply
			for step := 0; step < 500 && !g.Finished(); step++ {
				if !g.Auto(g.Turn) {
					t.Fatalf("bot stalled %+v", g)
				}
				total := g.Supply
				for i, p := range g.Seats {
					if slices.Min(p.Gems[:]) < 0 || len(p.hand) > 3 || p.Held != len(p.hand) || i != g.Turn && p.excess() != 0 {
						t.Fatal(p)
					}
					for k, v := range p.Gems {
						total[k] += v
					}
				}
				if total != supply || slices.Min(g.Supply[:]) < 0 {
					t.Fatal(total)
				}
			}
			if !g.Finished() || g.Seats[g.Winners[0]].Points < goal {
				t.Fatalf("no winner n=%d round=%d supply=%v players=%+v", n, g.Round, g.Supply, g.Seats)
			}
		}
	}
}

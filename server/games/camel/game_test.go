package camel

import (
	"slices"
	"testing"
	"time"
)

func act(g *Game, a ...int) bool { return g.Act(g.Turn, a, time.Time{}) }

func TestStackOrder(t *testing.T) {
	for c, want := range [][]int{{3, 0, 1, 2}, {3, 1, 2}, {3, 2}} {
		g := New(3, 0)
		g.Track = [18][]int{4: {0, 1, 2}, 6: {3}, 7: {4}}
		g.move(&event{Target: c, Value: 2})
		if !slices.Equal(g.Track[6], want) || len(g.Track[4]) != c {
			t.Fatal(g.Track)
		}
	}
}

func TestCrazy(t *testing.T) {
	g := New(3, 0)
	g.Track = [18][]int{4: {white, black, 0}}
	if g.crazy(white) != black {
		t.Fatal("direct stack")
	}
	g.Track = [18][]int{4: {black}, 5: {white, 2, 1}}
	if g.crazy(black) != white {
		t.Fatal("only carrier")
	}
	g.Track = [18][]int{4: {white, 0, black, 2}}
	for _, c := range []int{black, white} {
		if g.crazy(c) != c {
			t.Fatal("both carrying")
		}
	}
	g.Track = [18][]int{4: {black}, 5: {white}}
	if g.crazy(white) != white {
		t.Fatal("neither carrying")
	}
}

func TestSpectators(t *testing.T) {
	g := New(3, 0)
	g.Track = [18][]int{4: {1, 2}, 7: {3}, 10: {white, 4}}
	if act(g, place, 1, 1) || act(g, place, 4, -1) || act(g, place, 6, 0) || !act(g, place, 6, 1) ||
		act(g, place, 5, 1) || act(g, place, 6, -1) || !act(g, place, 8, -1) {
		t.Fatal("placement")
	}
	g.move(&event{Target: 1, Value: 2})
	g.move(&event{Target: white, Value: 2})
	if !slices.Equal(g.Track[7], []int{3, 1, 2}) || !slices.Equal(g.Track[9], []int{white, 4}) ||
		g.Seats[0].Coins != 4 || g.Seats[1].Coins != 4 {
		t.Fatal(g.Track, g.Seats)
	}
	g.move(&event{Target: 1, Value: 1})
	if !slices.Equal(g.Track[7], []int{1, 2, 3}) || g.Seats[1].Coins != 5 {
		t.Fatal("return under original stack", g.Track)
	}
	if !act(g, place, 11, 1) || !act(g, place, 5, -1) || g.Seats[0].Space != 5 {
		t.Fatal("move a tile next to its old location")
	}
}

func TestLeg(t *testing.T) {
	g := New(6, 0)
	g.Track = [18][]int{5: {4, 3, 2, 1, 0}}
	if !act(g, ally, 1) || act(g, ally, 2) || act(g, ally, 1) {
		t.Fatal("alliance")
	}
	g.Seats[0].Tickets = []ticket{{0, 5}, {1, 3}, {2, 2}}
	g.Seats[0].Rolls = 2
	g.Seats[1].Tickets = []ticket{{0, 3}}
	g.Seats[3].Coins = 0
	g.Seats[3].Tickets = []ticket{{4, 5}}
	g.Seats[3].Rolls = 1
	g.settle()
	if g.Seats[0].Coins != 13 || g.Seats[1].Coins != 11 || g.Seats[3].Coins != 0 ||
		g.Seats[1].Ally != -1 || g.Leg != 2 || len(g.Seats[0].Tickets) > 0 {
		t.Fatal(g.Seats)
	}
}

func TestActionsAndReset(t *testing.T) {
	g := New(3, 2)
	for _, bad := range [][]int{nil, {0, 0}, {1, -1}, {1, 5}, {2, -1, 1}, {3, 5, 1}, {3, 0, 2}, {4, 1}, {99}} {
		if act(g, bad...) {
			t.Fatal(bad)
		}
	}
	if g.Act(0, []int{0}, time.Time{}) || !act(g, bet, 0, 0) {
		t.Fatal("turn")
	}
	for j, v := range values {
		i := g.Turn
		if !act(g, take, 0) || g.Last.Value != v || g.Last.Seat != i || g.Supply[0] != 3-j {
			t.Fatal(g.Seats)
		}
	}
	if act(g, take, 0) || !act(g, place, 7, 1) || act(g, bet, 0, 1) {
		t.Fatal("invalid action")
	}
	// No stack can reach either finish on this leg.
	g.Track = [18][]int{1: {0}, 2: {1}, 3: {2}, 4: {3}, 5: {4}, 16: {black, white}}
	g.Seats[1].Space = 0
	first := g.Turn
	for k := 1; k <= 5; k++ {
		if !act(g, roll) {
			t.Fatal("roll")
		}
		used := 0
		for _, v := range g.Dice {
			if v != 0 {
				used++
			}
		}
		if used != k%5 {
			t.Fatal(g.Dice)
		}
	}
	if g.Leg != 2 || g.Supply[0] != 4 || g.Turn != (first+5)%3 || g.Seats[2].cards[0] != 1 || len(g.piles[0]) != 1 {
		t.Fatal(g)
	}
}

func TestReverseFinishAndPayout(t *testing.T) {
	g := New(3, 0)
	g.Track = [18][]int{1: {black, 0, 1}, 4: {3, 2, 4}, 12: {white}}
	g.move(&event{Target: black, Value: 3})
	if !slices.Equal(g.rank(), []int{4, 2, 3, 1, 0}) {
		t.Fatal(g.rank())
	}
	g.piles[0] = []prediction{{Seat: 2, Color: 1}, {Seat: 0, Color: 4}, {Seat: 1, Color: 4}}
	g.piles[1] = []prediction{{Seat: 1, Color: 0}, {Seat: 0, Color: 0}}
	g.Seats[2].Coins = 0
	g.settle()
	if !slices.Equal(g.Winners, []int{0, 1}) || g.Seats[0].Coins != 16 || g.Seats[2].Coins != 0 ||
		g.piles[1][0].Points != 8 || act(g, roll) {
		t.Fatal(g)
	}
}

func TestEarlyFinish(t *testing.T) {
	g := New(3, 0)
	g.Track = [18][]int{16: {black, white, 0, 1, 2, 3, 4}}
	g.Dice[gray] = 1
	if !act(g, roll) || !g.Finished() || len(g.Results) != 1 || g.Seats[0].Coins != 4 || g.rank()[0] != 4 {
		t.Fatal(g)
	}
}

func TestBotsCompleteRaces(t *testing.T) {
	for n := 3; n <= 8; n++ {
		g := New(n, 0)
		for k := 0; !g.Finished(); k++ {
			if k > 1000 || !g.Auto(g.Turn) {
				t.Fatal(n, k, g)
			}
			var all []int
			for _, s := range g.Track {
				all = append(all, s...)
			}
			slices.Sort(all)
			if !slices.Equal(all, []int{0, 1, 2, 3, 4, 5, 6}) {
				t.Fatal(g.Track)
			}
		}
	}
}

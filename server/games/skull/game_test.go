package skull

import (
	"testing"
	"time"
)

type move struct{ seat, op, value int }

func run(t *testing.T, g *Game, moves ...move) {
	t.Helper()
	for _, m := range moves {
		if !g.Act(m.seat, []int{m.op, m.value}, time.Time{}) {
			t.Fatalf("rejected %+v in %s turn %d", m, g.phase, g.turn)
		}
	}
}

func reject(t *testing.T, g *Game, moves ...move) {
	t.Helper()
	for _, m := range moves {
		if g.Act(m.seat, []int{m.op, m.value}, time.Time{}) {
			t.Fatalf("accepted %+v", m)
		}
	}
}

func setup(deck ...int) *Game {
	g := New(3, false)
	if deck != nil {
		g.players[0].deck = deck
	}
	g.round = 0
	g.begin(0)
	return g
}

func TestAuctionAndOrder(t *testing.T) {
	g := setup()
	reject(t, g, move{0, play, 1}, move{1, bid, 1}, move{2, play, 4})
	run(t, g, move{2, play, 0})
	reject(t, g, move{2, play, 0}, move{0, play, 0})
	run(t, g, move{1, play, 3}, move{0, play, 0})
	reject(t, g, move{0, pass, 0}, move{0, bid, 0}, move{0, bid, 4}, move{1, play, 1})
	run(t, g, move{0, play, 0}, move{1, play, 0}, move{2, bid, 1})
	reject(t, g, move{0, bid, 1}, move{0, play, 0})
	run(t, g, move{0, bid, 4}, move{1, pass, 0}, move{2, pass, 0})
	reject(t, g, move{0, flip, 1}, move{1, bid, 5})
	run(t, g, move{0, flip, 0})
	reject(t, g, move{0, flip, 2})
	run(t, g, move{0, flip, 0}, move{0, flip, 1}, move{0, flip, 2})
	if g.round != 2 || g.first != 0 || g.players[0].score != 1 || len(g.players[1].hand) != 4 {
		t.Fatal(g)
	}
	// A flower on top delays the buried skull until the second flip.
	run(t, g, move{1, play, 0}, move{2, play, 0}, move{0, play, 3}, move{0, play, 0}, move{1, bid, 1}, move{2, pass, 0}, move{0, bid, 2}, move{1, pass, 0}, move{0, flip, 0}, move{0, flip, 0})
	if g.phase != "discard" || g.turn != 0 {
		t.Fatal(g)
	}
	reject(t, g, move{1, discard, 0}, move{0, flip, 1}, move{0, discard, 4})
	run(t, g, move{0, discard, 3})
	if len(g.players[0].deck) != 3 || g.players[0].score != 1 || g.last.Lost != skull {
		t.Fatal(g)
	}
	run(t, g, move{1, play, 0}, move{2, play, 0}, move{0, play, 0}, move{0, play, 0}, move{1, play, 0}, move{2, play, 0}, move{0, bid, 1}, move{1, pass, 0}, move{2, pass, 0}, move{0, flip, 0})
	if !g.Finished() || g.winner != 0 || g.players[0].score != 2 {
		t.Fatal(g)
	}
}

func TestElimination(t *testing.T) {
	g := setup(flower)
	run(t, g, move{1, play, 3}, move{2, play, 0}, move{0, play, 0})
	reject(t, g, move{0, play, 0}, move{0, pass, 0})
	run(t, g, move{0, bid, 3}, move{0, flip, 0}, move{0, flip, 1})
	if g.first != 1 || g.ready(0) || len(g.players[0].deck) != 0 {
		t.Fatal(g)
	}

	g = setup(skull)
	g.players[1].deck = []int{skull}
	g.begin(0)
	run(t, g, move{1, play, 0}, move{2, play, 0}, move{0, play, 0}, move{0, bid, 3}, move{0, flip, 0})
	reject(t, g, move{1, nominate, 2}, move{0, nominate, 0})
	run(t, g, move{0, nominate, 1}, move{2, play, 0}, move{1, play, 0}, move{1, bid, 2}, move{1, flip, 1})
	if !g.Finished() || g.winner != 2 || g.players[2].score != 0 {
		t.Fatal(g)
	}
}

func TestLastChance(t *testing.T) {
	for _, fail := range []bool{false, true} {
		g := setup(flower, skull)
		g.variant = true
		run(t, g, move{1, play, 0}, move{2, play, 0}, move{0, play, 1}, move{0, bid, 3}, move{0, flip, 0}, move{0, discard, 0})
		if g.players[0].hand[1] != chance {
			t.Fatal(g)
		}
		run(t, g, move{1, play, 0}, move{2, play, 0}, move{0, play, 1})
		if g.View(1).(map[string]any)["seats"].([]map[string]any)[0]["pile"].([]int)[0] != chance {
			t.Fatal("hidden bonus")
		}
		if fail {
			run(t, g, move{0, play, 0}, move{1, play, 0}, move{2, play, 0}, move{0, bid, 6}, move{0, flip, 0})
			if g.phase != "nominate" || len(g.players[0].deck) != 0 {
				t.Fatal(g)
			}
		} else {
			run(t, g, move{0, bid, 1}, move{1, pass, 0}, move{2, pass, 0}, move{0, flip, 0})
			if len(g.players[0].hand) != 1 || g.players[0].hand[0] != skull {
				t.Fatal(g)
			}
		}
	}
}

func TestBotsFinish(t *testing.T) {
	for n := 3; n <= 6; n++ {
		for k := 0; k < 50; k++ {
			g := New(n, k%2 == 0)
			for step := 0; !g.Finished() && step < 2000; step++ {
				moved := false
				for i := range g.players {
					if g.Auto(i) {
						moved = true
						break
					}
				}
				if !moved {
					t.Fatal(g)
				}
			}
			if !g.Finished() {
				t.Fatal(g)
			}
		}
	}
}

package bulls

import (
	"slices"
	"testing"
	"time"
)

func TestPriorityAndRowChoice(t *testing.T) {
	g := New(3)
	g.Rows = [4][]int{{10, 11, 15, 16}, {35}, {55}, {90}}
	for i, card := range []int{3, 25, 20} {
		g.Seats[i].hand = []int{card, 60 + i}
	}
	now := time.Unix(100, 0)
	if g.Act(0, []int{25, 0}, now) || g.Act(1, []int{25, 2}, now) || g.Act(2, []int{20}, now) {
		t.Fatal("invalid pick accepted")
	}
	for i, move := range [][]int{{3, 0}, {25, 1}, {20, 1}} {
		if !g.Act(i, move, now) || g.Act(i, move, now) {
			t.Fatal("expected one pick per seat")
		}
	}
	if g.Tick(now) || g.Phase != "reveal" {
		t.Fatal("missing reveal delay")
	}
	g.Tick(g.next)
	if !slices.Equal(g.Rows[0], []int{10, 11, 15, 16, 20}) {
		t.Fatal("smaller bell card must land first")
	}
	g.Tick(g.next)
	if !slices.Equal(g.Rows[0], []int{25}) || g.Seats[1].Score != 14 || g.Seats[1].Gain != 14 {
		t.Fatal("sixth card must take only the five previous cards")
	}
	g.Tick(g.next)
	if g.Phase != "choose" || g.Tick(g.next) || g.Act(1, []int{2}, now) || g.Act(0, []int{4}, now) {
		t.Fatal("must wait for the low card owner")
	}
	if !g.Act(0, []int{2}, now) || g.Seats[0].Score != 7 || !slices.Equal(g.Rows[2], []int{3}) {
		t.Fatal("low card must replace the selected row")
	}
	g.Tick(g.next)
	if g.Turn != 2 || g.Act(1, []int{61, 1}, now) || !g.Act(1, []int{61, 0}, now) {
		t.Fatal("bell must be spent for the rest of the deal")
	}
}

func TestFullTable(t *testing.T) {
	g := New(10)
	seen := map[int]bool{}
	for i, p := range g.Seats {
		if !slices.IsSorted(p.hand) || len(p.hand) != turns {
			t.Fatal("hand", i)
		}
		for _, card := range p.hand {
			seen[card] = true
		}
	}
	for _, row := range g.Rows {
		seen[row[0]] = true
	}
	for i := 1; i <= 104; i++ {
		if !seen[i] {
			t.Fatal("missing card", i)
		}
	}

	var scores [10]int
	for step := 0; !g.Finished() && step < 1000; step++ {
		for i := range g.Seats {
			g.Auto(i)
		}
		if g.Phase == "reveal" && g.Placed == len(g.Queue) {
			for _, move := range g.Queue {
				scores[move.Seat] += move.Cost
			}
		}
		g.Tick(g.next)
		for _, row := range g.Rows {
			if !slices.IsSorted(row) || len(row) < 1 || len(row) > 5 {
				t.Fatal("invalid row", row)
			}
		}
	}
	if !g.Finished() || g.Deal != deals || g.Turn != turns {
		t.Fatal("did not finish")
	}
	for i, p := range g.Seats {
		if p.Score != scores[i] || slices.Contains(g.Winners, i) != (p.Score == slices.Min(scores[:])) {
			t.Fatal("incorrect result", i)
		}
	}
}

func TestSharedWin(t *testing.T) {
	g := New(3)
	g.Phase, g.Deal, g.Turn = "reveal", deals, turns
	g.Seats[0].Score = 1
	g.Tick(time.Now())
	if !slices.Equal(g.Winners, []int{1, 2}) {
		t.Fatal(g.Winners)
	}
}

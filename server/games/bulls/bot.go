package bulls

import "time"

// The bot evaluates only its hand and public rows, never other players' picks.
func (g *Game) Auto(seat int) bool {
	p := g.Seats[seat]
	if (g.Phase != "pick" || p.Ready) && (g.Phase != "choose" || g.Queue[g.Placed].Seat != seat) {
		return false
	}
	cheap := 0
	for i, row := range g.Rows {
		if cost(row) < cost(g.Rows[cheap]) {
			cheap = i
		}
	}
	if g.Phase == "choose" {
		return g.Act(seat, []int{cheap}, time.Time{})
	}

	// Prefer tight gaps. Race for the last free slot when another card could slip in.
	best, risk, ring := 0, 10000, 0
	for _, c := range p.hand {
		value, bell := 100*cost(g.Rows[cheap]), 0
		if i := g.target(c); i >= 0 {
			row := g.Rows[i]
			gap := c - row[len(row)-1]
			value = gap + len(row)*4
			if len(row) == 5 {
				value = 100 * cost(row)
			} else if len(row) == 4 && gap > 1 {
				if p.Bell {
					bell = 1
				} else {
					value += min(gap*5, 80)
				}
			}
		}
		if value < risk {
			best, risk, ring = c, value, bell
		}
	}
	return g.Act(seat, []int{best, ring}, time.Time{})
}

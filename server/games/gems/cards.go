package gems

// For each tier and bonus color, the fields are prestige and the costs in
// diamond, sapphire, emerald, ruby, onyx order. Values cross-checked against
// github.com/anicolao/splendor/data/verified_card_properties.csv and
// github.com/bouk/splendimax (Splendor Cards.csv).
var recipes = [3][colors][][6]int{
	{
		{{0, 0, 3, 0, 0, 0}, {1, 0, 0, 4, 0, 0}, {0, 0, 0, 0, 2, 1}, {0, 0, 2, 0, 0, 2}, {0, 3, 1, 0, 0, 1}, {0, 0, 2, 2, 0, 1}, {0, 0, 1, 1, 1, 1}, {0, 0, 1, 2, 1, 1}}, // white
		{{0, 0, 0, 0, 0, 3}, {1, 0, 0, 0, 4, 0}, {0, 1, 0, 0, 0, 2}, {0, 0, 0, 2, 0, 2}, {0, 0, 1, 3, 1, 0}, {0, 1, 0, 2, 2, 0}, {0, 1, 0, 1, 1, 1}, {0, 1, 0, 1, 2, 1}}, // blue
		{{0, 0, 0, 0, 3, 0}, {1, 0, 0, 0, 0, 4}, {0, 2, 1, 0, 0, 0}, {0, 0, 2, 0, 2, 0}, {0, 1, 3, 1, 0, 0}, {0, 0, 1, 0, 2, 2}, {0, 1, 1, 0, 1, 1}, {0, 1, 1, 0, 1, 2}}, // green
		{{0, 3, 0, 0, 0, 0}, {1, 4, 0, 0, 0, 0}, {0, 0, 2, 1, 0, 0}, {0, 2, 0, 0, 2, 0}, {0, 1, 0, 0, 1, 3}, {0, 2, 0, 1, 0, 2}, {0, 1, 1, 1, 0, 1}, {0, 2, 1, 1, 0, 1}}, // red
		{{0, 0, 0, 3, 0, 0}, {1, 0, 4, 0, 0, 0}, {0, 0, 0, 2, 1, 0}, {0, 2, 0, 2, 0, 0}, {0, 0, 0, 1, 3, 1}, {0, 2, 2, 0, 1, 0}, {0, 1, 1, 1, 1, 0}, {0, 1, 2, 1, 1, 0}}, // black
	},
	{
		{{2, 0, 0, 0, 5, 0}, {3, 6, 0, 0, 0, 0}, {2, 0, 0, 0, 5, 3}, {2, 0, 0, 1, 4, 2}, {1, 0, 0, 3, 2, 2}, {1, 2, 3, 0, 3, 0}}, // white
		{{2, 0, 5, 0, 0, 0}, {3, 0, 6, 0, 0, 0}, {2, 5, 3, 0, 0, 0}, {2, 2, 0, 0, 1, 4}, {1, 0, 2, 2, 3, 0}, {1, 0, 2, 3, 0, 3}}, // blue
		{{2, 0, 0, 5, 0, 0}, {3, 0, 0, 6, 0, 0}, {2, 0, 5, 3, 0, 0}, {2, 4, 2, 0, 0, 1}, {1, 2, 3, 0, 0, 2}, {1, 3, 0, 2, 3, 0}}, // green
		{{2, 0, 0, 0, 0, 5}, {3, 0, 0, 0, 6, 0}, {2, 3, 0, 0, 0, 5}, {2, 1, 4, 2, 0, 0}, {1, 2, 0, 0, 2, 3}, {1, 0, 3, 0, 2, 3}}, // red
		{{2, 5, 0, 0, 0, 0}, {3, 0, 0, 0, 0, 6}, {2, 0, 0, 5, 3, 0}, {2, 0, 1, 4, 2, 0}, {1, 3, 2, 2, 0, 0}, {1, 3, 0, 3, 0, 2}}, // black
	},
	{
		{{4, 0, 0, 0, 0, 7}, {4, 3, 0, 0, 3, 6}, {3, 0, 3, 3, 5, 3}, {5, 3, 0, 0, 0, 7}}, // white
		{{4, 7, 0, 0, 0, 0}, {4, 6, 3, 0, 0, 3}, {3, 3, 0, 3, 3, 5}, {5, 7, 3, 0, 0, 0}}, // blue
		{{4, 0, 7, 0, 0, 0}, {4, 3, 6, 3, 0, 0}, {3, 5, 3, 0, 3, 3}, {5, 0, 7, 3, 0, 0}}, // green
		{{4, 0, 0, 7, 0, 0}, {4, 0, 3, 6, 3, 0}, {3, 3, 5, 3, 0, 3}, {5, 0, 0, 7, 3, 0}}, // red
		{{4, 0, 0, 0, 7, 0}, {4, 0, 0, 3, 6, 3}, {3, 3, 3, 5, 3, 0}, {5, 0, 0, 0, 7, 3}}, // black
	},
}

func decks() (out [3][]card) {
	id := 0
	for tier, row := range recipes {
		for color, group := range row {
			for _, entry := range group {
				id++
				c := card{ID: id, Tier: tier, Color: color, Points: entry[0]}
				copy(c.Cost[:], entry[1:])
				out[tier] = append(out[tier], c)
			}
		}
	}
	return out
}

// Five pairs requiring four of each bonus, five triples requiring three.
func nobles() []patron {
	var all []patron
	for _, width := range []int{2, 3} {
		for first := range colors {
			p := patron{Owner: -1}
			for i := range width {
				p.Need[(first+i)%colors] = 6 - width
			}
			all = append(all, p)
		}
	}
	return all
}

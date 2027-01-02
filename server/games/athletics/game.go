// Package athletics mirrors the browser's seeded four-race game.
// A match belongs to one room. All calls (including Close) are serialized by it.
package athletics

import (
	"iter"
	"slices"
	"time"
)

type Settings struct {
	Draft bool `json:"draft"`
	Dual  bool `json:"dual"`
}

type player struct {
	I     int    `json:"i"`
	Name  string `json:"name"`
	Score int    `json:"score"`
	Count int    `json:"count"`
	Hand  []int  `json:"hand"`
}

type runner struct {
	ID         int    `json:"id"`
	P          int    `json:"p"`
	Pos        int    `json:"pos"`
	Skill      int    `json:"skill"`
	Down       bool   `json:"down"`
	Done       any    `json:"done"` // false, 冠军, 亚军 or 淘汰
	Played     int    `json:"played"`
	Copy       int    `json:"copy,omitempty"`
	Leaders    string `json:"leaders,omitempty"`
	Prediction int    `json:"prediction,omitempty"`
}

type displacement struct {
	ID   int `json:"id"`
	From int `json:"from"`
	To   int `json:"to"`
}

type poseChange struct {
	ID    int  `json:"id"`
	Down  bool `json:"down"`
	After int  `json:"after"` // Number of completed move batches.
}

type result struct {
	Points []int            `json:"points"`
	Order  []int            `json:"order"`
	Lineup []map[string]int `json:"lineup"`
}

type option []any
type question struct {
	Kind    string   `json:"kind"`
	Waiting []int    `json:"waiting"`
	Actor   int      `json:"actor,omitempty"`
	Options []option `json:"options"`
	Text    string   `json:"text"`
	Pool    []int    `json:"pool,omitempty"`
	Stage   []int    `json:"stage,omitempty"`
	ai      int
}

type Game struct {
	settings                     Settings
	rnd                          uint32
	width, round, start, actions int
	phase                        string
	players                      []player
	seats, deck                  []int
	history                      []result
	log                          []string
	racers, out                  []*runner
	active, nextRunner           *runner
	dice                         map[string]int
	moves                        [][]displacement
	poses                        []poseChange
	order                        []int
	ended                        bool
	effects                      int
	chain                        map[movement]bool
	reactions                    map[[2]int]bool

	q       question
	answers map[int]any
	yield   func(question) bool
	next    func() (question, bool)
	stop    func()
}

type cancelled struct{}

func New(names []string, settings Settings, seed uint32) *Game {
	settings.Dual = len(names) == 2 || len(names) == 3 && settings.Dual
	g := &Game{
		settings: settings, rnd: seed, width: 1,
		history: []result{}, log: []string{}, racers: []*runner{},
		moves: [][]displacement{}, poses: []poseChange{},
	}
	if settings.Dual {
		g.width = 2
	}
	for i, name := range names {
		g.seats = append(g.seats, i)
		g.players = append(g.players, player{I: i, Name: name, Hand: []int{}})
	}
	for i := 1; i < len(title); i++ {
		g.deck = append(g.deck, i)
	}
	for i := len(g.deck) - 1; i > 0; i-- {
		j := g.random(i + 1)
		g.deck[i], g.deck[j] = g.deck[j], g.deck[i]
	}
	// Suspend at each decision, including reactions nested inside another move.
	g.next, g.stop = iter.Pull(func(yield func(question) bool) {
		defer func() {
			if v := recover(); v != nil && v != (cancelled{}) {
				panic(v)
			}
		}()
		g.yield = yield
		g.play()
	})
	g.advance()
	return g
}

func (g *Game) Close() { g.stop() }

func (g *Game) Finished() bool { return g.phase == "final" }

func (g *Game) Rename(i int, name string) { g.players[i].Name = name }

func (g *Game) random(n int) int {
	g.rnd = 1664525*g.rnd + 1013904223
	return int(uint64(g.rnd) * uint64(n) >> 32)
}

func (g *Game) die() int { return 1 + g.random(6) }

func (g *Game) first(seats []int) int {
	if len(seats) == 1 {
		return seats[0]
	}
	for {
		var counts, which [7]int
		for _, i := range seats {
			d := g.die()
			counts[d]++
			which[d] = i
		}
		for n := 6; n > 0; n-- {
			if counts[n] == 1 {
				return which[n]
			}
		}
	}
}

func (g *Game) note(s string) {
	g.log = append([]string{s}, g.log[:min(len(g.log), 79)]...)
}

func (g *Game) pause(q question) map[int]any {
	if !g.yield(q) {
		panic(cancelled{})
	}
	return g.answers
}

func (g *Game) advance() {
	g.q, _ = g.next()
	g.answers = make(map[int]any)
}

func (g *Game) waiting(i int) bool { return slices.Contains(g.q.Waiting, i) && g.answers[i] == nil }

func choices(ids []int) []option {
	opts := make([]option, 0, len(ids))
	for _, id := range ids {
		opts = append(opts, option{id, title[id], id})
	}
	return opts
}

func (g *Game) options(i int) []option {
	if !g.waiting(i) {
		return []option{}
	}
	if g.q.Kind == "select" {
		return choices(g.players[i].Hand)
	}
	return g.q.Options
}

func (g *Game) Act(i int, action any, _ time.Time) bool {
	if !g.waiting(i) {
		return false
	}
	var ids []int
	if g.q.Kind == "select" {
		ids, _ = action.([]int)
		if len(ids) != g.width || g.width == 2 && ids[0] == ids[1] {
			return false
		}
	} else {
		id, ok := action.(int)
		if !ok {
			return false
		}
		ids = []int{id}
	}
	opts := g.options(i)
	for _, id := range ids {
		if !slices.ContainsFunc(opts, func(o option) bool { return o[0] == id }) {
			return false
		}
	}
	g.moves = [][]displacement{}
	g.poses = []poseChange{}
	g.answers[i] = action
	g.actions++
	if len(g.answers) == len(g.q.Waiting) {
		g.advance()
	}
	return true
}

func (g *Game) View(i int) any {
	players := slices.Clone(g.players)
	for j := range players {
		players[j].Count = len(players[j].Hand)
		if i != j {
			players[j].Hand = []int{}
		}
	}
	view := map[string]any{
		"actionNo": g.actions, "moves": g.moves, "poses": g.poses,
		"me": i, "settings": g.settings, "round": g.round, "phase": g.phase,
		"players": players, "racers": g.racers, "history": g.history, "log": g.log,
	}
	if g.phase != "draft" {
		view["first"] = g.start
		view["dice"] = g.dice
	}
	if g.active != nil {
		view["turn"] = g.active.ID
	}
	if !g.Finished() {
		q := g.q
		q.Waiting = []int{}
		for _, k := range g.q.Waiting {
			if g.waiting(k) {
				q.Waiting = append(q.Waiting, k)
			}
		}
		q.Options = g.options(i)
		if !g.waiting(i) {
			q.Text = ""
		}
		view["q"] = q
	}
	return view
}

func power(id int) int {
	switch id {
	case 4, 7, 15, 22, 28, 30, 34:
		return 3
	case 1, 6, 9, 11, 13, 19, 24, 31, 36:
		return 2
	}
	return 1
}

func (g *Game) Auto(i int) bool {
	if !g.waiting(i) {
		return false
	}
	var action any = g.q.ai
	switch g.q.Kind {
	case "draft":
		action = slices.MaxFunc(g.q.Pool, func(a, b int) int { return power(a) - power(b) })
	case "select":
		ids := slices.Clone(g.players[i].Hand)
		slices.SortStableFunc(ids, func(a, b int) int { return power(a) - power(b) })
		if g.round <= 2 {
			action = ids[:g.width]
		} else {
			action = ids[len(ids)-g.width:]
		}
	case "next":
		action = 1
	}
	return g.Act(i, action, time.Time{})
}

func rotate[T any](list []T, n int) []T { return slices.Concat(list[n:], list[:n]) }

func (g *Game) draw(n int) []int {
	cards := g.deck[:n:n]
	g.deck = g.deck[n:]
	return cards
}

func (g *Game) draft() {
	g.phase = "draft"
	n, first := len(g.seats), g.first(g.seats)
	rounds := 2 * g.width
	if n == 2 {
		rounds = 2
	}
	for r := 0; r < rounds; r++ {
		order := rotate(g.seats, (first+r)%n)
		turns := slices.Clone(order)
		slices.Reverse(order)
		turns = append(turns, order...)
		if n == 2 {
			turns = append(turns, turns...)
		}
		pool := g.draw(len(turns))
		for _, i := range turns {
			answers := g.pause(question{Kind: "draft", Waiting: []int{i}, Pool: pool, Stage: []int{r + 1, rounds}, Options: choices(pool)})
			id := answers[i].(int)
			g.players[i].Hand = append(g.players[i].Hand, id)
			index := slices.Index(pool, id)
			pool = slices.Delete(pool, index, index+1)
		}
	}
}

func (g *Game) play() {
	if g.settings.Draft {
		g.draft()
	} else {
		for i := range g.players {
			g.players[i].Hand = g.draw(4 * g.width)
		}
	}
	g.start = g.first(g.seats)
	for g.round = 1; g.round <= 4; g.round++ {
		g.phase = "select"
		g.racers = []*runner{}
		g.active, g.dice = nil, nil
		picks := g.pause(question{Kind: "select", Waiting: g.seats})
		points := make([]int, len(g.players))
		for i := range g.players {
			p := &g.players[i]
			points[i] = -p.Score
			for _, id := range picks[i].([]int) {
				g.racers = append(g.racers, &runner{ID: id, P: i, Skill: id, Done: false})
				j := slices.Index(p.Hand, id)
				p.Hand = slices.Delete(p.Hand, j, j+1)
			}
		}
		g.phase = "race"
		g.log, g.order, g.out, g.ended = []string{}, []int{}, nil, false
		g.race()
		for i, p := range g.players {
			points[i] += p.Score
		}
		h := result{Points: points, Order: g.order}
		for _, a := range g.racers {
			h.Lineup = append(h.Lineup, map[string]int{"id": a.ID, "p": a.P, "skill": a.Skill})
		}
		g.history = append(g.history, h)
		if g.round == 4 {
			g.phase = "final"
			return
		}
		g.start = g.nextStart(points)
		g.phase = "result"
		g.pause(question{Kind: "next", Waiting: g.seats, Options: []option{{1, "下一场"}}})
	}
}

func (g *Game) nextStart(points []int) int {
	var last []int
	switch {
	case g.width == 2:
		low := slices.Min(points)
		for i, v := range points {
			if v == low {
				last = append(last, i)
			}
		}
	case len(g.out) > 0:
		return g.out[0].P
	default:
		low := g.minPos()
		for _, a := range g.live() {
			if a.Pos == low {
				last = append(last, a.P)
			}
		}
	}
	if len(last) == 0 {
		last = g.seats
	}
	return g.first(last)
}

package athletics

import (
	"fmt"
	"slices"
	"strconv"
)

const finish = 30

func abs(x int) int { return max(x, -x) }

func sign(x int) int { return min(1, max(-1, x)) }

func (g *Game) setDown(a *runner, down bool) {
	if a.Down == down {
		return
	}
	a.Down = down
	g.poses = append(g.poses, poseChange{ID: a.ID, Down: down, After: len(g.moves)})
}

func (g *Game) mainMove(a *runner, start int) {
	opts := []option{{0, "掷骰子"}}
	text, best := "主要移动", 0
	if a.has(12) {
		list := filter(g.other(a), func(b *runner) bool { return b.Pos != a.Pos })
		slices.SortStableFunc(list, func(b, c *runner) int { return c.Pos - b.Pos })
		for _, b := range list {
			opts = append(opts, option{b.ID, "换位 · " + title[b.ID], b.ID})
		}
		if len(list) > 0 && list[0].Pos > a.Pos+4 && list[0].P != a.P {
			best = list[0].ID
		}
	}
	if a.has(22) {
		opts = append(opts, option{5, "固定走 5 格"})
		if a.Pos+5 <= finish || len(g.with(33)) == 0 {
			best = 5
		}
	}
	if a.has(13) {
		text = "猜中点数可再行动一次"
		for i := 1; i <= 6; i++ {
			opts = append(opts, option{i, "猜 " + strconv.Itoa(i)})
		}
		best = 1 + g.actions%6
	}
	pick := g.ask(a, text, opts, best, "roll")
	if pick != 0 && a.has(12) {
		b := g.find(pick)
		g.moves = append(g.moves, []displacement{{a.ID, a.Pos, b.Pos}, {b.ID, b.Pos, a.Pos}})
		b.Pos, a.Pos = a.Pos, b.Pos
		g.note(title[a.ID] + " 与" + title[b.ID] + "互换位置")
		g.land(a, true)
		g.land(b, true)
		g.trigger(a)
		return
	}
	d := 5
	if pick != 0 && a.has(22) {
		g.dice = nil
		g.trigger(a)
	} else {
		d = g.rollWithRetries(a)
	}
	if pick != 0 && a.has(13) && pick == d {
		g.nextRunner = a
		g.note("猜中了！再行动一次")
		g.trigger(a)
	}
	skip := false
	for _, b := range g.ordered() {
		if d == 1 && b.has(32) {
			g.nextRunner = b
			g.trigger(b)
		}
		if b != a && d == 1 && b.has(19) {
			skip = true
			g.move(b, 1, false)
			g.trigger(b)
		}
		if b != a && d == 6 && b.has(20) {
			g.move(b, 2, false)
			g.trigger(b)
		}
	}
	if skip || !live(a) || g.ended {
		return
	}
	if d == 6 && a.has(31) {
		g.score(a, -1)
		g.move(a, 0, true)
		g.trigger(a)
		return
	}
	steps, rocket := d, false
	strict := g.strict(a) != nil
	if d <= 2 && a.has(1) && g.ask(a, fmt.Sprintf("掷出 %d 点，使用炼金术？", d), yesNo("改走 4 格", "保留点数"), yes(!strict || a.Pos+4 <= finish), "skill") != 0 {
		steps = 4
		g.trigger(a)
	}
	double := (!strict || a.Pos+2*d <= finish) && (d >= 4 || a.Pos+2*d >= finish)
	if a.has(28) && g.ask(a, fmt.Sprintf("掷出 %d 点，翻倍后会跌倒", d), yesNo(fmt.Sprintf("翻倍走 %d 格", 2*d), fmt.Sprintf("走 %d 格", d)), yes(double), "skill") != 0 {
		steps *= 2
		rocket = true
		g.trigger(a)
	}
	for _, b := range g.ordered() {
		add := 0
		switch {
		case b == a && a.has(4):
			add = -1
			if start < 15 {
				add = 3
			}
		case b == a && a.has(15):
			add = 2
		case b == a && a.has(27):
			add = len(g.same(a))
		case b != a && b.has(14):
			add = -1
		case b.Pos == a.Pos && b.has(7):
			add = 1
		}
		if add != 0 {
			steps += add
			g.trigger(b)
		}
	}
	g.move(a, max(0, steps), false)
	if rocket && live(a) {
		g.setDown(a, true)
	}
}

func (g *Game) roll(a *runner) int {
	d := g.die()
	g.dice = map[string]int{"id": a.ID, "value": d, "n": g.actions}
	g.note(fmt.Sprintf("%s 掷出 %d 点", title[a.ID], d))
	return d
}

func (g *Game) rollWithRetries(a *runner) int {
	d, magic, merchant := g.roll(a), 0, false
	for live(a) && !g.ended {
		var seller *runner
		if list := g.with(9); !merchant && len(list) > 0 {
			seller = list[0]
		}
		spell := a.has(24) && magic < 2
		if seller == nil && !spell {
			break
		}
		opts := []option{{0, fmt.Sprintf("走 %d 格", d)}}
		if spell {
			opts = append(opts, option{1, fmt.Sprintf("魔术重掷 ×%d", 2-magic)})
		}
		if seller != nil {
			opts = append(opts, option{2, "商人重掷"})
		}
		best := 0
		if d < 4 {
			best = opts[1][0].(int)
		}
		retry := g.ask(a, fmt.Sprintf("掷出 %d 点，是否重掷？", d), opts, best, "skill")
		if retry == 0 {
			break
		}
		d = g.roll(a)
		if retry == 1 {
			magic++
			g.trigger(a)
		} else {
			merchant = true
			if seller != a {
				g.move(seller, 1, false)
			}
			g.trigger(seller)
		}
	}
	return d
}

func (g *Game) strict(a *runner) *runner {
	for _, b := range g.with(33) {
		if a != b {
			return b
		}
	}
	return nil
}

func (g *Game) trigger(a *runner) {
	if g.ended {
		return
	}
	for _, b := range g.with(30) {
		key := [2]int{a.ID, b.ID}
		if a == b || g.reactions[key] {
			continue
		}
		g.reactions[key] = true
		g.move(b, 1, false)
		delete(g.reactions, key)
	}
}

// Prevent cycles when one character's movement triggers another's ability.
type movement struct {
	id, steps int
	teleport  bool
	positions [6]int
}

func (g *Game) move(a *runner, n int, teleport bool) {
	if g.ended || !live(a) || n == 0 && !teleport || len(g.chain) >= 48 {
		return
	}
	g.effects++
	if g.effects > 180 {
		return
	}
	key := movement{id: a.ID, steps: n, teleport: teleport}
	for i, x := range g.live() {
		key.positions[i] = x.ID*100 + x.Pos
	}
	if g.chain[key] {
		return
	}
	g.chain[key] = true
	defer delete(g.chain, key)
	from, to, jumps := a.Pos, a.Pos+n, 0
	if teleport {
		to = n
	} else if a.has(21) {
		to = from
		for i := 0; i < abs(n); i++ {
			to += sign(n)
			for to > 0 && to < finish && slices.ContainsFunc(g.other(a), func(b *runner) bool { return b.Pos == to }) {
				to += sign(n)
				jumps++
			}
		}
	}
	to = max(0, to)
	if to == from {
		return
	}
	if strict := g.strict(a); strict != nil && to > finish {
		g.note("较真怪要求刚好冲线，移动取消")
		g.trigger(strict)
		return
	}
	group := []*runner{a}
	if !teleport {
		for _, b := range g.same(a) {
			if b.has(34) && g.ask(b, fmt.Sprintf("跟随%s移动 %d 格？", title[a.ID], to-from), yesNo("跟随", "放弃"), yes(to > from), "skill") != 0 {
				group = append(group, b)
			}
		}
	}
	passed := filter(g.ordered(), func(b *runner) bool { return !teleport && (b.Pos-from)*(b.Pos-to) < 0 })
	// Keep one batch per effect so a later reaction cannot hide this landing.
	batch := make([]displacement, 0, len(group))
	for _, x := range group {
		dest := min(finish, to)
		batch = append(batch, displacement{x.ID, x.Pos, dest})
		x.Pos = dest
	}
	g.moves = append(g.moves, batch)
	if teleport {
		g.note(fmt.Sprintf("%s 传送到 %d", title[a.ID], a.Pos))
	} else {
		verb := "前进"
		if to < from {
			verb = "后退"
		}
		g.note(fmt.Sprintf("%s %s %d 格 → %d", title[a.ID], verb, abs(to-from), a.Pos))
	}
	for _, x := range group {
		if !live(x) || g.ended {
			continue
		}
		if to >= finish {
			g.finishRunner(x)
		}
		for _, y := range passed {
			if y.has(3) && live(x) {
				g.setDown(x, true)
				g.note(title[x.ID] + " 踩到香蕉跌倒")
				g.trigger(y)
			}
			if x.has(5) {
				g.move(y, -2, false)
				g.trigger(x)
			}
		}
		if live(x) {
			g.land(x, len(group) > 1)
		}
		if x != a {
			g.trigger(x)
		}
	}
	for ; jumps > 0; jumps-- {
		g.trigger(a)
	}
}

func (g *Game) land(a *runner, together bool) {
	if g.ended || !live(a) {
		return
	}
	pos := a.Pos
	others := g.same(a)
	for _, b := range g.ordered() {
		if g.ended || !live(a) || a.Pos != pos {
			return
		}
		here := b == a || slices.Contains(others, b)
		if here && pos > 0 && b.has(17) {
			for _, x := range g.same(b) {
				banana := x.has(3) && a == b
				g.move(x, pos-1, true)
				g.trigger(b)
				if banana && live(b) {
					g.setDown(b, true)
					g.note(title[b.ID] + " 踩到香蕉跌倒")
					g.trigger(x)
				}
			}
		}
		if !together && len(others) > 0 && here && b.has(2) {
			victims := others
			if b != a {
				victims = []*runner{a}
			}
			for _, x := range victims {
				if live(x) && x.Pos == pos {
					g.setDown(x, true)
					g.note(title[x.ID] + " 被绊倒")
					g.trigger(b)
				}
			}
		}
		if !together && len(others) == 1 {
			x := others[0]
			if b == a && b.has(26) && live(x) && x.Pos == pos {
				x.Done = "淘汰"
				g.out = append(g.out, x)
				g.note(title[x.ID] + " 被淘汰")
				g.checkLast()
				g.trigger(a)
			}
			if b.has(29) {
				g.move(b, 2, false)
				g.trigger(b)
			}
		}
	}
	if g.round%2 == 0 && !g.ended && live(a) && pos == a.Pos {
		switch pos {
		case 1, 13:
			g.score(a, 1)
		case 5, 17, 26:
			g.setDown(a, true)
			g.note(title[a.ID] + " 跌倒了")
		case 7:
			g.move(a, 3, false)
		case 11:
			g.move(a, 1, false)
		case 16:
			g.move(a, -4, false)
		case 23:
			g.move(a, 2, false)
		case 24:
			g.move(a, -2, false)
		}
	}
}

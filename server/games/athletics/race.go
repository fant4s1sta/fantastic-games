package athletics

import (
	"fmt"
	"slices"
	"strconv"
	"strings"
)

func filter(list []*runner, accept func(*runner) bool) []*runner {
	var result []*runner
	for _, a := range list {
		if accept(a) {
			result = append(result, a)
		}
	}
	return result
}

func live(a *runner) bool { return a.Done == false }

func (g *Game) live() []*runner { return filter(g.racers, live) }

func (g *Game) ordered() []*runner {
	return filter(rotate(g.racers, max(0, slices.Index(g.racers, g.active))), live)
}

func (a *runner) has(skill int) bool {
	if !live(a) {
		return false
	}
	if a.Copy != 0 {
		return a.Copy == skill
	}
	return a.Skill == skill
}

func (g *Game) with(skill int) []*runner {
	group := filter(g.ordered(), func(a *runner) bool { return a.has(skill) })
	slices.SortStableFunc(group, func(a, b *runner) int { return a.Copy - b.Copy })
	return group
}

func (g *Game) other(a *runner) []*runner {
	return filter(g.ordered(), func(b *runner) bool { return a != b })
}

func (g *Game) same(a *runner) []*runner {
	return filter(g.other(a), func(b *runner) bool { return a.Pos == b.Pos })
}

func (g *Game) find(id int) *runner {
	for _, a := range g.racers {
		if a.ID == id {
			return a
		}
	}
	return nil
}

func (g *Game) minPos() int {
	v := finish + 1
	for _, a := range g.live() {
		v = min(v, a.Pos)
	}
	return v
}

func targets(list []*runner, skip bool) []option {
	var opts []option
	for _, a := range list {
		opts = append(opts, option{a.ID, title[a.ID], a.ID})
	}
	if skip {
		opts = append(opts, option{0, "放弃"})
	}
	return opts
}

func yesNo(label, no string) []option { return []option{{1, label}, {0, no}} }

func yes(b bool) int {
	if b {
		return 1
	}
	return 0
}

func (g *Game) ask(a *runner, text string, opts []option, ai int, kind string) int {
	if g.ended || !live(a) {
		return 0
	}
	answers := g.pause(question{Kind: kind, Waiting: []int{a.P}, Actor: a.ID, Text: text, Options: opts, ai: ai})
	return answers[a.P].(int)
}

func (g *Game) score(a *runner, k int) {
	p := &g.players[a.P]
	p.Score = max(0, p.Score+k)
	g.note(fmt.Sprintf("%s %+d 分", title[a.ID], k))
}

func (g *Game) finishRunner(a *runner) {
	if g.ended {
		return
	}
	rank := len(g.order)
	g.order = append(g.order, a.ID)
	a.Done = []string{"冠军", "亚军"}[rank]
	g.score(a, g.round+2-2*rank)
	g.note(title[a.ID] + " 获得" + a.Done.(string))
	if rank == 1 {
		g.ended = true
		return
	}
	for _, x := range append([]*runner{a}, g.ordered()...) {
		if x.Prediction == a.ID {
			g.note("幕后军师预测成功")
			g.finishRunner(x)
			return
		}
	}
	g.checkLast()
}

func (g *Game) checkLast() {
	group := g.live()
	if !g.ended && len(group) <= 1 {
		if len(group) == 1 {
			g.finishRunner(group[0])
		}
		g.ended = true
	}
}

func (g *Game) copySkills(reselect bool) {
	for _, a := range g.live() {
		if a.Skill != 8 {
			continue
		}
		front := 0
		for _, b := range g.live() {
			front = max(front, b.Pos)
		}
		group := filter(g.live(), func(b *runner) bool { return b.Pos == front && b.Skill != 8 })
		var ids []string
		for _, b := range group {
			ids = append(ids, strconv.Itoa(b.ID))
		}
		leaders := strings.Join(ids, "/")
		if !reselect && leaders == a.Leaders {
			continue
		}
		var b *runner
		if len(group) == 1 {
			b = group[0]
		} else if len(group) > 1 {
			b = g.find(g.ask(a, "模仿猫 · 选择领跑者", targets(group, false), group[0].ID, "skill"))
		}
		a.Copy = 0
		if b != nil {
			a.Copy = b.Skill
		}
		a.Leaders = leaders
	}
}

func (g *Game) prepare(a *runner) {
	if a.Skill == 36 {
		var winners []*runner
		for _, h := range g.history {
			if len(h.Order) == 0 {
				continue
			}
			for _, b := range h.Lineup {
				if b["id"] == h.Order[0] {
					winners = append(winners, &runner{ID: b["id"], Skill: b["skill"]})
					break
				}
			}
		}
		if len(winners) > 0 {
			id := g.ask(a, "双胞胎 · 选择历届冠军", targets(winners, true), winners[len(winners)-1].ID, "skill")
			for _, b := range winners {
				if b.ID == id {
					a.Skill = b.Skill
					break
				}
			}
		}
	}
	if a.Skill == 11 {
		ids := g.draw(3)
		a.Skill = g.ask(a, "蛋蛋 · 选择一种能力", choices(ids), ids[0], "skill")
	}
	if a.Skill != a.ID {
		g.note(title[a.ID] + " 获得了" + title[a.Skill] + "的能力")
	}
	if a.Skill == 31 {
		g.score(a, 4)
		g.trigger(a)
	}
}

func (g *Game) race() {
	index := g.start * g.width
	g.active = g.racers[index]
	g.chain = make(map[movement]bool)
	g.reactions = make(map[[2]int]bool)
	g.effects = 0
	for _, a := range g.ordered() {
		if g.ended {
			return
		}
		if live(a) {
			g.prepare(a)
		}
	}
	repeats := make(map[[7]int]int)
	for turn := 0; !g.ended && turn < 240; turn++ {
		a := g.racers[index]
		g.active = a
		state := [7]int{index}
		for i, x := range g.live() {
			state[i+1] = x.ID*100 + x.Pos*2 + yes(x.Down)
		}
		repeats[state]++
		if repeats[state] > 4 {
			break
		}
		g.nextRunner = nil
		g.effects = 0
		g.copySkills(true)
		g.turn(a)
		if g.nextRunner != nil && live(g.nextRunner) {
			index = slices.Index(g.racers, g.nextRunner)
		} else {
			index = (index + 1) % len(g.racers)
		}
		for !g.ended && !live(g.racers[index]) {
			index = (index + 1) % len(g.racers)
		}
	}
	if !g.ended {
		g.note("比赛陷入僵局，保留已取得的积分")
	}
}

func (g *Game) turn(a *runner) {
	start := a.Pos
	lead, last := true, true
	for _, b := range g.other(a) {
		lead = lead && b.Pos < start
		last = last && b.Pos > start
	}
	a.Played++
	if a.has(23) && last {
		g.score(a, 1)
		g.trigger(a)
	}
	if a.has(25) && a.Played == 1 {
		a.Prediction = g.ask(a, "幕后军师 · 预测冠军", targets(g.live(), false), a.ID, "skill")
		g.note(title[a.ID] + " 看好" + title[a.Prediction])
		g.trigger(a)
	}
	if a.has(6) && g.ask(a, "为末位加油，随后自己前进 1 格？", yesNo("加油", "放弃"), 1, "skill") != 0 {
		low := g.minPos()
		for _, b := range filter(g.ordered(), func(b *runner) bool { return b.Pos == low }) {
			g.move(b, 2, false)
		}
		g.move(a, 1, false)
		g.trigger(a)
	}
	if a.has(18) || a.has(35) {
		g.teleport(a)
	}
	if a.has(27) {
		for _, b := range g.other(a) {
			if live(a) {
				g.move(b, sign(a.Pos-b.Pos), false)
			}
		}
		g.trigger(a)
	}
	g.copySkills(false)
	g.duels()
	if g.ended {
		return
	}
	if live(a) {
		if a.Down || a.has(15) && lead {
			text, label := "独自领先，野兔休息一回合", "休息"
			if a.Down {
				text, label = "跌倒了，本回合起身", "起身"
			}
			g.ask(a, text, []option{{1, label}}, 1, "skip")
			if !a.Down {
				g.trigger(a)
			}
			g.setDown(a, false)
			g.note(title[a.ID] + " 跳过主要移动")
		} else {
			g.mainMove(a, start)
		}
	}
	g.copySkills(false)
	if !g.ended && abs(a.Pos-start) <= 1 {
		for _, b := range g.with(16) {
			g.move(b, 2, false)
			g.trigger(b)
		}
	}
	g.duels()
}

func (g *Game) teleport(a *runner) {
	pull := a.has(18)
	list := filter(g.other(a), func(b *runner) bool { return b.Pos != a.Pos && (pull || len(g.same(b)) == 1) })
	if len(list) == 0 {
		return
	}
	text := "传送到谁所在的格子？"
	if pull {
		text = "将谁传送到身边？"
	}
	best, front := 0, a.Pos
	for _, b := range list {
		if pull && (b.P == a.P || b.has(2) || b.has(26) || b.has(17)) {
			continue
		}
		if b.Pos > front {
			best, front = b.ID, b.Pos
		}
	}
	b := g.find(g.ask(a, text, targets(list, true), best, "skill"))
	if b != nil {
		if pull {
			g.move(b, a.Pos, true)
		} else {
			g.move(a, b.Pos, true)
		}
		g.trigger(a)
	}
}

func (g *Game) duels() {
	for _, a := range g.with(10) {
		for !g.ended && live(a) {
			list := g.same(a)
			if len(list) == 0 {
				break
			}
			b := g.find(g.ask(a, "向同格选手发起决斗？", targets(list, true), list[0].ID, "skill"))
			if b == nil {
				break
			}
			x, y := g.die(), g.die()
			win := a
			if y > x {
				win = b
			}
			g.note(fmt.Sprintf("决斗 %d 对 %d，%s胜出", x, y, title[win.ID]))
			pos := win.Pos
			g.move(win, 2, false)
			g.trigger(a)
			if pos == win.Pos {
				break
			}
		}
	}
}

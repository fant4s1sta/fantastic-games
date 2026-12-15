package games

import (
	"crypto/rand"
	"math/big"
	"slices"
	"time"
)

type pairs struct {
	deck     [16]int
	hideAt   time.Time
	Turn     int    `json:"turn"`
	Score    [2]int `json:"score"`
	Moves    int    `json:"moves"`
	Revealed []int  `json:"revealed"`
	Matched  []int  `json:"matched"`
}

func newPairs() *pairs {
	p := &pairs{Revealed: []int{}, Matched: []int{}}
	for i := range p.deck {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(i+1)))
		if err != nil {
			panic(err)
		}
		j := int(n.Int64())
		p.deck[i], p.deck[j] = p.deck[j], i%8
	}
	return p
}

func (p *pairs) Finished() bool { return len(p.Matched) == len(p.deck) }

func (p *pairs) View(int) any {
	var visible [16]*int
	for _, indices := range [][]int{p.Matched, p.Revealed} {
		for _, i := range indices {
			visible[i] = &p.deck[i]
		}
	}
	return struct {
		*pairs
		Deck [16]*int `json:"deck"`
		Mode string   `json:"mode"`
	}{p, visible, "double"}
}

func (p *pairs) Act(seat int, action any, now time.Time) bool {
	at, ok := action.(int)
	if !ok || at < 0 || at >= len(p.deck) || seat != p.Turn || !p.hideAt.IsZero() || slices.Contains(p.Matched, at) || slices.Contains(p.Revealed, at) {
		return false
	}
	p.Revealed = append(p.Revealed, at)
	if len(p.Revealed) == 2 {
		p.Moves++
		if p.deck[at] == p.deck[p.Revealed[0]] {
			p.Matched = append(p.Matched, p.Revealed...)
			p.Revealed = p.Revealed[:0]
			p.Score[seat]++
		} else {
			p.hideAt = now.Add(1500 * time.Millisecond)
		}
	}
	return true
}

func (p *pairs) Tick(now time.Time) bool {
	if p.hideAt.IsZero() || now.Before(p.hideAt) {
		return false
	}
	p.hideAt = time.Time{}
	p.Turn = 1 - p.Turn
	p.Revealed = p.Revealed[:0]
	return true
}

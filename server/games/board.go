package games

import (
	"slices"
	"time"
)

type board struct {
	Board   []int `json:"board"`
	Turn    int   `json:"turn"`
	Winner  int   `json:"winner"`
	Last    *int  `json:"last,omitempty"`
	Winning []int `json:"winning,omitempty"`
	Pass    bool  `json:"pass,omitempty"`
	size    int
}

func newBoard(size int) *board {
	b := &board{Board: make([]int, size*size), Turn: 1, size: size}
	if size == 8 {
		b.Board[27], b.Board[36], b.Board[28], b.Board[35] = 2, 2, 1, 1
	}
	return b
}

func (b *board) Finished() bool { return b.Turn == 0 }

func (b *board) View(int) any { return b }

func (b *board) Act(seat int, action any, _ time.Time) bool {
	at, ok := action.(int)
	if !ok || b.Finished() || seat+1 != b.Turn || at < 0 || at >= len(b.Board) || b.Board[at] != 0 {
		return false
	}
	if b.size == 15 {
		b.gomoku(at)
	} else if !b.reversi(at) {
		return false
	}
	b.Last = &at
	return true
}

var axes = [][2]int{{0, 1}, {1, 0}, {1, 1}, {1, -1}}

func (b *board) gomoku(at int) {
	b.Board[at] = b.Turn
	for _, d := range axes {
		cells := []int{at}
		for _, sign := range []int{-1, 1} {
			row, col := at/b.size, at%b.size
			for {
				row += d[0] * sign
				col += d[1] * sign
				if row < 0 || col < 0 || row >= b.size || col >= b.size || b.Board[row*b.size+col] != b.Turn {
					break
				}
				cells = append(cells, row*b.size+col)
			}
		}
		if len(cells) >= 5 {
			b.Winning, b.Winner, b.Turn = cells, b.Turn, 0
			return
		}
	}
	if slices.Contains(b.Board, 0) {
		b.Turn = 3 - b.Turn
	} else {
		b.Turn = 0
	}
}

func (b *board) captures(at, stone int) []int {
	if b.Board[at] != 0 {
		return nil
	}
	var result []int
	for _, d := range axes {
		for _, sign := range []int{-1, 1} {
			r, c := at/8, at%8
			start := len(result)
			for {
				r += sign * d[0]
				c += sign * d[1]
				if r < 0 || c < 0 || r >= 8 || c >= 8 || b.Board[r*8+c] == 0 {
					result = result[:start]
					break
				}
				if b.Board[r*8+c] == stone {
					break
				}
				result = append(result, r*8+c)
			}
		}
	}
	return result
}

func (b *board) canPlay(stone int) bool {
	for i := range b.Board {
		if len(b.captures(i, stone)) > 0 {
			return true
		}
	}
	return false
}

func (b *board) reversi(at int) bool {
	flips := b.captures(at, b.Turn)
	if len(flips) == 0 {
		return false
	}
	b.Board[at] = b.Turn
	for _, i := range flips {
		b.Board[i] = b.Turn
	}
	b.Pass = false
	switch {
	case b.canPlay(3 - b.Turn):
		b.Turn = 3 - b.Turn
	case b.canPlay(b.Turn):
		b.Pass = true
	default:
		b.Turn = 0
		var margin int
		for _, v := range b.Board {
			if v == 1 {
				margin++
			} else if v == 2 {
				margin--
			}
		}
		if margin > 0 {
			b.Winner = 1
		} else if margin < 0 {
			b.Winner = 2
		}
	}
	return true
}

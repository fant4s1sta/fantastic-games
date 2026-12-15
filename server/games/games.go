// Package games contains the authoritative online game registry.
package games

import (
	"crypto/rand"
	"encoding/binary"
	"time"

	"fantastic-games/server/games/athletics"
)

type Match interface {
	Finished() bool
	View(seat int) any
	Act(seat int, action any, now time.Time) bool
}

type Timed interface{ Tick(time.Time) bool }

type Automated interface {
	Auto(seat int) bool
	Rename(seat int, name string)
	Close()
}

type Settings = athletics.Settings
type Adapter struct {
	Min, Max int
	Bots     bool
	New      func([]string, Settings) Match
}

var Registry = map[string]Adapter{
	"gomoku":  {Min: 2, Max: 2, New: func([]string, Settings) Match { return newBoard(15) }},
	"reversi": {Min: 2, Max: 2, New: func([]string, Settings) Match { return newBoard(8) }},
	"pairs":   {Min: 2, Max: 2, New: func([]string, Settings) Match { return newPairs() }},
	"athletics": {Min: 2, Max: 6, Bots: true, New: func(names []string, settings Settings) Match {
		var seed [4]byte
		rand.Read(seed[:])
		return athletics.New(names, settings, binary.LittleEndian.Uint32(seed[:]))
	}},
}

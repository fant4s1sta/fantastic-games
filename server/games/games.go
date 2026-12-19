// Package games contains the authoritative online game registry.
package games

import (
	"crypto/rand"
	"encoding/binary"
	"time"

	"fantastic-games/server/games/athletics"
	"fantastic-games/server/games/bulls"
	"fantastic-games/server/games/skull"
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

type Settings struct {
	athletics.Settings
	LastChance bool `json:"lastChance,omitempty"`
}
type Adapter struct {
	Min, Max     int
	Bots         bool
	Simultaneous bool // All bots can act on the same tick.
	New          func([]string, Settings) Match
}

var Registry = map[string]Adapter{
	"bulls": {Min: 2, Max: 10, Bots: true, Simultaneous: true, New: func(names []string, _ Settings) Match {
		return bulls.New(len(names))
	}},
	"skull": {Min: 3, Max: 6, Bots: true, New: func(names []string, settings Settings) Match {
		return skull.New(len(names), settings.LastChance)
	}},
	"gomoku":  {Min: 2, Max: 2, New: func([]string, Settings) Match { return newBoard(15) }},
	"reversi": {Min: 2, Max: 2, New: func([]string, Settings) Match { return newBoard(8) }},
	"pairs":   {Min: 2, Max: 2, New: func([]string, Settings) Match { return newPairs() }},
	"athletics": {Min: 2, Max: 6, Bots: true, New: func(names []string, settings Settings) Match {
		var seed [4]byte
		rand.Read(seed[:])
		return athletics.New(names, settings.Settings, binary.LittleEndian.Uint32(seed[:]))
	}},
}

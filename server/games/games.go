// Package games contains the authoritative online game registry.
package games

import (
	"crypto/rand"
	"encoding/binary"
	"time"

	"fantastic-games/server/games/athletics"
	"fantastic-games/server/games/bulls"
	"fantastic-games/server/games/camel"
	"fantastic-games/server/games/gems"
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
	First      int  `json:"first,omitempty"`
	LastChance bool `json:"lastChance,omitempty"`
}
type Adapter struct {
	Min, Max     int
	Bots         bool
	Simultaneous bool // All bots can act on the same tick.
	New          func([]string, Settings) Match
}

var Registry = map[string]Adapter{
	"camel": {Min: 3, Max: 8, Bots: true, New: func(names []string, options Settings) Match {
		return camel.New(len(names), options.First)
	}},
	"gems": {Min: 2, Max: 4, Bots: true, New: func(names []string, options Settings) Match {
		return gems.New(len(names), options.First)
	}},
	"bulls": {Min: 2, Max: 10, Bots: true, Simultaneous: true, New: func(names []string, _ Settings) Match {
		return bulls.New(len(names))
	}},
	"skull": {Min: 3, Max: 6, Bots: true, New: func(names []string, settings Settings) Match {
		return skull.New(len(names), settings.LastChance)
	}},
	"athletics": {Min: 2, Max: 6, Bots: true, New: func(names []string, settings Settings) Match {
		var seed [4]byte
		rand.Read(seed[:])
		return athletics.New(names, settings.Settings, binary.LittleEndian.Uint32(seed[:]))
	}},
}

package rooms

import (
	"encoding/json"
	"errors"
	"slices"
	"strconv"
	"sync"
	"time"

	"fantastic-games/server/games"
)

type player struct {
	Name     string `json:"name"`
	AvatarID int    `json:"avatarId"`
	Bot      bool   `json:"bot,omitempty"`
	Away     bool   `json:"away"`
	Left     bool   `json:"left,omitempty"`
	token    string
	seen     time.Time
	count    int
	snapshot []byte
}

type room struct {
	mu             sync.Mutex
	gameID, code   string
	adapter        games.Adapter
	settings       games.Settings
	players        []*player
	match          games.Match
	forfeit        *int
	seen, nextAuto time.Time
	rev            int
	changes        chan struct{}
	solo, closed   bool
}

func (r *room) host() int {
	return slices.IndexFunc(r.players, func(p *player) bool { return p.token != "" })
}

func (r *room) seat(key string) int {
	if key == "" {
		return -1
	}
	return slices.IndexFunc(r.players, func(p *player) bool { return p.token == key })
}

func (r *room) finished() bool { return r.forfeit != nil || r.match != nil && r.match.Finished() }

func (r *room) unique(name string, except *player) string {
	candidate := name
	for i := 2; slices.ContainsFunc(r.players, func(p *player) bool { return p != except && p.Name == candidate }); i++ {
		candidate = name + " " + strconv.Itoa(i)
	}
	return candidate
}

func (r *room) join(req Request, now time.Time) {
	name := clean(req.Name)
	if name == "" {
		name = "玩家 " + strconv.Itoa(len(r.players)+1)
	}
	p := &player{Name: r.unique(name, nil), AvatarID: avatar(req.AvatarID), token: token(), seen: now}
	r.players = append(r.players, p)
	r.seen = now
}

func (r *room) bot(name string) *player {
	id := avatarCount
	for slices.ContainsFunc(r.players, func(p *player) bool { return p.AvatarID == id }) {
		id--
	}
	return &player{Name: r.unique(name, nil), AvatarID: id, Bot: true}
}

func (r *room) changed(now time.Time) {
	r.rev++
	r.nextAuto = now.Add(700 * time.Millisecond)
	for _, p := range r.players {
		p.snapshot = nil
	}
	close(r.changes)
	r.changes = make(chan struct{})
}

// Encode while the room is locked. The immutable bytes are private to this seat and revision.
func (r *room) snapshot(seat int) (Reply, error) {
	p := r.players[seat]
	if p.snapshot == nil {
		state := map[string]any{
			"gameId": r.gameID, "code": r.code, "rev": r.rev,
			"token": p.token, "count": p.count, "me": seat, "host": r.host(),
			"min": r.adapter.Min, "max": r.adapter.Max, "bots": r.adapter.Bots,
			"settings": struct{}{}, "players": r.players, "finished": r.finished(),
		}
		if r.solo {
			state["solo"] = true
		}
		if r.adapter.Bots {
			state["settings"] = r.settings
		}
		if r.match != nil {
			state["game"] = r.match.View(seat)
		}
		if r.forfeit != nil {
			state["forfeit"] = *r.forfeit
		}
		data, err := json.Marshal(state)
		if err != nil {
			return Reply{}, err
		}
		p.snapshot = data
	}
	return Reply{Data: p.snapshot, Rev: r.rev, Changes: r.changes}, nil
}

func (r *room) closeMatch() {
	if m, ok := r.match.(games.Automated); ok {
		m.Close()
	}
	r.match = nil
}

func (r *room) depart(i int) {
	p := r.players[i]
	if r.match == nil {
		r.players = slices.Delete(r.players, i, i+1)
		return
	}
	if m, ok := r.match.(games.Automated); ok {
		replacement := r.bot(p.Name + "·AI")
		r.players[i] = replacement
		m.Rename(i, replacement.Name)
		return
	}
	if !r.finished() {
		r.forfeit = &i
	}
	r.players[i] = &player{Name: p.Name, AvatarID: p.AvatarID, Left: true}
}

func (r *room) manage(seat int, req Request) error {
	op := req.Op
	if r.host() != seat {
		return errors.New("仅房主可操作")
	}
	if op == "again" {
		if !r.finished() {
			return errors.New("对局尚未结束")
		}
		r.closeMatch()
		r.forfeit = nil
		r.players = slices.DeleteFunc(r.players, func(p *player) bool { return p.Left })
		if r.solo {
			return r.manage(seat, Request{Op: "start"})
		}
		return nil
	}
	if r.match != nil {
		return errors.New("比赛已开始")
	}
	if op == "start" {
		if len(r.players) < r.adapter.Min {
			return errors.New("还需要玩家加入")
		}
		var names []string
		for _, p := range r.players {
			if p.Away {
				return errors.New("有玩家离线，请等待重连")
			}
			names = append(names, p.Name)
		}
		settings := r.settings
		if r.gameID == "gems" || r.gameID == "camel" {
			if req.Settings.First < 0 || req.Settings.First >= len(names) {
				return errors.New("请选择先手玩家")
			}
			settings.First = req.Settings.First
		}
		r.match = r.adapter.New(names, settings)
		for _, p := range r.players {
			p.count++
		}
		return nil
	}
	if !r.adapter.Bots {
		return errors.New("此房间仅支持真人对战")
	}
	last, n := -1, 0
	for i, p := range r.players {
		if p.Bot {
			last = i
			n++
		}
	}
	if op == "add" {
		if len(r.players) >= r.adapter.Max {
			return errors.New("房间已满")
		}
		r.players = append(r.players, r.bot("AI "+strconv.Itoa(n+1)))
	} else if last >= 0 {
		r.players = slices.Delete(r.players, last, last+1)
	}
	return nil
}

func (r *room) refresh(now time.Time) bool {
	if now.Sub(r.seen) > expireAfter {
		return false
	}
	for i := len(r.players) - 1; i >= 0; i-- {
		p := r.players[i]
		if p.token == "" {
			continue
		}
		idle := now.Sub(p.seen)
		if idle > leaveAfter && (r.match == nil || !r.adapter.Bots || r.finished()) {
			r.depart(i)
			r.changed(now)
		} else if idle > awayAfter && !p.Away {
			p.Away = true
			r.changed(now)
		}
	}
	if r.host() < 0 {
		return false
	}
	if r.match == nil || r.finished() {
		return true
	}
	if t, ok := r.match.(games.Timed); ok && t.Tick(now) {
		r.changed(now)
	}
	if m, ok := r.match.(games.Automated); ok && !now.Before(r.nextAuto) && now.Sub(r.seen) <= awayAfter {
		acted := false
		for i, p := range r.players {
			if (p.Bot || p.Away) && m.Auto(i) {
				p.count++
				acted = true
				if !r.adapter.Simultaneous {
					break
				}
			}
		}
		if acted {
			r.changed(now)
		}
	}
	return true
}

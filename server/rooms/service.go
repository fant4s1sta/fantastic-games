// Package rooms routes commands and serializes each room independently.
// No network writes or waits happen while a lock is held.
package rooms

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math/big"
	"strconv"
	"strings"
	"sync"
	"time"

	"fantastic-games/server/games"
)

const (
	awayAfter   = 40 * time.Second
	leaveAfter  = 90 * time.Second
	expireAfter = time.Hour
	maxRooms    = 1000
	avatarCount = 36
)

var errGone = errors.New("房间不存在或已过期")

type Request struct {
	Op       string          `json:"op"`
	GameID   string          `json:"gameId"`
	Code     string          `json:"code"`
	Token    string          `json:"token"`
	Name     string          `json:"name"`
	AvatarID json.RawMessage `json:"avatarId"`
	Solo     int             `json:"solo"`
	Settings games.Settings  `json:"settings"`
	Action   json.RawMessage `json:"action"`
	Count    *int            `json:"count"`
	Rev      int             `json:"rev"`
}

// Changes closes on the next revision. Slow subscribers simply fetch the latest snapshot.
type Reply struct {
	Data    []byte
	Changes <-chan struct{}
	Rev     int
	Same    bool
}

type Service struct {
	mu    sync.RWMutex
	rooms map[string]*room
	now   func() time.Time
}

func New(now func() time.Time) *Service {
	return &Service{rooms: make(map[string]*room), now: now}
}

func (s *Service) Lookup(code string) string {
	s.mu.RLock()
	defer s.mu.RUnlock()
	if r := s.rooms[code]; r != nil {
		return r.gameID
	}
	return ""
}

func (s *Service) create(req Request) (Reply, error) {
	adapter, ok := games.Registry[req.GameID]
	if !ok {
		return Reply{}, errors.New("暂不支持这个游戏")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.rooms) >= maxRooms {
		return Reply{}, errors.New("服务器房间已满")
	}
	var code string
	for {
		n, err := rand.Int(rand.Reader, big.NewInt(900000))
		if err != nil {
			return Reply{}, err
		}
		code = strconv.Itoa(100000 + int(n.Int64()))
		if s.rooms[code] == nil {
			break
		}
	}
	now := s.now()
	r := &room{code: code, gameID: req.GameID, adapter: adapter, seen: now, rev: 1, changes: make(chan struct{})}
	if adapter.Bots {
		r.settings = req.Settings
	}
	r.join(req, now)
	if req.Solo != 0 {
		if !adapter.Bots || req.Solo < adapter.Min || req.Solo > adapter.Max {
			return Reply{}, errors.New("无效的单人人数")
		}
		r.solo = true
		for len(r.players) < req.Solo {
			if err := r.manage(0, Request{Op: "add"}); err != nil {
				return Reply{}, err
			}
		}
		if err := r.manage(0, Request{Op: "start"}); err != nil {
			return Reply{}, err
		}
		r.nextAuto = now.Add(700 * time.Millisecond)
	}
	s.rooms[code] = r
	return r.snapshot(0)
}

func (s *Service) Do(req Request) (Reply, error) {
	if req.Op == "create" {
		return s.create(req)
	}
	s.mu.RLock()
	r := s.rooms[req.Code]
	s.mu.RUnlock()
	if r == nil {
		return Reply{}, errGone
	}
	if req.Op == "lookup" {
		data, err := json.Marshal(map[string]string{"gameId": r.gameID})
		return Reply{Data: data}, err
	}
	if r.gameID != req.GameID {
		return Reply{}, errors.New("房号属于其他游戏，请从大厅加入")
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.closed {
		return Reply{}, errGone
	}
	now := s.now()
	if req.Op == "join" {
		if r.match != nil {
			return Reply{}, errors.New("比赛已开始")
		}
		if len(r.players) >= r.adapter.Max {
			return Reply{}, errors.New("房间已满")
		}
		r.join(req, now)
		r.changed(now)
		return r.snapshot(len(r.players) - 1)
	}
	seat := r.seat(req.Token)
	if seat < 0 {
		return Reply{}, errors.New("已离开房间")
	}
	p := r.players[seat]
	p.seen, r.seen = now, now
	if p.Away {
		p.Away = false
		r.changed(now)
	}
	switch req.Op {
	case "poll":
		if req.Rev == r.rev {
			return Reply{Data: []byte(`{"same":true}`), Changes: r.changes, Rev: r.rev, Same: true}, nil
		}
		return r.snapshot(seat)
	case "resume":
		if req.AvatarID != nil {
			p.AvatarID = avatar(req.AvatarID)
		}
		if name := clean(req.Name); name != "" && name != p.Name {
			p.Name = r.unique(name, p)
			if m, ok := r.match.(games.Automated); ok {
				m.Rename(seat, p.Name)
			}
		}
		p.count++
	case "leave":
		r.depart(seat)
		if r.host() < 0 {
			s.remove(r)
		} else {
			r.changed(now)
		}
		return Reply{Data: []byte("{}")}, nil
	case "start", "again", "add", "remove":
		if err := r.manage(seat, req); err != nil {
			return Reply{}, err
		}
	case "act":
		if req.Count == nil || *req.Count != p.count || r.match == nil || r.finished() || !r.match.Act(seat, parseAction(req.Action), now) {
			return Reply{}, errors.New("回合已变化，请重试")
		}
		p.count++
	default:
		return Reply{}, errors.New("无效指令")
	}
	r.changed(now)
	return r.snapshot(r.seat(req.Token))
}

// Only integers and arrays of integers are legal actions. JSON null must not become move 0.
func parseAction(raw json.RawMessage) any {
	if len(raw) == 0 {
		return nil
	}
	if raw[0] == '[' {
		var values []*int
		if json.Unmarshal(raw, &values) != nil {
			return nil
		}
		ids := make([]int, len(values))
		for i, v := range values {
			if v == nil {
				return nil
			}
			ids[i] = *v
		}
		return ids
	}
	var value *int
	if json.Unmarshal(raw, &value) != nil || value == nil {
		return nil
	}
	return *value
}

// Caller holds r.mu. No code holding s.mu acquires r.mu.
func (s *Service) remove(r *room) {
	r.closed = true
	close(r.changes)
	r.closeMatch()
	s.mu.Lock()
	delete(s.rooms, r.code)
	s.mu.Unlock()
}

func (s *Service) Tick() {
	s.mu.RLock()
	list := make([]*room, 0, len(s.rooms))
	for _, r := range s.rooms {
		list = append(list, r)
	}
	s.mu.RUnlock()
	for _, r := range list {
		r.mu.Lock()
		if !r.closed && !r.refresh(s.now()) {
			s.remove(r)
		}
		r.mu.Unlock()
	}
}

func clean(name string) string {
	chars := []rune(strings.TrimSpace(name))
	return string(chars[:min(8, len(chars))])
}

func avatar(raw json.RawMessage) int {
	var id int
	if json.Unmarshal(raw, &id) != nil || id < 1 || id > avatarCount {
		return 1
	}
	return id
}

func token() string {
	var key [24]byte
	rand.Read(key[:])
	return hex.EncodeToString(key[:])
}

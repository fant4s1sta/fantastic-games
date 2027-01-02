package rooms

import (
	"encoding/json"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

type snapshot struct {
	Code, Token    string
	Rev, Count, Me int
	Players        []player
	Game           struct {
		Hand []int
		Pick int
	}
}

func must(t testing.TB, s *Service, q Request) snapshot {
	t.Helper()
	reply, err := s.Do(q)
	if err != nil {
		t.Fatal(err)
	}
	var snap snapshot
	if err = json.Unmarshal(reply.Data, &snap); err != nil {
		t.Fatal(err)
	}
	return snap
}

func TestConcurrentSeatAndMove(t *testing.T) {
	s := New(time.Now)
	host := must(t, s, Request{Op: "create", GameID: "bulls"})
	q := Request{GameID: "bulls", Code: host.Code, Op: "join"}
	for range 8 {
		must(t, s, q)
	} // Leave one seat open.
	race := func() {
		var wg sync.WaitGroup
		var accepted atomic.Int32
		for range 32 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				if _, err := s.Do(q); err == nil {
					accepted.Add(1)
				}
				s.Tick()
			}()
		}
		wg.Wait()
		if accepted.Load() != 1 {
			t.Fatalf("%s accepted %d times", q.Op, accepted.Load())
		}
	}
	race()
	q.Token, q.Op = host.Token, "start"
	started := must(t, s, q)
	q.Op, q.Count = "act", &started.Count
	q.Action, _ = json.Marshal([]int{started.Game.Hand[0], 0})
	race()
	q.Op = "poll"
	after := must(t, s, q)
	if after.Game.Pick != started.Game.Hand[0] || after.Count != started.Count+1 {
		t.Fatal("duplicate or lost move")
	}
}

func TestDiscardPausedRace(t *testing.T) {
	now := time.Now()
	s := New(func() time.Time { return now })
	host := must(t, s, Request{GameID: "athletics", Op: "create"})
	q := Request{GameID: "athletics", Code: host.Code, Token: host.Token, Op: "add"}
	must(t, s, q)
	q.Op = "start"
	must(t, s, q)
	now = now.Add(2 * time.Hour)
	s.Tick()
	if s.Lookup(q.Code) != "" {
		t.Fatal("expired match retained")
	}
}

func BenchmarkRoomPoll(b *testing.B) {
	s := New(time.Now)
	queries := make([]Request, 500)
	for i := range queries {
		host := must(b, s, Request{Op: "create", GameID: "bulls"})
		queries[i] = Request{GameID: "bulls", Op: "poll", Code: host.Code, Token: host.Token, Rev: host.Rev}
	}
	b.ReportAllocs()
	b.ResetTimer()
	b.RunParallel(func(pb *testing.PB) {
		i := 0
		for pb.Next() {
			if reply, err := s.Do(queries[i]); err != nil || !reply.Same {
				b.Fatal(err)
			}
			i = (i + 1) % len(queries)
		}
	})
}

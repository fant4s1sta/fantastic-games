package athletics

import (
	"bufio"
	"encoding/json"
	"os"
	"os/exec"
	"reflect"
	"testing"
	"time"
)

func TestBrowserParity(t *testing.T) {
	if _, err := exec.LookPath("node"); err != nil {
		t.Skip("Node required for browser parity")
	}
	seeds := os.Getenv("REPLAY_SEEDS")
	if seeds == "" {
		seeds = "12"
	}
	cmd := exec.Command("node", "../../../tests/games/athletics/replay.mjs", seeds)
	cmd.Stderr = os.Stderr
	out, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	if err = cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer cmd.Process.Kill()
	var g *Game
	scanner := bufio.NewScanner(out)
	actions, complete := 0, 0
	for scanner.Scan() {
		var r struct {
			Names      []string
			Seed       uint32
			Settings   Settings
			Step, Seat int
			View       map[string]any
			Action     json.RawMessage
			Auto       bool
		}
		if err := json.Unmarshal(scanner.Bytes(), &r); err != nil {
			t.Fatal(err)
		}
		if r.Step == 0 {
			g = New(r.Names, r.Settings, r.Seed)
		}
		data, err := json.Marshal(g.View(r.Seat))
		if err != nil {
			t.Fatal(err)
		}
		var got map[string]any
		if err = json.Unmarshal(data, &got); err != nil {
			t.Fatal(err)
		}
		if !reflect.DeepEqual(got, r.View) {
			for key, v := range r.View {
				if !reflect.DeepEqual(got[key], v) {
					t.Fatalf("seed %d action %d %s: got %v want %v", r.Seed, r.Step, key, got[key], v)
				}
			}
			t.Fatalf("unexpected fields: %s", data)
		}
		if g.Finished() {
			g.Close()
			complete++
			continue
		}
		actions++
		if r.Auto {
			if !g.Auto(r.Seat) {
				t.Fatal("bot failed")
			}
			continue
		}
		var id int
		var ids []int
		var action any
		if json.Unmarshal(r.Action, &id) == nil {
			action = id
		} else if json.Unmarshal(r.Action, &ids) == nil {
			action = ids
		}
		if !g.Act(r.Seat, action, time.Time{}) {
			t.Fatalf("invalid action %s", r.Action)
		}
	}
	if err = scanner.Err(); err != nil {
		t.Fatal(err)
	}
	if err = cmd.Wait(); err != nil {
		t.Fatal(err)
	}
	if complete == 0 || actions == 0 {
		t.Fatal("no replay")
	}
	t.Logf("%d matches, %d decisions", complete, actions)
}

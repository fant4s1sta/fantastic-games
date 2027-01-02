package transport

import (
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"fantastic-games/server/rooms"
	"github.com/gorilla/websocket"
)

func TestPrivatePushAndReconnect(t *testing.T) {
	s := rooms.New(time.Now)
	test := httptest.NewServer(New(fstest.MapFS{}, s))
	defer test.Close()
	type message struct {
		Error, Code, Token string
		Same               bool
		Rev, Me            int
		Game               struct {
			Players []struct{ Hand []int }
		}
	}
	command := func(q rooms.Request) message {
		reply, err := s.Do(q)
		if err != nil {
			t.Fatal(err)
		}
		var m message
		if err = json.Unmarshal(reply.Data, &m); err != nil {
			t.Fatal(err)
		}
		return m
	}
	host := command(rooms.Request{Op: "create", GameID: "athletics"})
	guest := command(rooms.Request{Op: "join", Code: host.Code, GameID: "athletics"})
	dial := func(token string, rev int) *websocket.Conn {
		c, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(test.URL, "http")+"/api/rooms/ws", nil)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { c.Close() })
		if err = c.WriteJSON(rooms.Request{Code: host.Code, GameID: "athletics", Token: token, Rev: rev}); err != nil {
			t.Fatal(err)
		}
		return c
	}
	read := func(c *websocket.Conn) message {
		var m message
		c.SetReadDeadline(time.Now().Add(3 * time.Second))
		if err := c.ReadJSON(&m); err != nil {
			t.Fatal(err)
		}
		return m
	}
	if m := read(dial("unknown", 0)); m.Error == "" || m.Token != "" {
		t.Fatal("invalid credentials accepted")
	}
	c := dial(guest.Token, guest.Rev)
	if !read(c).Same {
		t.Fatal("expected subscription acknowledgement")
	}
	start := command(rooms.Request{Op: "start", Code: host.Code, GameID: "athletics", Token: host.Token})
	pushed := read(c)
	if pushed.Rev != start.Rev || pushed.Token != guest.Token || pushed.Me != 1 || len(pushed.Game.Players[0].Hand) != 0 || len(pushed.Game.Players[1].Hand) != 8 {
		t.Fatal("incorrect private view")
	}
	c.Close()
	if m := read(dial(host.Token, host.Rev)); m.Rev != start.Rev || len(m.Game.Players[1].Hand) != 0 {
		t.Fatal("reconnect missed update")
	}
	command(rooms.Request{Op: "leave", Code: host.Code, GameID: "athletics", Token: host.Token})
	command(rooms.Request{Op: "leave", Code: host.Code, GameID: "athletics", Token: guest.Token})
}

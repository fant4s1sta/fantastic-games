package transport

import (
	"net/http"
	"time"

	"fantastic-games/server/rooms"
	"github.com/gorilla/websocket"
)

// Use the default same-host Origin check. Credentials are never placed in the URL.
var upgrader = websocket.Upgrader{HandshakeTimeout: 5 * time.Second}

func (h *handler) subscribe(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	defer conn.Close()
	conn.SetReadLimit(maxRequest)
	conn.SetReadDeadline(time.Now().Add(8 * time.Second))
	var req rooms.Request
	if conn.ReadJSON(&req) != nil {
		return
	}
	req.Op = "poll"
	// Only the reader handles pong frames. The writer owns the subscription cursor.
	done := make(chan struct{})
	alive := make(chan struct{}, 1)
	conn.SetReadDeadline(time.Now().Add(32 * time.Second))
	conn.SetPongHandler(func(string) error {
		select {
		case alive <- struct{}{}:
		default:
		}
		return conn.SetReadDeadline(time.Now().Add(32 * time.Second))
	})
	go func() {
		defer close(done)
		// Only the first frame carries data. Further input must be control frames.
		conn.NextReader()
	}()
	heartbeat := time.NewTicker(15 * time.Second)
	defer heartbeat.Stop()
	var changes <-chan struct{}
	for {
		reply, err := h.service.Do(req)
		conn.SetWriteDeadline(time.Now().Add(5 * time.Second))
		if err != nil {
			conn.WriteJSON(map[string]string{"error": err.Error()})
			return
		}
		if changes == nil || !reply.Same {
			if conn.WriteMessage(websocket.TextMessage, reply.Data) != nil {
				return
			}
		}
		req.Rev, changes = reply.Rev, reply.Changes
		select {
		case <-done:
			return
		case <-changes:
		case <-alive:
		case <-heartbeat.C:
			if conn.WriteControl(websocket.PingMessage, nil, time.Now().Add(5*time.Second)) != nil {
				return
			}
		}
	}
}

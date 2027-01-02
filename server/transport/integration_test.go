package transport

import (
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"strconv"
	"sync/atomic"
	"testing"
	"time"

	"fantastic-games/server/rooms"
)

// Run the existing client contract tests against a real HTTP server. Only this
// isolated test handler can advance the clock without waiting for timeouts.
func TestClientContracts(t *testing.T) {
	if _, err := exec.LookPath("node"); err != nil {
		t.Skip("Node required for client tests")
	}
	var ms atomic.Int64
	service := rooms.New(func() time.Time { return time.UnixMilli(ms.Load()) })
	root, err := os.OpenRoot("../../public")
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	app := New(root.FS(), service)
	test := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/advance" && r.Method == "POST" {
			delta, err := strconv.ParseInt(r.URL.Query().Get("ms"), 10, 64)
			if err != nil {
				w.WriteHeader(400)
				return
			}
			ms.Add(delta)
			service.Tick()
			w.WriteHeader(204)
			return
		}
		app.ServeHTTP(w, r)
	}))
	defer test.Close()
	cmd := exec.Command("node", "--test", "--test-concurrency=1", "catalog.mjs", "rooms.mjs", "athletics.mjs")
	cmd.Dir = "../../tests/integration"
	cmd.Env = append(os.Environ(), "FG_TEST_URL="+test.URL)
	output, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("%v\n%s", err, output)
	}
	t.Log(string(output))
}

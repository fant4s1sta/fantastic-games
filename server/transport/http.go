// Package transport serves the H5 client and exposes the same room protocol
// over HTTP commands and per-seat WebSocket subscriptions.
package transport

import (
	"encoding/json"
	"io"
	"io/fs"
	"mime"
	"net/http"
	"path"
	"regexp"
	"strings"
	"time"

	"fantastic-games/server/rooms"
)

type handler struct {
	public  fs.FS
	service *rooms.Service
}

func New(public fs.FS, service *rooms.Service) http.Handler { return &handler{public, service} }

var codePattern = regexp.MustCompile(`^[0-9]{6}$`)

const maxRequest = 4096

func (h *handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("X-Content-Type-Options", "nosniff")
	route := r.URL.Path
	if route == "/api/rooms/ws" && r.Method == "GET" {
		h.subscribe(w, r)
		return
	}
	if r.Method == "POST" && (route == "/api/rooms" || route == "/api" || route == "/api/games/athletics") {
		h.command(w, r)
		return
	}
	if r.Method != "GET" && r.Method != "HEAD" {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	if code := r.URL.Query().Get("room"); route == "/" && codePattern.MatchString(code) {
		id := h.service.Lookup(code)
		if id == "" {
			id = "athletics"
		}
		http.Redirect(w, r, "/games/"+id+"/?room="+code, http.StatusFound)
		return
	}
	h.static(w, r)
}

func (h *handler) command(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	if media, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); media != "application/json" {
		w.WriteHeader(http.StatusUnsupportedMediaType)
		return
	}
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxRequest))
	if err != nil {
		w.WriteHeader(http.StatusRequestEntityTooLarge)
		return
	}
	var req rooms.Request
	if json.Unmarshal(data, &req) != nil {
		json.NewEncoder(w).Encode(map[string]string{"error": "请求格式错误"})
		return
	}
	if r.URL.Path != "/api/rooms" {
		req.GameID = "athletics"
	}
	reply, err := h.service.Do(req)
	if err != nil {
		json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
		return
	}
	w.Write(reply.Data)
}

var types = map[string]string{
	".js": "text/javascript; charset=utf-8", ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
	".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml",
}

func (h *handler) static(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimPrefix(r.URL.Path, "/")
	if strings.HasSuffix(r.URL.Path, "/") {
		name += "index.html"
	}
	if !fs.ValidPath(name) || strings.Contains(name, "\\") {
		http.NotFound(w, r)
		return
	}
	contentType := types[path.Ext(name)]
	if contentType == "" {
		if info, err := fs.Stat(h.public, name+"/index.html"); err == nil && info.Mode().IsRegular() {
			url := *r.URL
			url.Path += "/"
			http.Redirect(w, r, url.RequestURI(), http.StatusPermanentRedirect)
			return
		}
		http.NotFound(w, r)
		return
	}
	file, err := h.public.Open(name)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer file.Close()
	info, err := file.Stat()
	reader, ok := file.(io.ReadSeeker)
	if err != nil || !info.Mode().IsRegular() || !ok {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", contentType)
	if strings.HasPrefix(contentType, "image/") {
		w.Header().Set("Cache-Control", "public, max-age=86400")
	} else {
		w.Header().Set("Cache-Control", "no-cache")
	}
	http.ServeContent(w, r, name, info.ModTime().Truncate(time.Second), reader)
}

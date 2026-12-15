// All games share an origin. Keep each game's saves separate from lobby preferences.
export function storage(prefix, area = 'localStorage') {
  return {
    get(key, fallback = null) {
      try {
        return JSON.parse(globalThis[area].getItem(prefix + key)) ?? fallback
      } catch {
        return fallback
      }
    },
    put(key, value) {
      try {
        const store = globalThis[area]
        if (value == null) store.removeItem(prefix + key)
        else store.setItem(prefix + key, JSON.stringify(value))
      } catch {
        // The games also run when a private browser disallows persistence.
      }
    },
  }
}
export const lobby = storage('fg:lobby:')
export const lobbySession = storage('fg:lobby:', 'sessionStorage')
export const athletics = storage('hn-')

export function getFavorites() {
  return new Set(lobby.get('favorites', []))
}

export function toggleFavorite(id, favorites = getFavorites()) {
  if (!favorites.delete(id)) favorites.add(id)
  lobby.put('favorites', [...favorites])
  return favorites.has(id)
}

export function rememberGame(id) {
  const recent = lobby.get('recent', [])
  lobby.put('recent', [id, ...recent.filter((key) => key !== id)].slice(0, 20))
}

export function gameStorage(id) {
  return id === 'athletics' ? athletics : storage('fg:' + id + ':')
}

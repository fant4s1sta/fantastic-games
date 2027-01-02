import { gamePath } from '../../catalog.js'
import { getProfile } from '../profile.js'
import { gameStorage } from '../storage.js'

async function request(data) {
  const response = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('房间服务不可用')
  return response.json()
}

// The lobby only needs a game identifier. Joining happens on the destination page.
export async function roomPath(code) {
  const result = await request({ op: 'lookup', code })
  if (result.error) throw new Error(result.error)
  return gamePath(result.gameId) + '?join=' + code
}

export function createRoomClient(gameId, { onRoom, onClose, notify }) {
  const store = gameStorage(gameId)
  let room = null
  let socket = null
  let pending = false
  let queued = null
  let connected = false
  let generation = 0
  let retryTimer, watchTimer, fallbackTimer
  let retryDelay = 1000

  function disconnect() {
    generation++
    connected = false
    clearTimeout(retryTimer)
    clearTimeout(watchTimer)
    clearTimeout(fallbackTimer)
    const previous = socket
    socket = null
    previous?.close()
  }

  function clear() {
    disconnect()
    room = queued = null
    store.put('room', null)
    onClose()
  }

  function credentials() {
    return { gameId, code: room?.code, token: room?.token, rev: room?.rev }
  }

  // HTTP acknowledges commands. A simultaneous push can cover the same or a later revision.
  function apply(next, op = 'poll') {
    if (next.same || (room && next.rev <= room.rev)) return
    if (!room || room.finished !== next.finished) {
      store.put('room', next.finished ? null : { code: next.code, token: next.token })
    }
    room = next
    onRoom(room, op)
  }

  function receive(next) {
    if (pending) {
      if (next.error || !queued || next.rev > queued.rev) queued = next
    } else if (next.error) {
      clear()
      notify(next.error)
    } else apply(next)
  }

  // Only use HTTP polling while the WebSocket is unavailable (e.g. a proxy without Upgrade).
  function fallback() {
    clearTimeout(fallbackTimer)
    // A late HTTP response from a previous connection must not restart polling.
    const version = generation
    const active = () => version === generation && room && !connected
    async function sync() {
      if (!active()) return
      try {
        const next = await request({ op: 'poll', ...credentials() })
        if (active()) receive(next)
      } catch {
        // The subscription will retry independently.
      }
      if (active()) fallbackTimer = setTimeout(sync, 2000)
    }
    fallbackTimer = setTimeout(sync, 1000)
  }

  function watch() {
    if (!room) return
    disconnect()
    fallback()
    connect()
  }

  function connect() {
    const url = new URL('/api/rooms/ws', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    function retry() {
      retryTimer = setTimeout(connect, retryDelay)
      retryDelay = Math.min(15000, retryDelay * 2)
    }
    try {
      socket = new WebSocket(url.href)
    } catch {
      retry()
      return
    }
    const ws = socket
    watchTimer = setTimeout(() => ws.close(), 8000)
    ws.onopen = () => {
      if (socket === ws) ws.send(JSON.stringify(credentials()))
    }
    ws.onmessage = (event) => {
      if (socket !== ws) return
      clearTimeout(watchTimer)
      if (!connected) {
        generation++
        clearTimeout(fallbackTimer)
        retryDelay = 1000
        connected = true
      }
      receive(JSON.parse(event.data))
    }
    ws.onclose = () => {
      if (socket !== ws) return
      socket = null
      clearTimeout(watchTimer)
      if (connected) {
        connected = false
        fallback()
      }
      retry()
    }
  }

  window.addEventListener('pagehide', disconnect)
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) watch()
  })
  window.addEventListener('online', watch)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) watch()
  })

  async function send(op, extra = {}) {
    if (pending) return
    pending = true
    const profile = ['create', 'join', 'resume'].includes(op) ? getProfile() : null
    let next
    try {
      next = await request({
        ...credentials(),
        op,
        name: profile?.name,
        avatarId: profile?.id,
        count: room?.count,
        ...extra,
      })
    } catch {
      notify(room ? '网络中断，正在重连…' : '连接失败，请检查网络')
      if (room) watch()
    } finally {
      pending = false
    }
    if (next?.error) {
      if (op === 'resume') clear()
      notify(next.error)
    } else if (next) {
      if (op === 'leave') return clear()
      const first = !room
      apply(next, op)
      if (first) watch()
    }
    if (queued && room) receive(queued)
    queued = null
  }

  return {
    send,
    join(code) {
      if (!/^\d{6}$/.test(code)) {
        notify('请输入 6 位房间号')
        return
      }
      const saved = store.get('room')
      return saved?.code === code ? send('resume', saved) : send('join', { code })
    },
    resume() {
      const saved = store.get('room')
      if (saved) return send('resume', saved)
    },
    act(action) {
      return send('act', { action })
    },
  }
}

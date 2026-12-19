import { bindGameNavigation, games } from '../catalog.js'
import { gameHome } from './game-home.js'
import { gameStorage, rememberGame, getFavorites, toggleFavorite } from './storage.js'
import { icon } from './icons.js'
import { createRoomClient } from './rooms/client.js'
import { entryPanel, waitingPanel, invite, playerBadge } from './rooms/ui.js'

export const $ = (selector) => document.querySelector(selector)

export function choices(name, title, labels, first, selected) {
  const options = labels
    .map(
      (label, i) => `
    <label>
      <input type="radio" name="${name}" value="${first + i}" ${first + i === selected ? 'checked' : ''}>
      <span>${label}</span>
    </label>`,
    )
    .join('')
  return `<fieldset class="choices"><legend>${title}</legend><div>${options}</div></fieldset>`
}

export function onlineScores(room, turn, details) {
  return room.players
    .map(
      (_, i) =>
        `<div class="online-score ${turn === i && !room.finished ? 'active' : ''}">${playerBadge(room, i, details[i])}</div>`,
    )
    .join('')
}

export function table(id, rules, onLocal) {
  const app = $('#app')
  const navigate = bindGameNavigation(app)
  const game = games.find((item) => item.id === id)
  const store = gameStorage(id)
  rememberGame(id)
  document.documentElement.style.setProperty('--sky', game.color)
  document.body.className = id
  app.innerHTML = `
    <div id="start"></div>
    <div id="match" hidden>
      <header><a href="/" aria-label="返回桌游大厅">${icon('back', 21)}大厅</a><h1>${game.name}</h1><button id="help" data-do="rules" aria-label="游戏规则">${icon('help')}</button></header>
      <section class="table" id="waiting" hidden></section>
      <section class="table" id="play" hidden>
        <div class="room-label" hidden></div>
        <div class="score"></div>
        <div class="board"></div>
        <div class="status" aria-live="polite"></div>
        <div class="controls"></div>
      </section>
    </div>
    <dialog><div id="dialog-body"></div></dialog>`
  const home = $('#start')
  const match = $('#match')
  const dialog = $('dialog')
  const params = new URLSearchParams(location.search)
  let room = null,
    callbacks,
    noticeTimer,
    backToLobby = false
  function show(body) {
    $('#dialog-body').innerHTML = body
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
  }
  function notify(text) {
    $('.room-notice')?.remove()
    const message = document.createElement('div')
    message.className = 'room-notice'
    message.setAttribute('role', 'status')
    message.textContent = text
    ;(dialog.open ? dialog : app).append(message)
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => message.remove(), 2800)
  }
  function showMatch() {
    home.hidden = true
    match.hidden = false
    window.scrollTo(0, 0)
  }
  function startLocal(saved, mode) {
    dialog.close()
    showMatch()
    $('#play').hidden = false
    onLocal(saved, mode)
  }
  function updateFavorite(selected) {
    const button = home.querySelector('[data-do=favorite]')
    button.setAttribute('aria-pressed', selected)
    button.setAttribute('aria-label', selected ? '取消收藏' : '收藏游戏')
  }
  function setup() {
    callbacks.pause?.()
    dialog.close()
    match.hidden = true
    home.hidden = false
    const resume = [
      store.get('room')
        ? `<button data-do="resume" class="resume">返回在线房间 ${icon('arrow', 15)}</button>`
        : '',
      store.get('save')
        ? `<button data-mode="resume" class="resume">继续本地对局 ${icon('arrow', 15)}</button>`
        : '',
    ].join('')
    home.innerHTML = gameHome(game, {
      tools: `<button class="circle" data-do="favorite">${icon('heart')}</button>`,
      resume,
      links:
        (game.sameScreen ? `<button data-mode="double">${icon('group')}双人同屏</button>` : '') +
        `<button data-do="rules">${icon('book')}游戏规则</button>`,
    })
    updateFavorite(getFavorites().has(id))
    window.scrollTo(0, 0)
  }
  function entry(code) {
    show(
      `<div class="sheet"><h2>在线对战</h2>${callbacks.options || ''}${entryPanel(code)}<button class="plain" data-do="dismiss">返回游戏首页</button></div>`,
    )
  }
  function confirmLeave() {
    if (!room.game || room.finished) {
      client.send('leave')
      return
    }
    const warning = room.solo
      ? '离开后本局将结束，无法恢复。'
      : room.bots
        ? '离开后将由 AI 接替你的座位。暂时断网可重连。'
        : '离开将视为弃权，对方获胜。暂时断网可在 90 秒内重连。'
    show(
      `<div class="sheet"><h2>确认离开？</h2><p>${warning}</p><button class="primary" data-do="dismiss">继续对局</button><button data-do="leave">${room.bots ? '确认离开' : '弃权并离开'}</button></div>`,
    )
  }
  function renderOnline(next, op) {
    if (!room) {
      callbacks.pause?.()
      showMatch()
    }
    if (!room || op !== 'poll' || !!room.game !== !!next.game || next.finished !== room.finished) {
      backToLobby = false
      dialog.close()
    }
    room = next
    $('#waiting').hidden = !!room.game
    $('#play').hidden = !room.game
    if (!room.game) {
      $('.controls').replaceChildren()
      $('#waiting').innerHTML =
        waitingPanel(room, { hint: callbacks.roomHint?.(room) ?? callbacks.hint }) +
        '<button class="plain" data-do="leave">离开房间</button>'
      return
    }
    $('#waiting').replaceChildren()
    const { code, me, players, game: state, finished, forfeit } = room
    const opponent = players.find((p, i) => i !== me)
    const label = $('.room-label')
    label.hidden = false
    const status =
      players.length !== 2
        ? players.length + ' 人对局'
        : opponent.left
          ? opponent.name + ' 已离开'
          : opponent.away
            ? opponent.name + ' 离线，等待重连'
            : ''
    label.textContent = '在线 · 房间 ' + code + (status ? '　' + status : '')
    callbacks.render(state, me, finished, room)
    if (forfeit != null)
      $('.status').textContent = forfeit === me ? '你已弃权' : players[forfeit].name + ' 弃权，你获胜！'
    const host = me === room.host
    if (room.solo) {
      label.textContent = '单人对战 AI · ' + players.length + ' 人对局'
      $('.controls').innerHTML = finished
        ? '<button class="primary" data-do="again">再来一局</button><button data-do="leave">返回首页</button>'
        : '<button data-do="exit">结束对局</button>'
      return
    }
    $('.controls').innerHTML = finished
      ? `${host ? '<button class="primary" data-do="again">返回房间</button>' : '<span>等待房主再开一局</span>'}<button data-do="leave">离开房间</button>`
      : '<button data-do="exit">离开房间</button>'
  }
  const client = createRoomClient(id, {
    onRoom: renderOnline,
    notify,
    onClose() {
      if (backToLobby) {
        navigate('/')
        return
      }
      room = null
      $('#waiting').replaceChildren()
      $('.controls').replaceChildren()
      $('#waiting').hidden = $('#play').hidden = $('.room-label').hidden = true
      history.replaceState(null, '', location.pathname)
      setup()
    },
  })
  $('header a').onclick = (e) => {
    if (room) {
      e.preventDefault()
      backToLobby = true
      confirmLeave()
    }
  }
  app.addEventListener('click', (e) => {
    const mode = e.target.closest('[data-mode]')?.dataset.mode
    if (mode === 'single' && callbacks.soloOptions) {
      show(`<div class="sheet"><h2>单人对战 AI</h2>${callbacks.soloOptions}
        ${callbacks.options || ''}<button class="primary" data-do="newRoom">开始游戏</button>
        <button class="plain" data-do="dismiss">返回游戏首页</button></div>`)
      return
    }
    if (mode) {
      const saved = store.get('save')
      if (mode === 'resume') startLocal(saved, mode)
      else if (saved && !dialog.open) {
        show(`<div class="sheet"><h2>开始新对局？</h2><p>新对局会替换当前的本地存档。</p>
          <button class="primary" data-mode="${mode}">开始新对局</button>
          <button data-mode="resume">继续本地对局</button>
          <button class="plain" data-do="dismiss">取消</button></div>`)
      } else startLocal(null, mode)
      return
    }
    const op = e.target.closest('[data-do]')?.dataset.do
    switch (op) {
      case 'rules':
        show(
          `<div class="sheet"><h2>游戏规则</h2><p>${rules}</p><button data-do="dismiss" class="primary">知道了</button></div>`,
        )
        break
      case 'favorite': {
        const selected = toggleFavorite(id)
        updateFavorite(selected)
        notify(selected ? '已加入我的收藏' : '已取消收藏')
        break
      }
      case 'online':
        entry()
        break
      case 'newRoom':
        client.send('create', callbacks.createOptions?.())
        break
      case 'join':
        client.join($('#code').value.trim())
        break
      case 'resume':
        client.resume()
        break
      case 'start':
      case 'leave':
      case 'again':
      case 'add':
      case 'remove':
        client.send(op)
        break
      case 'exit':
        backToLobby = false
        confirmLeave()
        break
      case 'dismiss':
        backToLobby = false
        dialog.close()
        break
      case 'invite':
        invite(room, notify, (body) => {
          show(
            `<div class="sheet"><h2>邀请好友</h2>${body}<button class="primary" data-do="dismiss">知道了</button></div>`,
          )
          $('#invite').select()
        })
    }
  })
  dialog.oncancel = () => {
    backToLobby = false
  }
  return {
    store,
    setup,
    act: client.act,
    open(online) {
      callbacks = online
      setup()
      const code = params.get('room') || params.get('join')
      if (code || params.has('resume')) history.replaceState(null, '', location.pathname)
      if (code) {
        entry(code)
        if (params.has('join')) client.join(code)
      } else if (params.has('resume') && store.get('room')) {
        client.resume()
      } else if (params.has('resume') && store.get('save')) startLocal(store.get('save'), 'resume')
    },
  }
}

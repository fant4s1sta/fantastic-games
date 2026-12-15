import { bindGameNavigation, games, gamePath } from '../catalog.js'
import { roomPath } from '../shared/rooms/client.js'
import { lobby, lobbySession, gameStorage, getFavorites, toggleFavorite } from '../shared/storage.js'
import { avatars } from '../shared/avatars.js'
import { mountProfileEditor, saveProfileEditor } from '../shared/profile-editor.js'
import { getProfile } from '../shared/profile.js'
import { icon as glyph } from '../shared/icons.js'
const icon = (name, size = 21) => glyph(name, size)

const $ = (selector) => document.querySelector(selector)
const tabs = [
  ['all', '游戏大厅', 'pad'],
  ['favorites', '我的收藏', 'heart'],
  ['recent', '最近玩过', 'history'],
]
const dialog = $('dialog')
const search = $('.search input')
const feature = $('.feature')
const nav = $('nav')
const navigate = bindGameNavigation($('main'))
let activeTab = restoreTab()
let current = 0
let toastId
let favorites

function restoreTab() {
  // Consume old bookmarks once so they won't override later selections on return.
  const linked = tabs.find(([id]) => location.hash === '#' + id)
  if (linked) {
    history.replaceState(history.state, '', location.pathname + location.search)
    return linked
  }
  const saved = lobbySession.get('tab')
  return tabs.find(([id]) => id === saved) ?? tabs[0]
}

function selectTab(id) {
  const tab = tabs.find(([key]) => key === id)
  if (!tab) return
  activeTab = tab
  lobbySession.put('tab', id)
  search.value = ''
  renderShelf()
  window.scrollTo(0, 0)
}

function notify(text) {
  $('#message').textContent = text
  clearTimeout(toastId)
  toastId = setTimeout(() => ($('#message').textContent = ''), 1600)
}

function renderProfile() {
  const profile = getProfile()
  $('#profile').innerHTML = `<img alt="" src="${avatars[profile.id - 1].src}">`
  $('#profile').title = profile.name
}

function openForm(type) {
  const join = type === 'join'
  $('dialog h2').textContent = join ? '加入房间' : '玩家资料'
  $('#fields').innerHTML = join
    ? `<label>输入房间号，自动识别游戏<input required name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="输入 6 位房间号" autocomplete="off"></label>
    <p role="alert" id="join-error"></p><button class="primary">加入房间 ${icon('enter')}</button>`
    : `<div class="profile-editor"></div>
    <button class="primary">保存</button>
    <small class="credit" lang="en">Fantastic Games by <strong>Fantasista</strong></small>`
  if (!join) mountProfileEditor($('.profile-editor'), getProfile())
  dialog.showModal()
  if (join) $('input[name=code]').focus()
}

function hasSave(id) {
  const store = gameStorage(id)
  return store.get('save') || store.get('room')
}
function stats(game) {
  return `<span>${icon('group', 17)}${game.players} 人</span><span>${icon('time', 16)}${game.minutes} 分钟</span>`
}
function renderSlide() {
  const game = games[current]
  const path = gamePath(game.id)
  const saved = hasSave(game.id)
  feature.style.setProperty('--sky', game.color)
  feature.dataset.game = game.id
  $('#slide').innerHTML = `
    <a href="${path}" class="scene" tabindex="-1" aria-hidden="true"><img src="${path + game.cover}" alt=""></a>
    <div class="pitch">
      <span class="pick">${icon('star', 18)}精选推荐</span>
      <h2>${game.logo ? `<img src="${path + game.logo}" alt="${game.name}">` : game.name}</h2>
      <div class="stats">${stats(game)}<span>${icon('tag', 16)}${game.genre}</span></div>
      <a class="primary" href="${path + (saved ? '?resume=1' : '')}">${icon('play', 20)}${saved ? '继续游戏' : '进入游戏'}</a>
    </div>`
  $('.pager').innerHTML = games
    .map(
      (g, i) =>
        `<button aria-label="查看${g.name}" aria-current="${current === i}" data-index="${i}"></button>`,
    )
    .join('')
}

function renderShelf() {
  const [id, name, symbol] = activeTab
  feature.hidden = id !== 'all'
  for (const button of nav.children) {
    button.setAttribute('aria-pressed', button.dataset.tab === id)
  }
  $('h1').innerHTML = icon(id === 'all' ? 'grid' : symbol, 27) + (id === 'all' ? '全部游戏' : name)
  const recent = lobby.get('recent', [])
  const list =
    id === 'favorites'
      ? games.filter((g) => favorites.has(g.id))
      : id === 'recent'
        ? recent.map((key) => games.find((g) => g.id === key)).filter(Boolean)
        : games
  const query = search.value.trim().toLowerCase()
  const results = list.filter((g) =>
    [g.id, g.name, g.genre, g.online ? '在线联机' : '', g.sameScreen ? '双人同屏' : ''].some((text) =>
      text.includes(query),
    ),
  )
  $('#shelf').innerHTML = results
    .map((game) => {
      const path = gamePath(game.id)
      const favorite = favorites.has(game.id)
      return `<article style="--color:${game.color}">
      <a href="${path}" title="${game.description}">
        <div class="cover"><img src="${path + game.cover}" alt=""></div>
        <div class="info"><h2>${game.name}</h2><div class="stats">${stats(game)}</div>${icon('right', 20)}</div>
      </a>
      <button class="favorite" data-key="${game.id}" aria-pressed="${favorite}" aria-label="${favorite ? '取消收藏' : '收藏'}${game.name}">${icon('heart', 19)}</button>
    </article>`
    })
    .join('')
  $('#empty').hidden = results.length > 0
  if (!results.length)
    $('#empty').innerHTML =
      `${icon(query ? 'search' : symbol, 42)}<p>${query ? '没有找到匹配的游戏' : id === 'favorites' ? '点击游戏卡片上的爱心，收藏喜欢的桌游' : '玩过的游戏会出现在这里'}</p>${query ? '<button class="primary" data-clear>清空搜索</button>' : '<button class="primary" data-tab="all">去游戏大厅</button>'}`
}

function step(offset) {
  current = (current + offset + games.length) % games.length
  renderSlide()
}
let startPoint
feature.addEventListener('touchstart', (e) => (startPoint = e.touches[0]), { passive: true })
feature.addEventListener('touchend', (e) => {
  if (!startPoint) return
  const end = e.changedTouches[0]
  const dx = end.clientX - startPoint.clientX
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(end.clientY - startPoint.clientY))
    step(dx > 0 ? -1 : 1)
  startPoint = null
})
feature.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  if (b.dataset.index !== undefined) step(Number(b.dataset.index) - current)
  else step(Number(b.dataset.step))
})
$('#shelf').addEventListener('click', (e) => {
  const b = e.target.closest('.favorite')
  if (!b) return
  const selected = toggleFavorite(b.dataset.key, favorites)
  renderShelf()
  notify(selected ? '已加入我的收藏' : '已取消收藏')
})
$('#empty').addEventListener('click', (e) => {
  if (e.target.closest('[data-clear]')) {
    search.value = ''
    renderShelf()
  }
})
search.addEventListener('input', renderShelf)
nav.innerHTML = tabs
  .map(([id, label, ico]) => `<button type="button" data-tab="${id}">${icon(ico, 22)}${label}</button>`)
  .join('')
document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-tab]')
  if (!trigger || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  selectTab(trigger.dataset.tab)
})
$('#profile').onclick = () => openForm('profile')
$('#join').onclick = () => openForm('join')
$('.dialog-head button').onclick = () => dialog.close()
$('form').onsubmit = async (e) => {
  e.preventDefault()
  const values = new FormData(e.target)
  if (values.has('code')) {
    const button = $('#fields .primary')
    button.disabled = true
    try {
      const url = await roomPath(values.get('code'))
      if (dialog.open && button.isConnected) {
        dialog.close()
        navigate(url)
      }
    } catch (err) {
      if (button.isConnected)
        $('#join-error').textContent =
          err instanceof TypeError || err.name === 'TimeoutError' ? '连接失败，请重试' : err.message
      button.disabled = false
    }
    return
  }
  saveProfileEditor(dialog)
  renderProfile()
  dialog.close()
}
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)))
function renderLobby() {
  // A page restored from the back/forward cache can have its own previous selection.
  lobbySession.put('tab', activeTab[0])
  favorites = getFavorites()
  renderProfile()
  renderSlide()
  renderShelf()
}
renderLobby()
window.addEventListener('pageshow', (event) => {
  if (event.persisted) renderLobby()
})

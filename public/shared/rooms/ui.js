import { gamePath } from '../../catalog.js'
import { avatarFor } from '../avatars.js'
import { icon } from '../icons.js'

export const escapeText = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const button = (op, label, cls = '', disabled = false) =>
  `<button type="button" data-do="${op}" class="${cls}" ${disabled ? 'disabled' : ''}>${label}</button>`

export function entryPanel(code = '') {
  return `<div class="room-entry">
    ${button('newRoom', icon('plus', 21) + '创建房间', 'room-primary')}
    <div class="room-divider">或加入好友的房间</div>
    <input id="code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" aria-label="六位房间号" placeholder="输入 6 位房间号" value="${/^\d{6}$/.test(code) ? code : ''}">
    ${button('join', icon('enter', 20) + '加入房间', 'room-join')}
  </div>`
}

// Detail is game-generated markup. All user-provided text is escaped here.
export function playerBadge(room, seat, detail = '') {
  const { name, avatarId } = room.players[seat]
  return `<span class="player-badge">
    <span class="player-face"><img src="${avatarFor(avatarId).src}" alt="">${seat === room.me ? '<small>我</small>' : ''}</span>
    <span class="player-info"><bdi class="player-name">${escapeText(name)}</bdi>
      ${detail ? `<span class="player-detail">${detail}</span>` : ''}
    </span>
  </span>`
}

export function waitingPanel(room, { start = '开始游戏', hint = '', options = '' } = {}) {
  const { players, me, host, max, min, bots, code } = room
  const owner = me === host
  const seats = players
    .map(
      (player, i) => `<div class="room-seat">
    ${playerBadge(room, i)}
    <small>${player.away ? '离线' : player.bot ? 'AI' : i === host ? '房主' : '已加入'}</small>
  </div>`,
    )
    .join('')
  return `<div class="room-panel">
    <div class="code"><small>房间号</small><h2>${code}</h2>
    ${button('invite', icon('copy', 17) + '邀请好友')}</div>
    <div class="room-count">房间成员 <strong>${players.length} / ${max}</strong></div>
    ${seats}
    ${players.length < min ? '<div class="room-seat empty">等待好友加入…</div>' : ''}
    ${owner && bots ? `<div class="room-tools">${button('add', '＋ 添加 AI', '', players.length === max)}${players.some((p) => p.bot) ? button('remove', '移除 AI') : ''}</div>` : ''}
    ${owner ? options : ''}
    <p>${escapeText(hint)}</p>
    ${owner ? button('start', start, 'room-primary', players.length < min || players.some((p) => p.away)) : '<div class="room-wait">等待房主开始游戏…</div>'}
  </div>`
}

export async function invite(room, notify, showLink) {
  const url = location.origin + gamePath(room.gameId) + '?room=' + room.code
  try {
    if (navigator.share) await navigator.share({ title: 'Fantastic Games · 房间 ' + room.code, url })
    else {
      await navigator.clipboard.writeText(url)
      notify('邀请链接已复制')
    }
  } catch (e) {
    if (e.name !== 'AbortError')
      showLink(
        `<p>分享链接，或请好友在大厅输入房号 ${room.code}</p><input id="invite" readonly value="${escapeText(url)}">`,
      )
  }
}

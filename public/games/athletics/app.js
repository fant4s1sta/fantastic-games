import { gameHome } from '../../shared/game-home.js'
import { bindGameNavigation, games } from '../../catalog.js'
import { createRoomClient } from '../../shared/rooms/client.js'
import {
  entryPanel,
  waitingPanel,
  playerBadge,
  invite,
  escapeText as esc,
} from '../../shared/rooms/ui.js'
import { cards } from './cards.js'
import { Game, prizes, wild, FINISH } from './game.js'
import { icon } from '../../shared/icons.js'
import { characters } from '../../shared/characters.js'
import { mountProfileEditor, saveProfileEditor } from '../../shared/profile-editor.js'
import { getProfile } from '../../shared/profile.js'
import { athletics, rememberGame } from '../../shared/storage.js'

const app = document.querySelector('#app'),
  modal = document.querySelector('#modal')
bindGameNavigation(app)
const { get, put } = athletics
const image = (id, alt = '') => `<img src="${characters[id - 1].src}" alt="${alt}">`
const btn = (id, label, cls = '', disable = false) =>
  `<button data-do="${id}" class="${cls}" ${disable ? 'disabled' : ''}>${label}</button>`
const circle = (id, ico, label) =>
  `<button data-do="${id}" aria-label="${label}" class="circle">${icon(ico)}</button>`
const dot = (i) => `<i class="dot p${i}"></i>`
let local,
  room,
  v,
  aiTimer,
  selection = [],
  mode = 'solo'
let config = get('config', { n: 4, draft: false, dual: false }),
  profile = getProfile()
let sound = get('sound', true),
  fast = get('fast', false),
  audio,
  toastTimer
const me = () => v?.me ?? 0
const params = new URL(location.href).searchParams
const joinCode = params.get('room') || params.get('join')
function toast(msg) {
  const el = modal.open ? modal.querySelector('.message') : document.querySelector('#toast')
  el.textContent = msg
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400)
}
function beep(hz = 500) {
  if (!sound) return
  try {
    audio ??= new AudioContext()
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      t = audio.currentTime
    osc.frequency.value = hz
    osc.frequency.exponentialRampToValueAtTime(hz * 1.52, t + 0.085)
    gain.gain.setValueAtTime(0.055, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12)
    osc.connect(gain).connect(audio.destination)
    osc.start()
    osc.stop(t + 0.13)
  } catch {}
}
function dialog(title, body, cls = '') {
  modal.className = cls
  modal.innerHTML = `<header><h2>${title}</h2>${circle('close', 'close', '关闭')}</header><section>${body}</section><div class="message" role="status"></div>`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
const game = games.find((item) => item.id === 'athletics')
function home() {
  const resume = get('room') || get('save')
  return gameHome(game, {
    tools:
      circle('sound', sound ? 'sound' : 'mute', sound ? '关闭音效' : '开启音效') +
      circle('settings', 'gear', '设置'),
    resume: resume ? btn('resume', '继续上次对局 ' + icon('arrow', 15), 'resume') : '',
    links:
      btn('gallery', icon('cards') + '角色图鉴') +
      btn('rules', icon('book') + '游戏规则') +
      btn('records', icon('trophy') + '比赛记录'),
  })
}
function settings() {
  dialog(
    '游戏设置',
    `<div class="rows">
    ${btn('sound', '游戏音效 <b>' + (sound ? '已开启' : '已关闭') + '</b>')}
    ${btn('fast', '单人 AI 速度 <b>' + (fast ? '快速' : '正常') + '</b>')}
    ${btn('profile', '玩家资料 ' + icon('arrow', 18))}
    ${btn('rules', '游戏规则 ' + icon('arrow', 18))}
    </div>`,
  )
}
function profileEditor() {
  dialog('玩家资料', `<div class="profile-editor"></div>${btn('saveProfile', '保存', 'big yellow')}`)
  mountProfileEditor(modal.querySelector('.profile-editor'), profile)
}
function rules() {
  dialog(
    '游戏规则',
    `<article>
    <h3>四场比赛，累计得分最高获胜</h3>
    <p>2～6 人参赛，同分共享胜利。每场暗选 1 名运动员，亮牌后轮流掷骰前进，每位运动员整局只能上场一次。双人每场派 2 名，三人也可选双角色，按点选顺序依次行动。</p>
    <h3>组建队伍</h3><p>快速玩法直接随机发牌。选秀玩法每轮先顺时针再逆时针选人，下一轮首选顺延。首场随机掷骰定先手，以后由上场最先被淘汰或最落后者先手，双角色则由上场得分最低者先手。</p>
    <h3>从起点走 30 步冲线</h3><p>点选「掷骰子」进行主要移动，主动技能出现时由你选择。被动技能自动结算，跌倒跳过下次主要移动。点击运动员头像查技能，点击赛况查看连锁记录。</p>
    <p>普通与狂野赛道交替。狂野赛道的 ★ 得 1 分，带正负数的箭头会额外移动，× 代表跌倒。</p>
    <h3>第二名冲线，本场结束</h3>
    <p>仅剩一人时自动取得剩余最高名次。额外积分始终保留。四场冠亚军分别得分如下。</p>
    ${prizes.map(([a, b], i) => `<div class="line">第 ${i + 1} 场 · ${track(i + 1)} <b>冠军 +${a}　亚军 +${b}</b></div>`).join('')}
    ${btn('gallery', '查看 36 名运动员', 'big yellow')}</article>`,
  )
}
function gallery() {
  dialog(
    '角色图鉴',
    `<div class="gallery">${cards
      .slice(1)
      .map((c) => btn('detail:' + c.id, image(c.id) + c.name, 'card'))
      .join('')}</div>`,
    'wide',
  )
}
function detail(id, back = false) {
  const c = cards[id],
    r = v?.racers.find((x) => x.id === id)
  dialog(
    c.name,
    `<div class="detail">${image(id)}<strong>${c.en}</strong><p>${c.skill}</p>
  ${r ? `<b>${esc(v.players[r.p].name)} · ${position(r)}</b>${r.copy || r.skill !== r.id ? '<p>当前能力 · ' + cards[r.copy || r.skill].name + '<br>' + cards[r.copy || r.skill].skill + '</p>' : ''}` : ''}</div>
  ${btn(back ? 'gallery' : 'close', back ? '返回图鉴' : '知道了', 'big yellow')}`,
  )
}
function records() {
  const list = get('records', [])
  dialog(
    '比赛记录',
    list.length
      ? list
          .map(
            (g) =>
              `<div class="record"><span>${g.date} · ${g.online ? '多人在线' : '单人对战'} · ${g.n} 人</span><h3>第 ${g.rank} 名　${g.score} 分</h3><p>冠军　${esc(g.winner)}</p></div>`,
          )
          .join('')
      : '<div class="empty">' +
          icon('trophy', 62) +
          '<h3>还没有比赛记录</h3>完成四场比赛后，在这里回顾成绩。</div>',
  )
}
function setup() {
  const solo = mode === 'solo'
  const controls = (k, opts) =>
    `<div class="tabs">${opts.map(([key, label]) => btn(k + ':' + key, label, Number(config[k]) === key ? 'chosen' : '')).join('')}</div>`
  dialog(
    solo ? '单人对战 AI' : '创建房间',
    `
    ${
      solo
        ? '<h3>参赛人数（含你）</h3>' +
          controls(
            'n',
            [2, 3, 4, 5, 6].map((n) => [n, n + ' 人']),
          )
        : ''
    }
    <h3>组队方式</h3>${controls('draft', [
      [0, '随机发牌'],
      [1, '轮流选秀'],
    ])}
    <p>${config.draft ? '按蛇形顺序挑选运动员，组建你的队伍。' : '系统随机分配运动员，直接进入赛前选人。'}</p>
    ${
      !solo || config.n === 3
        ? '<h3>三人赛制</h3>' +
          controls('dual', [
            [0, '单角色'],
            [1, '双角色'],
          ])
        : ''
    }
    <div class="notice">${icon('trophy')}<span>共 4 场 · 普通与狂野赛道交替<br>${solo ? '每人每场派出 ' + (config.n === 2 || (config.n === 3 && config.dual) ? 2 : 1) + ' 名运动员' : '支持 2～6 人，双人局自动使用双角色'}</span></div>
    ${btn(solo ? 'startSolo' : 'create', solo ? '开始比赛' : '创建房间', 'big yellow')}`,
  )
}
function online() {
  dialog('多人在线对战', entryPanel(joinCode))
}
function lobby() {
  const n = room.players.length
  const dual = n === 2 || (n === 3 && room.settings.dual)
  const hint =
    (room.settings.draft ? '轮流选秀' : '随机发牌') + ' · ' + (dual ? '双' : '单') + '角色 · 共 4 场'
  return '<div class="panel lobby">' + waitingPanel(room, { start: '开始比赛', hint }) + '</div>'
}
const track = (r) => (r % 2 ? '普通赛道' : '狂野赛道')
const position = (r) => r.done || (r.pos ? '第 ' + r.pos + ' 格' : '起点') + (r.down ? ' · 跌倒' : '')
function player(i) {
  return i === me() ? '你' : esc(v.players[i].name)
}
function waiting() {
  return '等待 ' + v.q.waiting.map(player).join('、') + '…'
}
function standings() {
  if (!room) {
    const scores = v.players.map(({ i, score }) =>
      btn('scores', dot(i) + player(i) + ' <b>' + score + '</b>'),
    )
    return `<div class="standing">${scores.join('')}</div>`
  }
  const crowded = v.players.length > 4 || v.players.length === 3
  const seats = v.players.map(({ i, score }) => {
    const detail = dot(i) + score + ' 分'
    return btn('scores', playerBadge(room, i, detail), v.q.waiting.includes(i) ? 'acting' : '')
  })
  return `<div class="standings${crowded ? ' crowded' : ''}">${seats.join('')}</div>`
}
function scoreName(i) {
  return room ? playerBadge(room, i, dot(i) + '队伍 ' + (i + 1)) : `<span>${dot(i)}${player(i)}</span>`
}
function team() {
  const draft = v.phase === 'draft',
    q = v.q,
    mine = q.waiting.includes(me())
  const hand = v.players[me()].hand
  const ids = draft ? q.pool : hand
  const need = draft ? 1 : v.settings.dual ? 2 : 1
  const current = selection.at(-1)
  return `<div class="panel team">
    <div class="team-top"><h2>${draft ? '挑选运动员' : '选择出场选手'}</h2><b>${draft ? q.stage.join(' / ') + ' 轮' : track(v.round)}</b></div>
    ${room ? standings() : ''}
    <p>${!mine ? waiting() : draft ? '轮到你选 1 名运动员' : need === 2 ? '暗选 2 名运动员，按选择顺序行动' : '暗选 1 名运动员，每人只能出赛一次'}</p>
    ${!draft ? `<div class="line"><span>先手 · ${player(v.first)}</span><span>冠 +${prizes[v.round - 1][0]}　亚 +${prizes[v.round - 1][1]}</span></div>` : ''}
    <div class="choices ${ids.length > 4 ? 'dense' : ''}">${ids.map((id) => btn('pick:' + id, image(id) + cards[id].name + (selection.includes(id) ? '<b>' + (selection.indexOf(id) + 1) + '</b>' : ''), 'card ' + (selection.includes(id) ? 'chosen' : ''))).join('')}</div>
    <div class="skill">${current ? '<strong>' + cards[current].name + '</strong>　' + cards[current].skill : '点选角色查看技能'}</div>
    ${draft ? '<div class="hand">我的队伍 ' + hand.map((id) => btn('info:' + id, image(id))).join('') + '</div>' : ''}
    ${btn('confirm', mine ? (draft ? '确认选人' : '确认出场') + '　' + selection.length + ' / ' + need : '等待其他玩家…', 'big yellow', !mine || selection.length !== need)}
  </div>`
}
function board() {
  const racers = v.racers
  const cell = (i) => {
    const group = racers.filter((a) => !a.done && a.pos === i)
    const tile = v.round % 2 === 0 && wild[i]
    const mark =
      tile === 'trip' ? '×' : tile === 'star' ? '★' : tile ? (tile > 0 ? '↗+' : '↙') + tile : ''
    const row = Math.floor(i / 6),
      col = row % 2 ? 6 - (i % 6) : (i % 6) + 1
    return `<div style="grid-column:${col};grid-row:${row + 1}" class="cell ${tile === 'star' ? 'star' : tile === 'trip' ? 'trip' : tile ? 'boost' : ''} ${i === 0 ? 'origin' : ''} ${i % 6 === 5 ? 'bend' : ''}">
      <span>${i || '起点'}</span><b>${mark}</b>
      ${group.length ? `<div class="tokens count${group.length}">${group.map((a) => btn('info:' + a.id, image(a.id, cards[a.id].name), 'piece p' + a.p + (a.down ? ' down' : '') + (a.id === v.turn ? ' active' : ''))).join('')}</div>` : ''}
    </div>`
  }
  return `<div class="board">${Array.from({ length: FINISH }, (_, i) => cell(i)).join('')}<div class="finish">终点</div><div class="boardfoot">${v.round % 2 ? '普通赛道' : '狂野赛道'} · ${FINISH} 步冲线</div></div>`
}
function race() {
  const q = v.q,
    mine = q.waiting.includes(me())
  const id = q.actor || v.turn
  const a = v.racers.find((x) => x.id === id)
  const d = v.dice
  return `<div class="panel race">
    ${standings()}
    ${board()}
    <div class="runners ${v.racers.length > 4 ? 'many' : ''}">${v.racers.map((x) => btn('info:' + x.id, image(x.id) + '<span>' + cards[x.id].name + '</span><small>' + position(x) + '</small>', 'runner p' + x.p + (x.id === id ? ' current' : ''))).join('')}</div>
    ${btn('log', icon('book', 18) + '<span>' + (v.log[0] || '运动员已就位') + '</span>' + icon('arrow', 15), 'log')}
    <div class="turn"><div>${image(id)}<div><strong>${player(a.p)} · ${cards[id].name}</strong><small>${mine ? q.text : waiting()}</small></div>
    ${d ? '<div class="die" title="' + cards[d.id].name + '">' + ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][d.value] + '<small>' + cards[d.id].name + '</small></div>' : ''}</div>
    <div class="options ${q.options.length > 3 ? 'multi' : ''}">${mine ? q.options.map(([val, label, target], i) => btn('act:' + val, (i === 0 && q.kind === 'roll' ? icon('dice', 30) : '') + label, 'big ' + (!i ? 'yellow' : '')) + (target ? btn('info:' + target, icon('help', 15), 'mini') : '')).join('') : btn('wait', waiting(), 'big', true)}</div></div>
  </div>`
}
function scores() {
  const last = v.history.at(-1)
  if (v.phase === 'final') {
    const rows = [...v.players]
      .sort((a, b) => b.score - a.score)
      .map(
        (p) =>
          '<tr><th>' +
          scoreName(p.i) +
          '</th>' +
          v.history.map((h) => '<td>' + h.points[p.i] + '</td>').join('') +
          '<td><b>' +
          p.score +
          '</b></td></tr>',
      )
    return (
      '<table><thead><tr><th>队伍</th><th>一</th><th>二</th><th>三</th><th>四</th><th>总分</th></tr></thead><tbody>' +
      rows.join('') +
      '</tbody></table>'
    )
  }
  return [...v.players]
    .sort((a, b) => b.score - a.score)
    .map(
      (p) =>
        `<div class="line">${scoreName(p.i)}<b>${last && ['result', 'final'].includes(v.phase) ? '本场 ' + (last.points[p.i] >= 0 ? '+' : '') + last.points[p.i] + '　' : ''}${p.score} 分</b></div>`,
    )
    .join('')
}
function result() {
  const final = v.phase === 'final',
    h = v.history.at(-1),
    top = Math.max(...v.players.map((p) => p.score))
  const winners = v.players.filter((p) => p.score === top)
  const win = winners.map((p) => player(p.i)).join('、')
  return `<div class="panel result">${icon('trophy', 68)}
    <h2>${final ? win + (winners.length > 1 ? ' 共同获胜' : ' 获胜！') : '第 ' + v.round + ' 场结束'}</h2>
    ${final ? '<p>第四场名次</p>' : ''}
    <div class="podium">${h.order.map((id, i) => `<div>${image(id)}<strong>${i ? '亚军' : '冠军'} +${prizes[v.round - 1][i]}</strong>${cards[id].name}<br>${player(v.racers.find((a) => a.id === id).p)}</div>`).join('') || '本场未决出名次'}</div>
    ${scores()}
    ${btn('log', '查看本场赛况 ' + icon('arrow', 15), 'mini')}
    ${final ? (local || room.host === me() ? btn('again', '再来一局', 'big yellow') : '<p>等待房主再开一局</p>') + btn('leave', '返回首页', 'big') : btn('next', v.q.waiting.includes(me()) ? '下一场' : '等待其他玩家…', 'big yellow', !v.q.waiting.includes(me()))}
  </div>`
}
let prev = '',
  lastRoll
function draw() {
  if (!room && !local) {
    app.innerHTML = home()
    return
  }
  const phase = v?.phase || 'lobby'
  const key = phase + v?.round
  if (key !== prev) {
    selection = []
    window.scrollTo(0, 0)
    if (phase === 'final') {
      const score = v.players[me()].score
      const high = Math.max(...v.players.map((p) => p.score))
      const record = {
        date: new Date().toLocaleDateString(),
        online: !!room,
        n: v.players.length,
        score,
        rank: 1 + v.players.filter((p) => p.score > score).length,
        winner: v.players
          .filter((p) => p.score === high)
          .map((p) => p.name)
          .join('、'),
      }
      put('records', [record, ...get('records', [])].slice(0, 30))
    }
    prev = key
  }
  const heading =
    { lobby: '联机房间', draft: '组建队伍', final: '最终排名' }[phase] || '第 ' + v.round + ' / 4 场'
  const before = new Map(
    [...app.querySelectorAll('.piece')].map((el) => [el.dataset.do, el.getBoundingClientRect()]),
  )
  app.innerHTML = `<div class="play"><div class="wrap"><header>${circle('back', 'back', '返回')}<b>${heading}</b>${circle('rules', 'help', '规则')}</header>
    ${{ lobby, draft: team, select: team, race, result, final: result }[phase]()}</div></div>`
  if (phase === 'race') {
    for (const el of app.querySelectorAll('.piece')) {
      const r = before.get(el.dataset.do),
        now = el.getBoundingClientRect()
      if (r && (r.x !== now.x || r.y !== now.y))
        el.animate(
          [
            { translate: r.x - now.x + 'px ' + (r.y - now.y) + 'px', scale: 1.3 },
            { translate: '0px 0px', scale: 1 },
          ],
          { duration: fast ? 180 : 390, easing: 'ease-out' },
        )
    }
    if (lastRoll !== v.dice?.n) {
      lastRoll = v.dice?.n
      app.querySelector('.die')?.animate(
        [
          { rotate: '-140deg', scale: 0.4 },
          { rotate: '10deg', scale: 1.25 },
          { rotate: '0deg', scale: 1 },
        ],
        { duration: 350 },
      )
      beep(285)
    }
  }
}
function localUpdate() {
  clearTimeout(aiTimer)
  v = local.view(0)
  if (v.phase === 'draft') selection = selection.filter((x) => v.q.pool.includes(x))
  put(
    'save',
    v.phase === 'final'
      ? null
      : {
          names: v.players.map((p) => p.name),
          settings: v.settings,
          seed: local.seed,
          actions: local.actions,
        },
  )
  draw()
  const i = v.q?.waiting.find((x) => x !== 0)
  if (i !== undefined)
    aiTimer = setTimeout(
      function run() {
        if (modal.open) {
          aiTimer = setTimeout(run, 350)
          return
        }
        local.act(i, local.bot(i))
        localUpdate()
      },
      v.phase === 'select' || v.phase === 'result' ? 120 : fast ? 240 : 880,
    )
}
function startSolo(save) {
  modal.close()
  if (save) {
    local = new Game(save.names, save.settings, save.seed)
    for (const [i, choice] of save.actions) local.act(i, choice)
  } else {
    put('config', config)
    local = new Game(
      [
        profile.name,
        ...['阿橙', '小蓝', '皮皮', '泡芙', '闪电'].slice(0, config.n - 1).map((n) => 'AI ' + n),
      ],
      config,
    )
  }
  localUpdate()
}
function reset() {
  modal.close()
  clearTimeout(aiTimer)
  prev = ''
  room = local = v = null
  history.replaceState({}, '', '/games/athletics/')
  draw()
}
const client = createRoomClient('athletics', {
  onRoom(next, op) {
    room = next
    v = room.game
    if (op !== 'poll') modal.close()
    if (v?.phase === 'draft') selection = selection.filter((x) => v.q.pool.includes(x))
    draw()
  },
  onClose: reset,
  notify: toast,
})
function act(action) {
  if (room) return client.act(action)
  if (local.act(0, action)) localUpdate()
}
function leave() {
  if (room) return client.send('leave')
  put('save', null)
  reset()
}
function pick(id) {
  if (selection.includes(id)) selection = selection.filter((x) => x !== id)
  else {
    if (v.phase === 'draft' || !v.settings.dual) selection = []
    if (selection.length === 2) selection.shift()
    selection.push(id)
  }
  draw()
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-do]')
  if (!b) return
  const [op, key] = b.dataset.do.split(':'),
    id = Number(key)
  if (op !== 'sound') beep()
  switch (op) {
    case 'sound':
      sound = !sound
      put('sound', sound)
      beep()
      draw()
      if (modal.open) settings()
      break
    case 'fast':
      fast = !fast
      put('fast', fast)
      settings()
      break
    case 'close':
      modal.close()
      break
    case 'settings':
      settings()
      break
    case 'profile':
      profileEditor()
      break
    case 'saveProfile':
      profile = saveProfileEditor(modal)
      modal.close()
      draw()
      break
    case 'rules':
      rules()
      break
    case 'gallery':
      gallery()
      break
    case 'info':
    case 'detail':
      detail(id, op === 'detail')
      break
    case 'records':
      records()
      break
    case 'scores':
      dialog('累计积分', scores())
      break
    case 'solo':
      mode = 'solo'
      setup()
      break
    case 'newRoom':
      mode = 'online'
      setup()
      break
    case 'n':
    case 'dual':
    case 'draft':
      config[op] = op === 'n' ? id : !!id
      setup()
      break
    case 'startSolo':
      if (get('save'))
        dialog(
          '开始新比赛？',
          '<p>这会覆盖上次单人对局的存档。</p>' +
            btn('overwrite', '开始新比赛', 'big yellow') +
            btn('resumeSolo', '继续上次比赛', 'big'),
        )
      else startSolo()
      break
    case 'overwrite':
      startSolo()
      break
    case 'online':
      online()
      break
    case 'resume':
      if (get('room')) {
        client.resume()
        break
      }
    case 'resumeSolo':
      startSolo(get('save'))
      break
    case 'create':
    case 'add':
    case 'remove':
    case 'start':
      client.send(op, { settings: config })
      break
    case 'invite':
      invite(room, toast, (body) => {
        dialog('邀请好友', body)
        modal.querySelector('input').select()
      })
      break
    case 'join':
      client.join(modal.querySelector('#code').value.trim())
      break
    case 'pick':
      pick(id)
      break
    case 'confirm':
      act(v.phase === 'draft' ? selection[0] : selection)
      break
    case 'next':
      act(1)
      break
    case 'act':
      act(id)
      break
    case 'again':
      if (local) startSolo()
      else client.send('again')
      break
    case 'log':
      dialog(
        '本场赛况',
        v.log.map((s) => '<div class="line">' + esc(s) + '</div>').join('') || '运动员已就位',
      )
      break
    case 'back':
      if (v?.phase === 'final') {
        leave()
        break
      }
      dialog(
        '返回首页？',
        local
          ? '<p>对局将暂停，你可以稍后继续。</p>' +
              btn('pause', '保存并返回', 'big yellow') +
              btn('leave', '放弃本局', 'big')
          : '<p>离开房间后，正在进行的比赛将由 AI 接管。</p>' + btn('leave', '离开房间', 'big yellow'),
      )
      break
    case 'pause':
      reset()
      break
    case 'leave':
      leave()
      break
  }
})
draw()
rememberGame('athletics')
if (joinCode) {
  online()
  if (params.has('join') && /^\d{6}$/.test(joinCode)) {
    history.replaceState({}, '', '/games/athletics/')
    modal.querySelector('[data-do=join]').click()
  }
} else if (params.has('resume')) {
  history.replaceState({}, '', '/games/athletics/')
  app.querySelector('[data-do=resume]')?.click()
}

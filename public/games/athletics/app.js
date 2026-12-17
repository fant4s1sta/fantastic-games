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
import { Game, prizes } from './game.js'
import { board, trackName, trackPreview } from './track.js'
import { playMoves, movesSince } from './motion.js'
import { needsSkillChoice, skillChoice } from './skill-choice.js'
import { throwDie } from './die.js'
import { icon } from '../../shared/icons.js'
import { characters } from '../../shared/characters.js'
import { mountProfileEditor, saveProfileEditor } from '../../shared/profile-editor.js'
import { getProfile } from '../../shared/profile.js'
import { athletics, rememberGame } from '../../shared/storage.js'

const app = document.querySelector('#app'),
  choice = document.querySelector('#skill-choice'),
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
let tabletop = get('tabletop', true)
let sound = get('sound', true),
  fast = get('fast', false),
  audio,
  toastTimer
const me = () => v?.me ?? 0
const params = new URL(location.href).searchParams
const joinCode = params.get('room') || params.get('join')
function toast(msg) {
  const panel = modal.open ? modal : choice.open ? choice : null
  const el = panel ? panel.querySelector('.message') : document.querySelector('#toast')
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
    <h3>从左下角 START 顺时针走 30 步冲线</h3><p>点选「掷骰子」进行主要移动，主动技能出现时由你选择。被动技能自动结算，跌倒跳过下次主要移动。点击运动员头像查技能，点击赛况查看连锁记录。</p>
    <h3>普通赛道 · 第 1、3 场</h3>
    ${trackPreview(1)}
    <p>上图为横版示意。实战时从左下角沿左侧向上，经顶部向右转，再沿右侧向下。每 5 格标出距离，经过第 29 格后到达终点。</p>
    <h3>狂野赛道 · 第 2、4 场</h3>
    ${trackPreview(2)}
    <p>落在星星格得 1 分，落在 TRIP! 格跌倒。箭头格按箭头指向移动对应格数。实战时左侧向上前进，右侧向下前进。</p>
    <h3>第二名冲线，本场结束</h3>
    <p>仅剩一人时自动取得剩余最高名次。额外积分始终保留。四场冠亚军分别得分如下。</p>
    ${prizes.map(([a, b], i) => `<div class="line">第 ${i + 1} 场 · ${trackName(i + 1)} <b>冠军 +${a}　亚军 +${b}</b></div>`).join('')}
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
    `<div class="detail">${image(id)}<strong>${c.name}</strong><p>${c.skill}</p>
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
function position(r) {
  if (r.done) return r.done
  if (r.down) return (r.pos ? r.pos + '格' : '起点') + '·跌倒'
  return r.pos ? '第 ' + r.pos + ' 格' : '起点'
}
function player(i) {
  return i === me() ? '你' : esc(v.players[i].name)
}
function waiting() {
  return '等待 ' + v.q.waiting.map(player).join('、') + '…'
}
function standings() {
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
    <div class="team-top"><h2>${draft ? '挑选运动员' : '选择出场选手'}</h2><b>${draft ? q.stage.join(' / ') + ' 轮' : trackName(v.round)}</b></div>
    ${room ? standings() : ''}
    <p>${!mine ? waiting() : draft ? '轮到你选 1 名运动员' : need === 2 ? '暗选 2 名运动员，按选择顺序行动' : '暗选 1 名运动员，每人只能出赛一次'}</p>
    ${!draft ? `<div class="line"><span>先手 · ${player(v.first)}</span><span>冠 +${prizes[v.round - 1][0]}　亚 +${prizes[v.round - 1][1]}</span></div>` : ''}
    <div class="choices ${ids.length > 4 ? 'dense' : ''}">${ids.map((id) => btn('pick:' + id, image(id) + cards[id].name + (selection.includes(id) ? '<b>' + (selection.indexOf(id) + 1) + '</b>' : ''), 'card ' + (selection.includes(id) ? 'chosen' : ''))).join('')}</div>
    <div class="skill">${current ? '<strong>' + cards[current].name + '</strong>　' + cards[current].skill : '点选角色查看技能'}</div>
    ${draft ? '<div class="hand">我的队伍 ' + hand.map((id) => btn('info:' + id, image(id))).join('') + '</div>' : ''}
    ${btn('confirm', mine ? (draft ? '确认选人' : '确认出场') + '　' + selection.length + ' / ' + need : '等待其他玩家…', 'big yellow', !mine || selection.length !== need)}
  </div>`
}
function raceScores(active) {
  const teams = v.players.map(({ i, score }) => {
    const racers = v.racers.filter((r) => r.p === i)
    const current = racers.some((r) => r.id === active)
    const owner = room ? playerBadge(room, i) : dot(i) + '<span>' + player(i) + '</span>'
    const roster = racers.map((r) =>
      btn(
        'info:' + r.id,
        `${image(r.id)}<strong>${cards[r.id].name}</strong><small>${position(r)}</small>`,
        'runner' + (r.id === active ? ' current' : '') + (r.done ? ' finished' : ''),
      ),
    )
    return `<div class="score-team p${i}${current ? ' acting' : ''}">
      ${btn('scores', owner + '<b>' + score + ' 分</b>', 'score-owner')}
      ${roster.join('')}
    </div>`
  })
  return `<div class="race-scores teams${teams.length}">${teams.join('')}</div>`
}

function awards() {
  const [first, second] = prizes[v.round - 1]
  return `<div class="awards">${icon('trophy', 18)} 冠军 +${first} <i></i> 亚军 +${second}</div>`
}

function actor(id, prompt) {
  const { p } = v.racers.find((r) => r.id === id)
  return `<div class="actor p${p}">${image(id)}<div><strong>${player(p)} · ${cards[id].name}</strong><small>${esc(prompt)}</small></div></div>`
}

function moving(batch) {
  const { id, from, to, down } = batch[0]
  const swap = batch.length === 2 && batch[1].from === to && batch[1].to === from
  const names = batch.map((m) => cards[m.id].name).join('、')
  let movement
  if (down !== undefined) movement = down ? '跌倒' : '起身'
  else if (swap) movement = '交换位置'
  else movement = `${to > from ? '前进' : '后退'} ${Math.abs(to - from)} 格`
  app.querySelector('.log span').textContent = names + ' ' + movement
  app.querySelector('.actor').outerHTML = actor(id, movement)
  for (const row of app.querySelectorAll('.runner')) {
    row.classList.toggle(
      'current',
      batch.some((m) => row.dataset.do === 'info:' + m.id),
    )
  }
  for (const team of app.querySelectorAll('.score-team')) {
    team.classList.toggle('acting', !!team.querySelector('.current'))
  }
}

function race() {
  const q = v.q
  const mine = q.waiting.includes(me())
  const id = q.actor || v.turn
  const d = v.dice
  const lastRoll = d
    ? `<span class="die" aria-label="${cards[d.id].name}掷出 ${d.value} 点">${['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][d.value]}</span>`
    : ''
  let action, prompt
  if (!mine) {
    action = btn('wait', '<span>' + waiting() + '</span>', 'big', true)
    prompt = '正在行动'
  } else if (needsSkillChoice(q, me())) {
    action = btn('showChoice', icon('cards', 22) + '技能选择', 'big yellow')
    prompt = '等待你选择'
  } else {
    const [value, label] = q.options[0]
    const dice = q.kind === 'roll' ? icon('dice', 26) : ''
    action = btn('act:' + value, dice + esc(label), 'big yellow')
    prompt = q.kind === 'skip' ? q.text : '轮到你了'
  }
  return `<div class="race">
    ${raceScores(id)}
    ${board(v, awards(), tabletop)}
    <div class="controls">
      ${btn('log', icon('book', 17) + '<span>' + esc(v.log[0] || '运动员已就位') + '</span>' + lastRoll + icon('arrow', 14), 'log')}
      <div class="turn">
        ${actor(id, prompt)}
        <div class="options">${action}</div>
      </div>
    </div>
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
const pendingRooms = []
let prev = '',
  lastAction,
  lastRoll,
  playingMove = false
// The same decision may be rendered again after a room update or a view switch.
// Only prompt once per action, so dismissing it leaves the board accessible.
let choiceStep, choiceTimer
function showChoice() {
  clearTimeout(choiceTimer)
  if (playingMove || choice.open || choiceStep === undefined) return
  if (modal.open) {
    modal.addEventListener('close', showChoice, { once: true })
    return
  }
  choice.innerHTML = skillChoice(v.q)
  choice.showModal()
  choice.scrollTop = 0
}
async function draw() {
  const step =
    v?.phase === 'race' && needsSkillChoice(v.q, me())
      ? (room?.count ?? local.actions.length)
      : undefined
  const changed = choiceStep !== step
  if (changed) {
    clearTimeout(choiceTimer)
    modal.removeEventListener('close', showChoice)
    choice.close()
    choiceStep = step
  }
  // Show opening skills from the starting line, but never replay a restored save.
  if (v?.phase === 'race' && prev === 'select' + v.round && (v.moves?.length || v.poses?.length)) {
    render()
    const racers = v.racers.map((r) => ({ ...r, pos: 0, done: false, down: false }))
    app.querySelector('.board').outerHTML = board({ ...v, racers }, awards(), tabletop)
  }
  const field = app.querySelector('.board')
  const dice = field && v?.dice?.n !== lastRoll ? v?.dice : null
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const moves = field && v && !reduced ? movesSince(field, v, lastAction, tabletop) : []
  lastAction = v?.actionNo
  lastRoll = v?.dice?.n
  let canvas
  if (dice || moves.length) {
    playingMove = true
    app.querySelector('.turn').setAttribute('inert', '')
    app.querySelector('[data-do=tabletop]').disabled = true
    app.querySelector('.log .die')?.remove()
    app.querySelector('.actor small').textContent = dice ? '掷骰中…' : '移动中…'
    const quick = pendingRooms.length > 0 || (local && fast && local.actions.at(-1)?.[0] !== me())
    try {
      if (dice) {
        canvas = await new Promise((resolve) =>
          throwDie(field, dice, reduced ? 0 : quick ? 180 : 640, resolve),
        )
        if (!field.isConnected) return
        beep(285)
        if (canvas) {
          canvas.classList.add('landed')
          setTimeout(() => canvas.remove(), 1050)
          if (!moves.length && v.phase !== 'race' && !reduced)
            await new Promise((resolve) => setTimeout(resolve, 380))
        }
      }
      if (moves.length) await playMoves(field, moves, quick, moving)
    } catch (error) {
      // A browser animation failure must not block the next turn.
      console.error('移动动画中断', error)
    } finally {
      if (field.isConnected) playingMove = false
    }
    if (!field.isConnected) return
  }
  const keepDie = canvas?.isConnected
  render()
  if (keepDie) app.querySelector('.board')?.append(canvas)
  if (changed && step !== undefined) {
    if (dice && !moves.length && !reduced) choiceTimer = setTimeout(showChoice, 550)
    else showChoice()
  }
  if (pendingRooms.length) receiveRoom(pendingRooms.shift(), 'poll')
  return !!dice || moves.length > 0
}
function viewSwitch() {
  return `<button class="view-switch" data-do="tabletop" aria-label="立体桌面" aria-pressed="${tabletop}">
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 2 22 7V17L12 22 2 17V7ZM2 7 12 12 22 7M12 12V22"/>
    </svg>${tabletop ? '3D' : '2D'}
  </button>`
}
function render() {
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
  const course = phase === 'race' ? '<small>' + trackName(v.round) + '</small>' : ''
  const playClass = phase === 'race' ? (tabletop ? 'playing tabletop' : 'playing') : ''
  app.innerHTML = `<div class="play ${playClass}"><div class="wrap"><header>${circle('back', 'back', '返回')}<b>${heading}${course}</b>${phase === 'race' ? viewSwitch() : ''}${circle('rules', 'help', '规则')}</header>
    ${{ lobby, draft: team, select: team, race, result, final: result }[phase]()}</div></div>`
}
async function localUpdate() {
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
          legacyActions: local.legacyActions,
        },
  )
  // Give the last landing a moment to read before starting the next AI turn.
  const current = v
  const animated = await draw()
  if (current !== v) return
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
      v.phase === 'select' || v.phase === 'result' ? 120 : fast ? 180 : animated ? 480 : 880,
    )
}
function startSolo(save) {
  modal.close()
  if (save) {
    local = Game.restore(save)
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
  pendingRooms.length = 0
  playingMove = false
  room = local = v = null
  history.replaceState({}, '', '/games/athletics/')
  draw()
}
// Room pushes can arrive faster than a chain of skills can be animated.
function receiveRoom(next, op) {
  if (playingMove && op === 'poll') {
    const last = pendingRooms.at(-1)
    if (last && last.game?.actionNo === next.game?.actionNo) pendingRooms.pop()
    pendingRooms.push(next)
    return
  }
  room = next
  v = room.game
  if (op !== 'poll') modal.close()
  if (v?.phase === 'draft') selection = selection.filter((x) => v.q.pool.includes(x))
  draw()
}
const client = createRoomClient('athletics', {
  onRoom: receiveRoom,
  onClose: reset,
  notify: toast,
})
function act(action) {
  if (playingMove) return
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
    case 'showChoice':
      showChoice()
      break
    case 'hideChoice':
      choice.close()
      break
    case 'tabletop':
      tabletop = !tabletop
      put('tabletop', tabletop)
      render()
      break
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

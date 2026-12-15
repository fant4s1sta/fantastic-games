import { FINISH, wild } from './game.js'
import { cards } from './cards.js'
import { characters } from '../../shared/characters.js'

export const trackName = (round) => (round % 2 ? '普通赛道' : '狂野赛道')

// 360 × 360 drawing. Each quarter has two short straights and a four-space
// bend. The bend's arc length matches four straight spaces on the centreline.
const quarter = FINISH / 4
const straight = (quarter - 4) / 2
const step = 147 / (straight + 8 / Math.PI)
const radius = (8 * step) / Math.PI
const inset = 33 + radius
const far = 360 - inset
const start = 180 - step / 2
const loop = `M${start} 327 H${far} a${radius} ${radius} 0 0 0 ${radius} -${radius}
  V${inset} a${radius} ${radius} 0 0 0 -${radius} -${radius}
  H${inset} a${radius} ${radius} 0 0 0 -${radius} ${radius}
  V${far} a${radius} ${radius} 0 0 0 ${radius} ${radius} Z`

function point(index, offset = 0) {
  const side = Math.floor(index / quarter)
  const distance = index - side * quarter
  const angle = (Math.min(4, Math.max(0, distance - straight)) * Math.PI) / 8
  let x = far + (radius + offset) * Math.sin(angle) + Math.min(0, distance - straight) * step
  let y = far + (radius + offset) * Math.cos(angle) - Math.max(0, distance - straight - 4) * step
  for (let i = 0; i < side; i++) [x, y] = [y, 360 - x]
  return [x, y].map((n) => +n.toFixed(2))
}

// Keep the pawn centers on the inside rail, clear of the printed spaces.
const pieceInset = -39
const spaces = Array.from({ length: FINISH }, (_, i) => i)
const colors = { star: '#ffda35', trip: '#ff8d82', advance: '#70e2f9', retreat: '#c8a4ff' }
function effect(tile) {
  if (tile === 'star') return ['star', '★', '得 1 分']
  if (tile === 'trip') return ['trip', '×', '跌倒']
  return tile > 0
    ? ['advance', '+' + tile, '前进 ' + tile + ' 格']
    : ['retreat', '−' + -tile, '后退 ' + -tile + ' 格']
}

function paintTrack(isWild) {
  const special = isWild
    ? Object.entries(wild)
        .map(
          ([i, tile]) =>
            `<use href="#lap" stroke="${colors[effect(tile)[0]]}" stroke-dasharray="1 ${FINISH - 1}" stroke-dashoffset="-${i}"/>`,
        )
        .join('')
    : ''
  const lines = spaces.map((i) => `M${point(i + 0.5, -24)}L${point(i + 0.5, 24)}`).join('')
  return `<defs>
    <path id="lap" pathLength="${FINISH}" d="${loop}"/>
    <pattern id="finish-line" width="16" height="16" patternUnits="userSpaceOnUse">
      <rect width="16" height="16" fill="white"/><path d="M0 0h8v8H0zm8 8h8v8H8z"/>
    </pattern>
  </defs>
  <g fill="none" stroke="#211e27">
    <use href="#lap" stroke-width="64"/>
    <use href="#lap" stroke-width="59" stroke="${isWild ? '#9561db' : '#ff6b50'}"/>
    <use href="#lap" stroke-width="50"/>
    <g stroke-width="47">
      <use href="#lap" stroke="#fff8de"/>
      <use href="#lap" stroke="#ffdfab" stroke-dasharray="1 1"/>
      ${special}
      <use href="#lap" stroke="url(#finish-line)" stroke-dasharray="1 ${FINISH - 1}"/>
    </g>
    <path d="${lines}" stroke-width="1.6"/>
  </g>
  ${spaces.slice(1).map((i) => label(i, isWild && wild[i])).join('')}`
}
const surfaces = [paintTrack(false), paintTrack(true)]

function label(i, tile) {
  const [kind, mark, description] = tile ? effect(tile) : []
  const [x, y] = point(i, tile ? 14.5 : 0)
  const [mx, my] = point(i, -9)
  return `<g class="space" aria-label="第 ${i} 格${tile ? '，' + description : ''}">
    <text x="${x}" y="${y}" font-size="${tile ? 12.5 : 17}">${i}</text>
    ${tile ? `<text class="${kind}" x="${mx}" y="${my}" font-size="${typeof tile === 'number' ? 15 : 21}">${mark}</text>` : ''}
  </g>`
}

function tokens(i, groups, turn) {
  const group = groups[i]
  if (!group.length) return ''
  const [x, y] = i ? point(i, group.length > 2 ? -43 : pieceInset) : [180, 243]
  // Neighbouring spaces are closer together on the inside of a bend.
  const bend = i % quarter > straight && i % quarter < quarter - straight
  const tight = bend && (groups[i - 1].length || groups[i + 1].length)
  const pieces = group.map(({ id, p, down }) => {
    const name = cards[id].name
    const state = (down ? ' down' : '') + (id === turn ? ' active' : '')
    return `<button data-do="info:${id}" class="piece p${p}${state}" aria-label="${name}，${i ? '第 ' + i + ' 格' : '起点'}${down ? '，跌倒' : ''}">
      <img alt="" src="${characters[id - 1].src}">
    </button>`
  })
  return `<div class="tokens${tight ? ' tight' : ''} count${group.length}" data-pos="${i}" style="left:${x / 3.6}%;top:${y / 3.6}%">${pieces.join('')}</div>`
}

export function board({ round, racers, turn }) {
  const isWild = round % 2 === 0
  const groups = spaces.map((i) => racers.filter((a) => !a.done && a.pos === i))
  return `<div class="board">
    <svg viewBox="0 0 360 360" role="img" aria-label="${trackName(round)}，从底部出发，逆时针走 ${FINISH} 步冲线">
      <image href="./assets/infield.svg?v=grass" width="360" height="360"/>
      ${surfaces[Number(isWild)]}
      <path fill="#21202b" d="M156 263h42l7 10-7 10h-42z"/>
      <text x="178" y="274" font-size="12" fill="white">起终点</text>
    </svg>
    ${spaces.map((i) => tokens(i, groups, turn)).join('')}
  </div>`
}

export function piecePositions(root) {
  return new Map(
    [...root.querySelectorAll('.piece')].map((piece) => [
      piece.dataset.do,
      { pos: Number(piece.parentElement.dataset.pos), rect: piece.getBoundingClientRect() },
    ]),
  )
}

export function animatePieces(root, before, fast) {
  if (!before.size || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const field = root.querySelector('.board').getBoundingClientRect()
  for (const piece of root.querySelectorAll('.piece')) {
    const from = before.get(piece.dataset.do)
    if (!from) continue
    const to = Number(piece.parentElement.dataset.pos)
    const now = piece.getBoundingClientRect()
    const dx = from.rect.x - now.x,
      dy = from.rect.y - now.y
    if (!dx && !dy) continue
    const frames = [{ translate: dx + 'px ' + dy + 'px' }]
    const direction = Math.sign(to - from.pos)
    // Visit the chequered line between the starting lineup and space 1.
    const start = from.pos === 0 ? 0 : 1
    const end = Math.abs(to - from.pos) + (to === 0 ? 1 : 0)
    for (let j = start; direction && j < end; j++) {
      const [x, y] = point(from.pos + j * direction, pieceInset)
      const left = field.left + (field.width * x) / 360 - now.x - now.width / 2
      const top = field.top + (field.height * y) / 360 - now.y - now.height / 2
      frames.push({ translate: left + 'px ' + top + 'px' })
    }
    frames.push({ translate: '0px 0px' })
    piece.animate(frames, {
      duration: fast ? 180 : Math.min(660, 230 + 40 * frames.length),
      easing: 'ease-out',
    })
  }
}

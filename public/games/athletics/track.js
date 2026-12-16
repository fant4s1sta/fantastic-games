import { FINISH, wild } from './game.js'
import { cards } from './cards.js'
import { characters } from '../../shared/characters.js'

export const trackName = (round) => (round % 2 ? '普通赛道' : '狂野赛道')

// The start grid is two spaces wide. All distances along the centreline
// use the same units as the SVG path, including on the four bends.
const lapLength = FINISH + 1
const quarter = lapLength / 4
const straight = (quarter - 4) / 2
const edge = 43
const step = (180 - edge) / (straight + 8 / Math.PI)
const radius = (8 * step) / Math.PI
const inset = edge + radius
const far = 360 - inset
const loop = `M${180 - step} ${360 - edge} H${far} a${radius} ${radius} 0 0 0 ${radius} -${radius}
  V${inset} a${radius} ${radius} 0 0 0 -${radius} -${radius}
  H${inset} a${radius} ${radius} 0 0 0 -${radius} ${radius}
  V${far} a${radius} ${radius} 0 0 0 ${radius} ${radius} Z`

function point(distance, offset = 0) {
  const side = Math.floor(distance / quarter)
  const along = distance - side * quarter
  const angle = (Math.min(4, Math.max(0, along - straight)) * Math.PI) / 8
  let x = far + (radius + offset) * Math.sin(angle) + Math.min(0, along - straight) * step
  let y = far + (radius + offset) * Math.cos(angle) - Math.max(0, along - straight - 4) * step
  for (let i = 0; i < side; i++) [x, y] = [y, 360 - x]
  return [x, y].map((n) => +n.toFixed(2))
}

const spaces = Array.from({ length: FINISH }, (_, i) => i)
const center = (i, offset) => point(i ? i + 0.5 : 0, offset)
const colors = { star: '#ffdc63', trip: '#ffa39b', advance: '#83e5ef', retreat: '#cbb4ff' }

function effect(tile) {
  if (tile === 'star')
    return ['star', '<path d="M0-8 2.5-2.8 8-2 4 2l1 5-5-2.5L-5 7l1-5-4-4 5.5-.8Z"/>', '得 1 分']
  if (tile === 'trip') return ['trip', '<path d="M-4-4 4 4M4-4-4 4"/>', '跌倒']
  return tile > 0
    ? ['advance', '<text>+' + tile + '</text>', '前进 ' + tile + ' 格']
    : ['retreat', '<text>−' + -tile + '</text>', '后退 ' + -tile + ' 格']
}

function paintTrack(isWild) {
  const special = isWild
    ? Object.entries(wild)
        .map(
          ([i, tile]) =>
            `<use href="#lap" stroke="${colors[effect(tile)[0]]}" stroke-dasharray="1 ${lapLength - 1}" stroke-dashoffset="-${Number(i) + 1}"/>`,
        )
        .join('')
    : ''
  const lines = spaces.map((i) => `M${point(i + 1, -36)}L${point(i + 1, 36)}`).join('')
  return `<defs>
    <path id="lap" pathLength="${lapLength}" d="${loop}"/>
    <pattern id="finish-line" width="16" height="16" patternUnits="userSpaceOnUse">
      <rect width="16" height="16" fill="white"/><path d="M0 0h8v8H0zm8 8h8v8H8z" fill="#272333"/>
    </pattern>
  </defs>
  <g fill="none" stroke="#272333">
    <use href="#lap" stroke-width="84"/>
    <use href="#lap" stroke-width="79" stroke="${isWild ? '#9656ed' : '#ff6548'}"/>
    <use href="#lap" stroke-width="79" stroke="#fff9eb" stroke-dasharray=".45 .55"/>
    <use href="#lap" stroke-width="73"/>
    <g stroke-width="70">
      <use href="#lap" stroke="#fffaf0"/>
      <use href="#lap" stroke="#ffe8b8" stroke-dasharray="1 1"/>
      ${special}
      <use href="#lap" stroke="url(#finish-line)" stroke-dasharray="2 ${lapLength - 2}"/>
    </g>
    <path d="${lines}" stroke="white" stroke-opacity=".68" stroke-width="3.7"/>
    <path d="${lines}" stroke-width="1.5"/>
  </g>
  ${spaces
    .slice(1)
    .map((i) => label(i, isWild && wild[i]))
    .join('')}`
}
const surfaces = [paintTrack(false), paintTrack(true)]

function label(i, tile) {
  const [kind, mark, description] = tile ? effect(tile) : []
  // Upright two-digit labels need more radial space on the diagonal.
  const along = (i + 0.5) % quarter
  const diagonal = i >= 10 && Math.abs(along - quarter / 2) < 1.2
  const [x, y] = center(i, diagonal ? 25.5 : 23.7)
  const [mx, my] = center(i, tile === 'star' ? -25 : -24)
  const [px, py] = center(i)
  return `<g class="space" aria-label="第 ${i} 格${tile ? '，' + description : ''}">
    <text x="${x}" y="${y}" font-size="${diagonal ? 14 : 15}">${i}</text>
    <circle cx="${px}" cy="${py}" r="3" fill="#563726" fill-opacity=".17" stroke="#fff" stroke-opacity=".65" stroke-width="1.4"/>
    ${tile ? `<g class="${kind}" transform="translate(${mx} ${my})" font-size="14">${mark}</g>` : ''}
  </g>`
}

function tokens(i, group, turn) {
  if (!group.length) return ''
  const [x, y] = center(i)
  const pieces = group.map(({ id, p, down }) => {
    const name = cards[id].name
    const state = (down ? ' down' : '') + (id === turn ? ' active' : '')
    return `<button data-do="info:${id}" class="piece p${p}${state}" aria-label="${name}，${i ? '第 ' + i + ' 格' : '起点'}${down ? '，跌倒' : ''}">
      <img alt="" src="${characters[id - 1].src}">
    </button>`
  })
  return `<div class="tokens count${group.length}" data-pos="${i}" style="left:${x / 3.6}%;top:${y / 3.6}%">${pieces.join('')}</div>`
}

export function board({ round, racers, turn }) {
  const isWild = round % 2 === 0
  const groups = spaces.map((i) => racers.filter((a) => !a.done && a.pos === i))
  return `<div class="board">
    <svg viewBox="0 0 360 360" role="img" aria-label="${trackName(round)}，从底部出发，逆时针走 ${FINISH} 步冲线">
      <image href="./assets/infield.svg?v=stadium" width="360" height="360"/>
      ${surfaces[Number(isWild)]}
      <path fill="#21202b" stroke="#21202b" stroke-width="3" stroke-linejoin="round" d="M152 251h49l8 10-8 10h-49z"/>
      <text x="178" y="262" font-size="13" fill="white">起终点</text>
    </svg>
    ${groups.map((group, i) => tokens(i, group, turn)).join('')}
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
    const dx = from.rect.x - now.x + (from.rect.width - now.width) / 2,
      dy = from.rect.y - now.y + (from.rect.height - now.height) / 2
    if (!dx && !dy) continue
    const frames = [{ translate: dx + 'px ' + dy + 'px' }]
    const direction = Math.sign(to - from.pos)
    for (let j = 1; j < Math.abs(to - from.pos); j++) {
      const [x, y] = center(from.pos + j * direction)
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

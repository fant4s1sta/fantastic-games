import { CORNER, FINISH, wild } from './game.js'
import { cards } from './cards.js'
import { characters } from '../../shared/characters.js'

export const trackName = (round) => (round % 2 ? '普通赛道' : '狂野赛道')

const margin = 12
const cellWidth = 48
const width = 15 * cellWidth + 2 * margin
// The rulebook shows the printed proportions. Live tiles reserve a second row for racers.
const cellHeight = 96
const height = 4 * cellHeight + 2 * margin
const spaces = Array.from({ length: FINISH }, (_, i) => i)
const colors = ['#ff482b', '#f18ac4', '#ffca39', '#53bf67', '#78b9f8']
const [red, pink, yellow, green, blue] = colors
const distances = { 5: blue, 10: pink, 15: yellow, 20: green, 25: blue }
const arrows = { 7: green, 11: blue, 16: pink, 23: blue, 24: red }

// START spans three columns. The outside corners belong to 12, 15 and 29.
function cell(i, h) {
  const column = i === 0 ? 0 : i <= 12 ? i + 2 : Math.min(14, 29 - i)
  const row = Math.max(0, Math.min(3, i - 12))
  return [margin + column * cellWidth, margin + row * h]
}

function center(i) {
  const [x, y] = cell(i, cellHeight)
  return [x + (i ? 24 : 72), y + 69]
}

function mark(i, tile) {
  if (tile === 'star') {
    const star = 'M0-22 6-8 22-7 10 4 14 20 0 12-14 20-10 4-22-7-6-8Z'
    return [
      '得 1 分',
      `<rect x="-24" y="-24" width="48" height="48" stroke="#783487" stroke-width="3" fill="${i === 1 ? blue : pink}"/>
      <path d="${star}" fill="${i === 1 ? '#ffdc3e' : '#ff5131'}" stroke="#4f2b92" stroke-width="3"/>
      <path d="${star}" transform="scale(.74)" fill="${i === 1 ? pink : green}"/>
      <text y="2" fill="${i === 1 ? '#fb3b23' : '#ffe753'}">1</text>`,
    ]
  }
  if (tile === 'trip') {
    const shoe = { 5: '#8ecfff', 17: '#252133', 26: '#6de075' }[i]
    return [
      '跌倒',
      `<path d="M-19-8l7-2-3-9 10 5 6-7 4 8 13-6-5 10 8 2-9 4 4 6-33-1 5-5Z" fill="#ffdf48"/>
      <path d="M-10-20L4-16 1-10Q3-7 11-7Q17-7 15-1Q2 3-15-11Z" fill="${shoe}" stroke-width="2"/>
      <path d="M-14-8Q0 5 15 1" fill="none" stroke="white" stroke-width="2"/>
      <text y="13" font-size="16" textLength="40" lengthAdjust="spacingAndGlyphs" fill="${i === 17 ? '#8ad9ff' : '#ffef92'}" font-style="italic">TRIP!</text>`,
    ]
  }
  const right = i < CORNER ? tile > 0 : tile < 0
  const background = i === 16 ? green : colors[i % 5]
  return [
    (tile > 0 ? '前进 ' : '后退 ') + Math.abs(tile) + ' 格',
    `<rect x="-24" y="-24" width="48" height="48" stroke="#783487" stroke-width="3" fill="${background}"/>
    <g transform="scale(${right ? 1 : -1} 1)">
      <path d="M-21-16H-6M-21 16H-6M-16-19H-6M-16 19H-6" stroke-width="1.4"/>
      <path fill="${arrows[i]}" d="M-22-12H-3V-22L22 0-3 22V12H-22Z" stroke-width="1.8"/>
    </g><text fill="${background}">${Math.abs(tile)}</text>`,
  ]
}

function space(i, isWild, h) {
  const [x, y] = cell(i, h)
  const tile = isWild && wild[i]
  const [description, symbol] = tile ? mark(i, tile) : []
  const distance =
    !isWild && distances[i] ? `<text fill="${distances[i]}" font-size="29">${i}</text>` : ''
  const corner = {
    12: `M0 0H16Q48 0 48 32V${h}H0Z`,
    15: `M0 0H48V${h - 32}Q48 ${h} 16 ${h}H0Z`,
    29: `M0 0H48V${h}H32Q0 ${h} 0 ${h - 32}Z`,
  }[i]
  return `<g class="space" aria-label="第 ${i} 格${tile ? '，' + description : ''}" transform="translate(${x} ${y})">
    <path fill="${colors[i % 5]}" d="${corner || 'M0 0H48V' + h + 'H0Z'}"/>
    ${symbol || distance ? `<g transform="translate(24 23) scale(${tile ? 0.86 : 1})">${symbol || distance}</g>` : ''}
  </g>`
}

function start(h) {
  const outline = `M${h / 2} 0H144V${h}H${h / 2}a${h / 2} ${h / 2} 0 0 1 0 -${h}Z`
  return `<g aria-label="起点" transform="translate(12 12)">
    <path fill="${blue}" d="${outline}" stroke="#fff" stroke-width="6" paint-order="stroke"/>
    <path fill="none" d="${outline}"/>
    <g transform="translate(81 23) skewX(-14)" stroke="#75221e" stroke-width="2">
      <text fill="#ff351c" font-size="31" textLength="101" lengthAdjust="spacingAndGlyphs" letter-spacing="-1.6">START</text>
      <path d="M-60-6H-46M-57-1H-43M-64 5H-47M-56 10H-44" stroke="#ff492c"/>
    </g>
  </g>`
}

function podium(h) {
  const scale = (2 * h - 12) / 80
  return `<g aria-label="终点" transform="translate(12 ${12 + 3 * h}) scale(1 ${scale})">
    <path fill="#ff5029" d="M0 0V-56a24 24 0 0 1 48 0V0Z" stroke="#fff" stroke-width="6" paint-order="stroke"/>
    <path d="M24-53L4-66 12-75ZM24-53L19-79H29ZM24-53L36-75 44-66ZM24-53L48-48V-42H0V-48Z" fill="#ffdf37" stroke="none"/>
    <path fill="#9bd9ff" d="M0-40H48V0H0Z"/>
    <g transform="translate(0 -55) scale(1 ${1 / scale}) translate(0 55)">
    <path fill="#ffc534" d="M5-64H43Q42-49 27-49V-46H34V-42H14V-46H21V-49Q6-50 5-64Z"/>
    <text x="24" y="-55" stroke="none" fill="#211727" font-size="21">1</text>
    </g>
    <path fill="#fff" d="M0-16H48V0H0Z"/>
    <path stroke="#191722" stroke-dasharray="8 8" stroke-width="8" d="M0-12H48M48-4H0"/>
    <text x="24" transform="translate(0 -28) scale(1 ${1 / scale})" stroke="none" fill="#211727" font-size="24">2</text>
  </g>`
}

function surface(round, h) {
  const isWild = round % 2 === 0
  const bottom = 12 + 4 * h
  const artHeight = Math.min(2 * h - 10, 136)
  return `<svg class="course" viewBox="0 0 ${width} ${bottom + 12}" role="img" aria-label="${trackName(round)}，左上角起跑，顺时针走 ${FINISH} 步到左侧终点">
    <rect width="100%" height="100%" rx="44" fill="#19161e"/>
    <image class="track-art" href="./assets/${isWild ? 'wild-wilds' : 'mild-mile'}.svg" x="66" y="${12 + 2 * h - artHeight / 2}" width="612" height="${artHeight}" preserveAspectRatio="none"/>
    <g stroke="#181421" stroke-width="2.4" stroke-linejoin="round" font-size="26">
      <path d="M156 12H700Q732 12 732 44V${bottom - 32}Q732 ${bottom} 700 ${bottom}H44Q12 ${bottom} 12 ${bottom - 32}V${bottom - h}H684V${12 + h}H156Z" stroke="#fff" stroke-width="7" fill="none"/>
      ${podium(h)}${start(h)}
      ${spaces
        .slice(1)
        .map((i) => space(i, isWild, h))
        .join('')}
    </g>
  </svg>`
}

const surfaces = [surface(1, cellHeight), surface(2, cellHeight)]

export function trackPreview(round) {
  return surface(round, 46)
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
  return `<div class="tokens count${group.length}" data-pos="${i}" style="left:${(100 * x) / width}%;top:${(100 * y) / height}%">${pieces.join('')}</div>`
}

export function board({ round, racers, turn }) {
  const isWild = round % 2 === 0
  const groups = spaces.map((i) => racers.filter((a) => !a.done && a.pos === i))
  return `<div class="board">
    ${surfaces[Number(isWild)]}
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
      const left = field.left + (field.width * x) / width - now.x - now.width / 2
      const top = field.top + (field.height * y) / height - now.y - now.height / 2
      frames.push({ translate: left + 'px ' + top + 'px' })
    }
    frames.push({ translate: '0px 0px' })
    piece.animate(frames, {
      duration: fast ? 180 : Math.min(660, 230 + 40 * frames.length),
      easing: 'ease-out',
    })
  }
}

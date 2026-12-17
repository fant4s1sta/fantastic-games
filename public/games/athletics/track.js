import { CORNER, FINISH, wild } from './game.js'
import { cards } from './cards.js'
import { standee } from './standees.js'
import { characters } from '../../shared/characters.js'

export const trackName = (round) => (round % 2 ? '普通赛道' : '狂野赛道')

// Portrait play rotates the printed route counterclockwise. Keep text, portraits
// and numbers upright. Both pieces and animation waypoints use these coordinates.
const width = 360
const height = 556
const margin = 8
const step = 36
const lane = (width - 2 * margin) / 4
const spaces = Array.from({ length: FINISH }, (_, i) => i)
const colors = ['#ff573d', '#ff93ca', '#ffd044', '#60cc7b', '#79bfff']
const [red, pink, yellow, green, blue] = colors
const distances = { 5: blue, 10: pink, 15: yellow, 20: green, 25: blue }
const arrows = { 7: green, 11: blue, 16: pink, 23: blue, 24: red }

function cell(i) {
  const col = Math.max(0, Math.min(3, i - 12))
  const row = Math.max(12 - i, 0, i - CORNER)
  return [margin + col * lane, margin + row * step]
}

function center(i) {
  const [x, y] = cell(i)
  if (!i) return [x + lane / 2, y + 65]
  return [x + lane * (i >= CORNER ? 0.75 : 0.25), y + step / 2]
}

function mark(i, tile, portrait = false) {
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
    <g transform="rotate(${portrait ? -90 : 0}) scale(${right ? 1 : -1} 1)">
      <path d="M-21-16H-6M-21 16H-6M-16-19H-6M-16 19H-6" stroke-width="1.4"/>
      <path fill="${arrows[i]}" d="M-22-12H-3V-22L22 0-3 22V12H-22Z" stroke-width="1.8"/>
    </g><text fill="${background}">${Math.abs(tile)}</text>`,
  ]
}

function previewSpace(i, isWild, h) {
  const x = 12 + 48 * (i <= 12 ? i + 2 : Math.min(14, 29 - i))
  const y = 12 + h * Math.max(0, Math.min(3, i - 12))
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

export function trackPreview(round) {
  const h = 46
  const isWild = round % 2 === 0
  const bottom = 12 + 4 * h
  const artHeight = 2 * h - 10
  return `<svg class="course" viewBox="0 0 744 ${bottom + 12}" role="img" aria-label="${trackName(round)}，左上角起跑，顺时针走 ${FINISH} 步到左侧终点">
    <rect width="100%" height="100%" rx="44" fill="#19161e"/>
    <image class="track-art" href="./assets/${isWild ? 'wild-wilds' : 'mild-mile'}.svg" x="66" y="${12 + 2 * h - artHeight / 2}" width="612" height="${artHeight}" preserveAspectRatio="none"/>
    <g stroke="#181421" stroke-width="2.4" stroke-linejoin="round" font-size="26">
      <path d="M156 12H700Q732 12 732 44V${bottom - 32}Q732 ${bottom} 700 ${bottom}H44Q12 ${bottom} 12 ${bottom - 32}V${bottom - h}H684V${12 + h}H156Z" stroke="#fff" stroke-width="7" fill="none"/>
      ${podium(h)}${start(h)}
      ${spaces
        .slice(1)
        .map((i) => previewSpace(i, isWild, h))
        .join('')}
    </g>
  </svg>`
}

function portraitSpace(i, isWild) {
  const [x, y] = cell(i)
  const tile = isWild && wild[i]
  const [description, symbol] = tile ? mark(i, tile, true) : []
  const inner = lane * (i >= CORNER ? 0.25 : 0.75)
  const corner = {
    12: `M0 24Q0 0 24 0H${lane}V${step}H0Z`,
    15: `M0 0H${lane - 24}Q${lane} 0 ${lane} 24V${step}H0Z`,
    29: `M0 0H${lane}V${step - 24}Q${lane} ${step} ${lane - 24} ${step}H0Z`,
  }[i]
  const label =
    !isWild && distances[i] ? `<text fill="${distances[i]}" font-size="20">${i}</text>` : symbol
  const direction = i < 12 ? -90 : i > CORNER ? 90 : 0
  const chevron = `<path transform="rotate(${direction})" d="M-3-5 2 0-3 5" fill="none" stroke="#191421" opacity=".21" stroke-width="3.2" stroke-linecap="round"/>`
  return `<g class="space" aria-label="第 ${i} 格${tile ? '，' + description : ''}" transform="translate(${x} ${y})">
    <path fill="${colors[i % 5]}" d="${corner || `M0 0H${lane}V${step}H0Z`}"/>
    <g transform="translate(${inner} ${step / 2}) scale(${tile ? 0.58 : 1})">${label || (corner ? '' : chevron)}</g>
  </g>`
}

function portrait(round) {
  const isWild = round % 2 === 0
  return `<svg class="course" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="${trackName(round)}，从左下角向上出发，顺时针走 ${FINISH} 步到右下角终点">
    <rect width="360" height="556" rx="32" fill="#19161e"/>
    <g stroke="#19161e" stroke-width="2" stroke-linejoin="round" font-size="28">
      <path d="M8 440V32Q8 8 32 8H328Q352 8 352 32V524Q352 548 328 548H266V44H94V440Z" fill="none" stroke="white" stroke-width="5.5"/>
      <g aria-label="起点">
        <path fill="${blue}" stroke="white" stroke-width="5" d="M8 440H94V505a43 43 0 0 1-86 0Z"/>
        <path fill="none" d="M8 440H94V505a43 43 0 0 1-86 0Z"/>
        <text transform="translate(51 457) skewX(-12)" font-size="16" fill="#ff452a" stroke="#fff" textLength="64" lengthAdjust="spacingAndGlyphs">START</text>
      </g>
      <g aria-label="终点" transform="translate(100 512)">
        <path fill="#fff8e6" stroke="#fff" stroke-width="5" d="M166 0H18a18 18 0 0 0 0 36H166Z"/>
        <path fill="${yellow}" d="M80 0H18a18 18 0 0 0 0 36H80Z"/>
        <path fill="#acd9ff" d="M80 0H146V36H80Z"/>
        <path stroke-dasharray="9 9" stroke-width="9" d="M151 0V36M160 36V0"/>
        <g font-size="18" stroke="none" fill="#19161e">
          <text x="59" y="18">1</text><text x="117" y="18">2</text>
        </g>
        <path fill="#ff9b29" d="M17 10H38Q37 22 30 22V25H34V28H21V25H25V22Q18 22 17 10Z"/>
      </g>
      ${spaces
        .slice(1)
        .map((i) => portraitSpace(i, isWild))
        .join('')}
    </g>
  </svg>`
}

const surfaces = [portrait(1), portrait(2)]

function tokens(i, groups, turn, tabletop) {
  const group = groups[i]
  if (!group.length) return ''
  const [x, y] = center(i)
  // A tall standee can hide the base in the next row of the same lane.
  const compact =
    tabletop && i > 0 && [i - 1, i + 1].some((j) => j > 0 && groups[j]?.length && center(j)[0] === x)
  const pieces = group.map(({ id, p, down }) => {
    const name = cards[id].name
    const src = characters[id - 1].src
    const state = (down ? ' down' : '') + (id === turn ? ' active' : '')
    return `<button data-do="info:${id}" class="piece p${p}${state}" aria-label="${name}，${i ? '第 ' + i + ' 格' : '起点'}${down ? '，跌倒' : ''}">
      ${tabletop ? standee(id, src) : `<img alt="" src="${src}">`}
    </button>`
  })
  return `<div class="tokens${compact ? ' compact' : ''} count${group.length}" data-pos="${i}" style="left:${(100 * x) / width}%;top:${(100 * y) / height}%">${pieces.join('')}</div>`
}

export function board({ round, racers, turn, q }, infield = '', tabletop = false) {
  const isWild = round % 2 === 0
  const groups = spaces.map((i) => racers.filter((a) => !a.done && a.pos === i))
  return `<div class="board"><div class="surface">
    ${surfaces[Number(isWild)]}
    <div class="infield">
      <img class="track-art" src="./assets/${isWild ? 'wild-wilds' : 'mild-mile'}.svg" alt="">
      <div class="turf" aria-hidden="true"></div>
      ${infield}
    </div>
    ${spaces.map((i) => tokens(i, groups, q?.actor || turn, tabletop)).join('')}
  </div></div>`
}

// Measure in board coordinates before the perspective transform. This keeps
// animation waypoints on the printed route even as the controls resize.
function locationOnBoard(piece) {
  const group = piece.parentElement
  const pos = Number(group.dataset.pos)
  const [x, y] = center(pos)
  return {
    pos,
    x,
    y,
    dx: piece.offsetLeft + (piece.offsetWidth - group.offsetWidth) / 2,
    dy:
      piece.offsetTop +
      (piece.offsetHeight - group.offsetHeight) / 2 +
      parseFloat(getComputedStyle(group).marginTop),
  }
}

export function piecePositions(root) {
  return new Map(
    [...root.querySelectorAll('.piece')].map((piece) => [piece.dataset.do, locationOnBoard(piece)]),
  )
}

export function animatePieces(root, before, fast) {
  if (!before.size || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const surface = root.querySelector('.surface')
  const sx = surface.offsetWidth / width
  const sy = surface.offsetHeight / height
  for (const piece of surface.querySelectorAll('.piece')) {
    const from = before.get(piece.dataset.do)
    if (!from) continue
    const to = locationOnBoard(piece)
    if (to.pos === from.pos && from.dx === to.dx && from.dy === to.dy) continue
    const frame = (x, y, dx = 0, dy = 0) => ({
      translate: `${(x - to.x) * sx + dx - to.dx}px ${(y - to.y) * sy + dy - to.dy}px`,
    })
    const frames = [frame(from.x, from.y, from.dx, from.dy)]
    const direction = Math.sign(to.pos - from.pos)
    for (let j = 1; j < Math.abs(to.pos - from.pos); j++) {
      frames.push(frame(...center(from.pos + j * direction)))
    }
    frames.push({ translate: '0px 0px' })
    const duration = fast ? 180 : Math.min(660, 230 + 40 * frames.length)
    piece.animate(frames, { duration, easing: 'ease-out' })
    // Lift the disc and print together, leaving the shadow on the track.
    if (direction) {
      for (const part of piece.querySelectorAll('.disc, .acrylic')) {
        part.animate({ translate: ['0 0 0', '0 0 16px', '0 0 0'] }, { duration, easing: 'ease-out' })
      }
    }
  }
}

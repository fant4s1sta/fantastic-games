import { point, slots } from './track.js'

const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const flags = ['#fd5158', '#ffda43', '#22cdb5', '#fff9e6', '#498ee3']
const sky = `<defs>
  <linearGradient id="sky" x2="0" y2="1">
    <stop stop-color="#42c7f5"/><stop offset=".54" stop-color="#abeeff"/><stop offset="1" stop-color="#fff0b4"/>
  </linearGradient>
  <linearGradient id="sand" x2="0" y2="1">
    <stop stop-color="#ffbb51"/><stop offset=".65" stop-color="#ffe38c"/><stop offset="1" stop-color="#ffcf69"/>
  </linearGradient>
  <pattern id="checks" width="32" height="32" patternUnits="userSpaceOnUse">
    <path fill="#fff9eb" d="M0 0h32v32H0Z"/><path fill="#282434" d="M0 0h16v16H0Zm16 16h16v16H16Z"/>
  </pattern>
  <g id="cloud" fill="#fffdf0">
    <path d="M0 0Q5-22 33-18Q47-61 81-40Q102-74 134-30Q163-30 165 0Z"/>
    <rect x="-20" y="-5" width="208" height="11" rx="6"/>
  </g>
  <g id="monument">
    <path d="M-159 0L0-194L155 0Z" fill="#e58645"/>
    <path d="M-159 0L0-194L-27 0Z" fill="#ffcf65"/>
    <path d="M-159 0L0-194L-101-52Z" fill="#ffe590"/>
    <path d="M-36-150L0-194L35-150L-6-141Z" fill="#fff0a8"/>
    <path d="M-6-141L0-194L35-150Z" fill="#ffb13e"/>
    <path d="M-73-84h35v-9m-64 53h30m-11 0v12m39-89h-12m54 15h25m12 62h28m-22-23h-15v-8" opacity=".5" stroke="#b65a37" stroke-width="5" fill="none"/>
  </g>
  <g id="balloon" stroke="#642e3a" stroke-width="3.5" stroke-linejoin="round">
    <path d="M-13 29l6 18H7L13 29M-10 46h20l-3 10H-7Z" fill="#a65b37"/>
    <path d="M-11 33Q-58-14-24-37Q0-54 24-37Q58-14 11 33Z" fill="#ff6552"/>
    <path d="M-4 33Q-32-28 0-44Q32-28 4 33Z" fill="#fff1bb" stroke="none"/>
    <path d="M-31 6L-17-3L0 8L17-3L31 6" fill="none" stroke="#ffbb24" stroke-width="7"/>
  </g>
  <g id="spectator" stroke="#583138" stroke-width="3">
    <path d="M-12 3Q-24-22 0-22T12 3Z" fill="#ad5937"/>
    <path d="M-20 22Q-19 0 0 0T20 22" fill="currentColor"/>
    <path d="M-18-12Q-26-34 0-35Q23-32 18-12L1-18Z" fill="currentColor"/>
    <path d="M-5-8v3m10-3v3" stroke-width="4" stroke-linecap="round"/>
  </g>
</defs>
<path d="M0 0H1000V330H0Z" fill="url(#sky)"/>
<circle cx="761" cy="77" r="73" fill="#fffbc9" opacity=".38"/>
<circle cx="761" cy="77" r="54" fill="#fff6ae"/>
<g class="clouds">
  <use href="#cloud" transform="translate(-20 87) scale(.8)"/>
  <use href="#cloud" transform="translate(558 104) scale(.6)"/>
  <use href="#cloud" transform="translate(821 88) scale(.85)"/>
</g>
<path d="M492 40q15-9 26 5q10-16 24-13m-113 32q11-6 19 4q9-12 18-10" fill="none" stroke="#246b89" stroke-width="6" stroke-linecap="round"/>
<g transform="translate(154 74) scale(.92)"><g class="balloon"><use href="#balloon"/></g></g>`

const horizon = `
<path d="M0 157Q121 89 285 161Q513 80 721 144Q880 88 1000 130V790H0Z" fill="#ffdc80"/>
<use href="#monument" transform="translate(724 185) scale(.57)"/>
<use href="#monument" transform="translate(830 185) scale(.39)"/>
<use href="#monument" transform="translate(292 172) scale(.5)"/>
<path d="M0 189Q70 124 264 165T630 155T1000 182V790H0Z" fill="url(#sand)"/>
<path d="M0 189Q70 124 264 165Q100 132 0 217ZM1000 162Q839 121 698 172Q900 133 1000 233Z" fill="#ffe693"/>
<g opacity=".88">
  ${repeat(24, (i) => `<g transform="translate(${40 * i + 40} ${167 + Math.pow((i - 11.5) / 11.5, 2) * 108}) scale(.81)"><g class="fan" style="animation-delay:-${i * 271}ms"><use href="#spectator" color="${flags[(i * 3) % 5]}"/></g></g>`)}
  <path d="M21 283Q500 52 979 283" stroke="#9a492d" stroke-width="21" fill="none"/>
  <path d="M21 277Q500 46 979 277" stroke="#ffd774" stroke-width="7" fill="none"/>
</g>
<use href="./cover.svg#palm" transform="translate(59 120) rotate(-12) scale(.99)"/>
<use href="./cover.svg#palm" transform="translate(931 123) rotate(9) scale(.95)"/>
<use href="./cover.svg#palm" transform="translate(844 158) rotate(-14) scale(.55)"/>
<ellipse cx="500" cy="491" rx="480" ry="287" fill="#c26434" opacity=".46"/>`

// All edging, paving and markings use the same projection as the runners.
function arc(from, to, radius, drop = 0) {
  const n = Math.ceil(Math.abs(to - from) * 8)
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = point(from + ((to - from) * i) / n, radius)
    return `${p.x.toFixed(1)},${(p.y + drop).toFixed(1)}`
  }).join(' ')
}
function disc(radius, drop, color) {
  return `<polygon points="${arc(0.5, 16.5, radius, drop)}" fill="${color}"/>`
}
function band(from, to, outer, inner, color) {
  return `<polygon points="${arc(from, to, outer)} ${arc(to, from, inner)}" fill="${color}"/>`
}

// The polygon is also the hit area, even when a runner covers the paint.
export function paving(space, marker, { x, y, depth }) {
  const scale = 1 + 0.09 * depth
  const paint = marker
    ? `<g class="marker ${marker > 0 ? 'plus' : 'minus'}">
        <rect x="-40" y="-30" width="80" height="60" rx="10"/>
        <text y="-4">${space}</text><text y="24">${marker > 0 ? '+1' : '−1'}</text>
      </g>`
    : `<text class="number" transform="scale(${scale} ${scale * 0.78})" y="18">${space}</text>`
  return `<svg aria-hidden="true" viewBox="${x - 50} ${y - 50} 100 100">
    ${band(space - 0.5, space + 0.5, 1.133, 0.77, 'transparent')}
    <g transform="translate(${x} ${y})">${paint}</g>
  </svg>`
}
const rim = `<defs>
  <linearGradient id="rock">
    <stop stop-color="#934331"/><stop offset=".32" stop-color="#cc6033"/><stop offset=".75" stop-color="#e88742"/><stop offset="1" stop-color="#ad492f"/>
  </linearGradient>
  <linearGradient id="lane" x2="0" y2="1">
    <stop stop-color="#ffce71"/><stop offset=".5" stop-color="#ffe7a6"/><stop offset="1" stop-color="#ffd77b"/>
  </linearGradient>
</defs>
${disc(1.215, 31, '#743427')}
${disc(1.215, 25, 'url(#rock)')}
${repeat(18, (i) => {
  const { x, y } = point(-3.38 + i * 0.45, 1.215)
  return `<path d="M${x} ${y + 5}v20" stroke="#8b3629" stroke-width="4" opacity=".5"/>`
})}
${disc(1.215, 8, '#f3a24a')}
${disc(1.215, 0, '#753626')}
${disc(1.201, 0, '#fff2ce')}
${repeat(32, (i) => band(0.5 + i / 2, 0.75 + i / 2, 1.2, 1.145, '#f06441'))}
${disc(1.146, 0, '#bb612e')}
${disc(1.133, 0, 'url(#lane)')}
${repeat(90, (i) => {
  const { x, y } = point(i * 1.618, 0.81 + ((i * 17) % 33) / 100)
  return `<ellipse cx="${x}" cy="${y}" rx="${(i % 6) + 3}" ry="2.5" fill="${i % 3 ? '#e3994c' : '#fff8c2'}" opacity=".47"/>`
})}
${slots.map((i) => band(i - 0.516, i - 0.484, 1.13, 0.76, '#fff5cb')).join('')}
${disc(0.77, 0, '#b76632')}
${disc(0.754, 0, '#ffe9ac')}
${disc(0.725, 0, '#dc8243')}
${disc(0.715, 8, '#ffbb54')}
${disc(0.69, 10, '#ffda75')}
${band(0.42, 0.58, 1.14, 0.77, 'url(#checks)')}`

const oasis = `
<ellipse cx="547" cy="471" rx="198" ry="78" fill="#eea143"/>
<path d="M379 452Q432 413 548 438Q729 397 735 464Q741 504 650 510Q610 563 474 520Q315 525 379 452Z" fill="#fdf3bc"/>
<path d="M389 453Q450 425 555 445Q713 410 723 461Q728 496 642 502Q612 545 478 510Q331 518 389 453Z" fill="#26babb"/>
<path d="M487 491Q559 469 605 463Q687 438 708 461Q711 485 632 491Q611 532 487 502Z" fill="#64e6d3"/>
<path d="M595 480h57m-25-20h40m-115 51h35" fill="none" stroke="#e1fff0" stroke-linecap="round" stroke-width="6"/>
<use href="./cover.svg#palm" transform="translate(675 378) rotate(12) scale(.59)"/>
<use href="./cover.svg#palm" transform="translate(330 371) rotate(-4) scale(.65)"/>
<path d="M338 489L470 427L643 469L501 515Z" fill="#aa5728" opacity=".44"/>
<g stroke="#73331d" stroke-width="5" stroke-linejoin="round">
  <path fill="#ffc63a" d="M337 464L471 304L611 458L493 500Z"/>
  <path fill="#ee8430" d="M471 304L611 458L493 500Z"/>
  <path fill="#ffeb8c" d="M471 304L337 464L377 473Z" stroke="none"/>
  <path d="M425 359L471 304L519 357L479 371Z" fill="#fff7b1"/>
  <path d="M479 371L471 304L519 357Z" fill="#ffb41e"/>
  <path d="M423 483L424 436L458 443L462 491Z" fill="#603022"/>
  <path d="M449 484L449 449L427 444M495 418L541 402M534 459L561 451L559 434M391 431L412 436M449 398L470 402M393 462L409 466" fill="none" stroke="#ad5727" stroke-width="5"/>
</g>
<path d="M424 482L461 491L431 525L376 510Z" fill="#ffefb2" stroke="#a6572c" stroke-width="4"/>
<path d="M395 499L440 510M409 490L450 499" stroke="#bc6832" stroke-width="5"/>
<g transform="translate(470 306) scale(.55) translate(-470 -306)" stroke="#542432" stroke-width="5" stroke-linejoin="round">
  <path d="M470 306V236" stroke-width="7"/>
  <path d="M470 238Q500 225 530 242T591 244V291Q559 285 533 292T470 285Z" fill="url(#checks)"/>
  <circle cx="470" cy="233" r="9" fill="#ff5045"/>
</g>
<use href="./cover.svg#palm" transform="translate(301 443) rotate(-17) scale(.5)"/>
<use href="./cover.svg#palm" transform="translate(682 443) rotate(8) scale(.44)"/>
<path d="M448 569h-28v-14l-28 20 28 17v-13h28zm56 0h-28v-14l-28 20 28 17v-13h28z" fill="#fffcdd"/>
`

const foreground = `
<use href="./cover.svg#palm" transform="translate(43 690) rotate(-14) scale(.89)"/>
<use href="./cover.svg#palm" transform="translate(963 700) rotate(15) scale(.84)"/>
<use href="./cover.svg#palm" transform="translate(859 757) rotate(13) scale(.55)"/>`

export const landscape = sky + horizon + rim + oasis + foreground

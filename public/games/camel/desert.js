// Each scrolling layer repeats beyond the camera edges, including across the finish.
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
<path d="M0 0H960V330H0Z" fill="url(#sky)"/>
<circle cx="761" cy="100" r="86" fill="#fffbc9" opacity=".38"/>
<circle cx="761" cy="100" r="65" fill="#fff6ae"/>
<g class="clouds">
  <use href="#cloud" transform="translate(15 92) scale(.9)"/>
  <use href="#cloud" transform="translate(634 144) scale(.6)"/>
  <use href="#cloud" transform="translate(821 88) scale(.85)"/>
</g>
<path d="M492 40q15-9 26 5q10-16 24-13m-113 32q11-6 19 4q9-12 18-10" fill="none" stroke="#246b89" stroke-width="6" stroke-linecap="round"/>
<g transform="translate(271 83)"><g class="balloon"><use href="#balloon"/></g></g>`

const dunes = `<path d="M0 240Q180 158 324 226T620 217T960 240V352H0Z" fill="#ffdd88"/>
<use href="#monument" transform="translate(707 279) scale(.7)"/>
<use href="#monument" transform="translate(516 292) scale(1.18)"/>
<use href="#monument" transform="translate(124 280) scale(.55)"/>
<path d="M0 291Q86 229 291 256T661 265T960 291V354H0Z" fill="#ffb74b"/>
<path d="M0 291Q86 229 291 256Q90 234 0 328Z" fill="#ffef98"/>
<path d="M353 303Q618 186 763 246T960 291V356H353Z" fill="#ffdb74"/>`

const sidelines = `<path d="M0 324Q173 217 364 304T704 312T960 324V358H0Z" fill="#e68c48"/>
<use href="./cover.svg#palm" transform="translate(75 181) rotate(10) scale(.93)"/>
<use href="./cover.svg#palm" transform="translate(816 199) rotate(-11) scale(.74)"/>
<use href="./cover.svg#palm" transform="translate(915 148) rotate(10) scale(1.14)"/>
<g opacity=".78">
${repeat(19, (i) => `<g transform="translate(${i * 51 + 21} 317)"><g class="fan" style="animation-delay:-${i * 277}ms"><use href="#spectator" color="${flags[(i * 3) % 5]}"/></g></g>`)}
<path d="M0 321H960V350H0Z" fill="#c75636" stroke="#793d2c" stroke-width="4"/>
<path d="M0 326H960" stroke="#ffcf73" stroke-width="9"/>
${repeat(16, (i) => `<path d="M${i * 60} 325l25 32 25-32Z" fill="${flags[i % 5]}" stroke="#873e31" stroke-width="3"/>`)}
</g>`

const gravel = repeat(
  18,
  (i) =>
    `<path d="M${i * 52 + 3} ${362 + ((i * 71) % 106)}h${(i % 3) * 6 + 7}" stroke="${i % 2 ? '#ffefaf' : '#ed993e'}" stroke-width="6" stroke-linecap="round"/>`,
)

function layer(id, body) {
  return `<g data-layer="${id}"><g id="${id}">${body}</g><use href="#${id}" x="960"/></g>`
}

export const landscape = `${sky}
${layer('hills', dunes)}
<path fill="url(#sand)" d="M0 340H960V540H0Z"/>
${layer('crowd', sidelines)}
${layer('gravel', gravel)}
<path fill="#e49346" d="M0 494H960V540H0Z"/>
<path stroke="#ffefa3" stroke-width="7" d="M0 494H960"/>`

export const finish = `<g class="finish">
  <path d="M-16 345H16L24 494H-24Z" fill="url(#checks)"/>
  <g stroke="#332339" stroke-width="5" stroke-linejoin="round">
    <path d="M-7 343L-6 128H6L7 343Z" fill="#fff6d6"/>
    <path d="M0 142Q-50 116-98 139V205Q-51 182 0 206Z" fill="url(#checks)"/>
    <circle cy="127" r="10" fill="#ff5d52"/>
  </g>
</g>`

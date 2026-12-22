export const desert = `<svg class="landscape" aria-hidden="true" viewBox="0 0 480 250" preserveAspectRatio="none">
  <defs>
    <linearGradient id="sky" x2="0" y2="1">
      <stop stop-color="#66d7ff"/><stop offset=".72" stop-color="#fff3b8"/>
    </linearGradient>
  </defs>
  <path fill="url(#sky)" d="M0 0H480V250H0Z"/>
  <circle fill="#fff7ac" cx="385" cy="68" r="42"/>
  <path fill="#fff" d="M-10 59Q0 34 20 42Q37 10 68 39Q89 33 99 59ZM297 89Q305 67 324 73Q340 42 372 70Q398 69 407 89Z"/>
  <use href="./cover.svg#pyramid" transform="translate(395 176) scale(.88)"/>
  <path fill="#ffdb74" stroke="#543425" stroke-width="4" d="M-5 131Q180 203 294 157T489 153V254H-5Z"/>
  <path fill="#ffb348" d="M0 168Q144 130 306 183T480 175V250H0Z"/>
  <use href="./cover.svg#palm" transform="translate(47 69) rotate(-12) scale(.84)"/>
</svg>`

export const names = ['红', '黄', '蓝', '绿', '紫', '黑', '白']
export const paints = ['#ff6867', '#ffda38', '#53bbff', '#46d8a1', '#c59aff', '#4d475b', '#fffdf1']

export function camel(c) {
  const ink = c === 5 ? '#fff' : '#211b27'
  return `<svg class="pawn" data-color="${c}" role="img" aria-label="${names[c]}驼" viewBox="0 0 62 44" fill="${paints[c]}" stroke="#211b27" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">
  <g transform="${c >= 5 ? 'translate(62 0) scale(-1 1)' : ''}">
    <path d="M9 24L3 19M8 28Q5 14 14 15Q18 4 27 14Q35 8 37 17L40 6L38 2L46 4Q54 2 54 9L59 12Q62 20 49 18L46 31L49 40H38L34 33H21L16 40H6L11 31Z"/>
    <path stroke="${ink}" d="M48 10h.1M16 20l9 6 8-6"/>
  </g></svg>`
}

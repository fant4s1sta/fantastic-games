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

// Racers use hoof-level coordinates. Each leg has a separate pivot and phase.
export function racer(c) {
  const scarf = ['#36e3e0', '#ff5146', '#ffd632', '#ff6964', '#ffe235', '#fe6550', '#58d6fb'][c]
  const leg = (x, phase) => `<g transform="translate(${x} -44)">
    <g class="leg" style="animation-delay:-${phase}ms">
      <path d="M-10 -4 Q-14 9 -7 22 L-7 39 H8 L9 20 L12 -4Z"/>
      <path d="M-8 36 L6 35 Q16 36 15 43 H-8Z" fill="#312236"/>
    </g></g>`
  return `<g data-runner="${c}" fill="${paints[c]}" stroke="#251d2b" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">
    <g transform="scale(${c >= 5 ? -1 : 1} 1)">
      <g fill="${['#b53a46', '#ec8b27', '#3170bc', '#138374', '#7f58b3', '#342d47', '#abaec1'][c]}">
        ${leg(-54, 145)}${leg(10, 70)}
      </g>
      ${leg(-40, 0)}${leg(22, 215)}
      <g class="body" style="animation-delay:-${c * 313}ms">
        <path class="tail" d="M-60-65Q-77-49-86-68Q-94-83-80-79Q-76-77-80-71" fill="none" stroke-width="6"/>
        <path d="M-61-38Q-78-59-58-75Q-54-108-32-97Q-14-119 4-85Q14-70 22-83L29-120L58-111L52-63Q50-27 21-27H-39Q-55-27-61-38Z"/>
        <path d="M-59-43Q-23-30 27-40Q41-44 47-57Q42-30 19-30H-37Q-54-30-59-43" fill="#462538" opacity=".21" stroke="none"/>
        <path d="M-50-79Q-16-71 9-80L7-55L-20-44L-48-56Z" fill="${scarf}"/>
        <path d="M-39-68L-20-58L-2-68" stroke="#fff4c9" fill="none" stroke-width="6"/>
        <path class="ribbon" fill="${scarf}" d="M30-95Q4-90-8-108L7-105L4-117Q19-106 34-105Z"/>
        <path d="M22-104L56-96L53-81L21-91Z" fill="${scarf}"/>
        <g class="head" style="animation-delay:-${c * 491}ms">
          <path d="M31-103Q14-110 23-131Q9-136 13-149Q23-151 32-141Q63-157 73-126L76-110Q57-95 31-103Z"/>
          <path d="M53-123Q91-134 93-114Q96-95 70-96L50-98Q38-101 42-113Z" fill="#ffe4ad"/>
          <path d="M80-117l2 1M67-116l2 1M74-104q4 4 9 0" stroke-width="3.6" fill="none"/>
          <path d="M30-115l6 1" stroke="#ff9083" stroke-width="5"/>
          <g class="eyes" style="animation-delay:-${c * 731}ms">
            ${
              c >= 5
                ? '<path d="M23-132L69-134L71-125L59-125L55-130L49-121H33Z" fill="#352c45"/><path d="M37-130l-4 5m14-5l-5 6" stroke="#97edf9" stroke-width="3"/>'
                : '<ellipse cx="48" cy="-131" rx="5.5" ry="7.4" fill="#251d2b" stroke="none"/><circle cx="49" cy="-134" r="2" fill="white" stroke="none"/>'
            }
          </g>
        </g>
      </g>
    </g>
  </g>`
}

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

const scarves = ['#36e3e0', '#ff5146', '#ffd632', '#ff6964', '#ffe235', '#fe6550', '#58d6fb']
const shades = ['#b53a46', '#ec8b27', '#3170bc', '#138374', '#7f58b3', '#342d47', '#abaec1']
const clamp = (n) => Math.max(0, Math.min(1, n))

function translate(el, x, y, extra = '') {
  el.setAttribute('transform', `translate(${x} ${y}) ${extra}`)
}

// Project the stride along the road, then draw the nearest legs last.
function stride(legs, side, toward, phase) {
  const limbs = legs.map((leg, i) => {
    const hip = i < 2 ? -39 : 24
    const lateral = i % 2 ? 17 : -17
    const x = hip * side - lateral * toward
    const depth = hip * toward + lateral * side
    const angle = (phase ?? 0) + (hip < 0 ? 1.6 : 0) + (lateral < 0 ? Math.PI : 0)
    const reach = phase == null ? 0 : Math.sin(angle) * 23
    const lift = phase == null ? 0 : 13 * Math.max(0, Math.cos(angle))
    const dx = reach * side
    const dy = reach * toward * 0.4 - lift
    translate(leg, x, depth * 0.4 - 5)
    leg.firstElementChild.setAttribute(
      'd',
      `M-11 -52 Q-12 -33 ${dx - 7} ${dy - 20} v17 h14 v-17 Q11 -32 11 -52Z`,
    )
    translate(leg.lastElementChild, dx + 3 * side, dy)
    return { leg, depth }
  })
  const row = legs[0].parentNode
  limbs
    .sort((a, b) => a.depth - b.depth)
    .forEach(({ leg }, i) => {
      if (row.children[i] !== leg) row.insertBefore(leg, row.children[i])
    })
}

function turnHead(parts, s, z) {
  translate(parts.skull, 44 * s, -116 + 15 * z)
  for (const sign of [-1, 1]) {
    const ear = sign < 0 ? parts.leftEar : parts.rightEar
    translate(ear, -16 * s + sign * 17 * Math.abs(z), -16, `scale(${sign} 1)`)
    const eye = sign < 0 ? parts.leftEye : parts.rightEye
    translate(eye, 7 * s + sign * (z < 0 ? 24 : 16) * z, -6)
    eye.setAttribute('opacity', clamp((z + (sign < 0 ? 0.64 : -0.28)) * 6))
  }
  // Let the nose slip behind the cheek as the racer turns away.
  const profile = 1 - clamp((-z - 0.12) * 1.8) * 0.57
  translate(parts.muzzle, (49 - 25 * profile) * s, 12 + 6 * z, `scale(${profile} 1)`)
  translate(parts.smile, 8 * s, 0)
  parts.smile.setAttribute('opacity', clamp((z + 0.65) * 5))
  const behind = z < -0.64
  if (behind !== (parts.head.firstElementChild === parts.muzzle))
    parts.head.insertBefore(parts.muzzle, behind ? parts.leftEar : null)
}

function turnBody(parts, s, z) {
  const a = 30 * s
  const tilt = 12 * s * z
  translate(parts.torso, -9 * s, -61)
  parts.coat.setAttribute(
    'd',
    `M${-a - 32} ${-tilt} Q${-a - 34} ${-25 - tilt} ${-a - 18} ${-30 - tilt}
    Q${-a - 6} ${-59 - tilt} ${-10 * s} -34 Q${a - 4} ${-60 + tilt} ${a + 6} ${-26 + tilt}
    Q${a + 34} ${-30 + tilt} ${a + 32} ${tilt}
    Q${a + 32} ${34 + tilt} ${a} ${34 + tilt} L${-a} ${34 - tilt}
    Q${-a - 32} ${34 - tilt} ${-a - 32} ${-tilt}Z`,
  )
  parts.belly.setAttribute(
    'd',
    `M${-a - 28} ${14 - tilt}Q0 34 ${a + 28} ${14 + tilt}
    Q${a + 23} ${32 + tilt} ${a} ${32 + tilt}L${-a} ${32 - tilt}Q${-a - 21} ${32 - tilt} ${-a - 28} ${14 - tilt}`,
  )
  translate(parts.saddle, -6 * s - 27 * z, 0, `matrix(${s} ${z * 0.35} 0 1 0 0)`)
  parts.saddle.setAttribute('opacity', clamp(s * 4))
  translate(parts.rump, -54 * s, -62 - 17 * z)
  parts.curl.setAttribute('d', `M0 0q${-16 * s} 25 ${-29 * s} ${22 - 28 * s}`)
  translate(parts.tuft, -29 * s, 22 - 28 * s)
  parts.neck.setAttribute(
    'd',
    `M${35 * s - 17} -74 Q${41 * s - 17} -82 ${43 * s - 17} -114 h34
    Q${39 * s + 17} -78 ${33 * s + 16} -60`,
  )
  translate(parts.scarf, 39 * s, -90 + z * 14)
  parts.ribbon.setAttribute('d', `M0 0Q${-32 * s} 6 ${-47 * s} -16l14 4v-12Q-11 -8 0 -10Z`)
  const away = z < -0.48
  if (away !== (parts.body.firstElementChild === parts.shoulders)) {
    parts.body.prepend(away ? parts.shoulders : parts.rump)
    parts.body.append(away ? parts.rump : parts.shoulders)
  }
}

// Keep each joint mounted so a change of heading never restarts idle animations.
export function createRacer(actor, c) {
  const eye =
    c >= 5
      ? '<path d="M-12 -6H12L9 6Q0 11 -9 6Z" fill="#352c45"/><path d="M-5 2L-1 -3" stroke="#97edf9" stroke-width="3"/>'
      : '<ellipse rx="5.6" ry="7.2" fill="#251d2b" stroke="none"/><circle cx="1" cy="-3" r="2" fill="white" stroke="none"/>'
  const leg = '<g><path/><path d="M-10 0Q-11 -13 0 -10Q11 -13 10 0Z" fill="#312236"/></g>'
  actor.innerHTML = `<g fill="${paints[c]}" stroke="#251d2b" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">
    <g class="legs" style="--shade:${shades[c]}">${leg.repeat(4)}</g>
    <g class="orientation">
      <g class="body" style="animation-delay:-${c * 313}ms">
        <g class="rump"><g class="tail">
          <path class="curl" fill="none" stroke-width="7"/>
          <ellipse class="tuft" rx="6" ry="9" fill="${shades[c]}"/>
        </g></g>
        <g class="torso">
          <path class="coat"/>
          <path class="belly" fill="#462538" opacity=".24" stroke="none"/>
          <g class="saddle">
            <path d="M-29 -18Q0 -11 29 -18L26 6L0 18L-26 6Z" fill="${scarves[c]}"/>
            <path d="M-16 -7L0 2L16 -7" stroke="#fff4c9" fill="none" stroke-width="6"/>
          </g>
        </g>
        <g class="shoulders">
          <path class="neck"/>
          <g class="scarf" fill="${scarves[c]}">
            <path class="ribbon"/>
            <path d="M-20 -10Q0 -4 20 -9L19 5Q0 14 -20 4Z"/>
          </g>
          <g class="skull"><g class="head" style="animation-delay:-${c * 491}ms">
            <path class="leftEar" d="M-5 0Q-5 -18 14 -17Q17 -4 5 2Z"/>
            <path class="rightEar" d="M-5 0Q-5 -18 14 -17Q17 -4 5 2Z"/>
            <path d="M-31 3Q-33 -24 0 -24Q30 -24 31 3Q32 23 0 23Q-30 24 -31 3Z"/>
            <g class="eyes" style="animation-delay:-${c * 731}ms">
              <g class="leftEye">${eye}</g><g class="rightEye">${eye}</g>
            </g>
            <g class="muzzle">
              <path d="M-25 4Q-27 -15 0 -14Q26 -15 25 4Q24 16 0 15Q-24 16 -25 4" fill="#ffe4ad"/>
              <path class="smile" d="M-8 -5l1 1M7 -5l1 1M-5 6q5 5 10 0" stroke-width="3.6" fill="none"/>
            </g>
          </g></g>
        </g>
      </g>
    </g>
  </g>`
  const parts = Object.fromEntries(
    Array.from(actor.querySelectorAll('[class]'), (el) => [el.getAttribute('class'), el]),
  )
  const legs = Array.from(parts.legs.children)
  return ({ side, toward }, phase) => {
    stride(legs, side, toward, phase)
    // Reflect only after reaching a symmetric front or back view.
    parts.orientation.setAttribute('transform', `scale(${side < 0 ? -1 : 1} 1)`)
    turnBody(parts, Math.abs(side), toward)
    turnHead(parts, Math.abs(side), toward)
  }
}

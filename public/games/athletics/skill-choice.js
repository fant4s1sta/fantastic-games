import { cards } from './cards.js'
import { characters } from '../../shared/characters.js'
import { icon } from '../../shared/icons.js'
import { escapeText as esc } from '../../shared/rooms/ui.js'

// A choice of moves (swap, fixed distance or prediction) is also a skill decision.
export function needsSkillChoice(q, seat) {
  return q.waiting.includes(seat) && (q.kind === 'skill' || (q.kind === 'roll' && q.options.length > 1))
}

export function skillChoice(q) {
  const name = cards[q.actor].name
  const roll = q.kind === 'roll'
  const targets = q.options.some((option) => option[2])
  const guessing = roll && !targets && q.options.length === 7
  const prefix = name + ' · '
  let prompt = q.text.startsWith(prefix) ? q.text.slice(prefix.length) : q.text
  if (prompt === '主要移动') prompt = targets ? '掷骰子，或选择一名选手换位' : '选择本回合的移动方式'

  const items = q.options.map(([value, label, target], index) => {
    if (target) {
      const title = cards[target].name
      return `<div class="skill-target">
        <button data-do="act:${value}" aria-label="${esc(label)}">
          <img src="${characters[target - 1].src}" alt=""><span>${title}</span>
        </button>
        <button data-do="info:${target}" aria-label="查看${title}的技能">${icon('help', 15)}</button>
      </div>`
    }
    const dice = roll && !index ? icon('dice', 22) : ''
    return `<button data-do="act:${value}" class="big${!index ? ' yellow' : ''}">${dice}${esc(label)}</button>`
  })
  return `<header>
    <img src="${characters[q.actor - 1].src}" alt="">
    <h2 id="choice-title" tabindex="-1" autofocus>${name} · 技能选择</h2>
    <button class="mini" data-do="hideChoice">看棋盘</button>
  </header>
  <section>
    <h3 id="choice-prompt">${esc(prompt)}</h3>
    <div class="skill-options${guessing ? ' guessing' : ''}">${items.join('')}</div>
  </section>
  <div class="message" role="status"></div>`
}

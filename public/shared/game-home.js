import { icon } from './icons.js'

// Each game supplies its own tools, saved games and secondary actions.
export function gameHome(game, { tools = '', resume = '', links = '' } = {}) {
  const solo = game.soloChallenge
  const title = game.logo ? `<img alt="${game.name}" src="./${game.logo}">` : game.name
  return `<div class="home">
    <div class="sky">
      <div class="scenery" style="background-image:url('./${game.scenery || game.cover}')"></div>
      <div class="top">
        <a class="profile" href="/">${icon('back', 20)} 桌游大厅</a>
        <div>${tools}</div>
      </div>
      <div class="brand"><h1>${title}</h1>
        ${game.subtitle ? `<div class="subtitle"><i></i><b>${game.subtitle}</b><i></i></div>` : ''}
      </div>
    </div>
    <div class="menu">
      <div class="actions">
        <button class="big yellow" data-do="solo" data-mode="single">${icon(solo ? 'clock' : 'bot', 34)}${solo ? '单人挑战' : '单人对战 AI'}${icon('arrow')}</button>
        ${game.online ? `<button class="big blue" data-do="online">${icon('people', 34)}多人在线对战${icon('arrow')}</button>` : ''}
      </div>
      ${resume ? `<div class="resume-links">${resume}</div>` : ''}
      <nav aria-label="更多玩法与帮助">${links}</nav>
    </div>
  </div>`
}

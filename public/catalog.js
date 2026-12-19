const tableDefaults = {
  players: '1–2',
  online: true,
  sameScreen: true,
  cover: 'cover.svg',
  scenery: 'cover.svg?v=home#wide',
  logo: 'title.svg',
}

// The order here determines the default shelf and featured carousel.
export const games = [
  {
    id: 'athletics',
    subtitle: 'MAGICAL ATHLETE',
    name: '胡闹运动会',
    genre: '欢乐派对',
    players: '2–6',
    minutes: '30',
    online: true,
    cover: 'assets/race.png',
    logo: 'assets/title.svg',
    color: '#4bd2f5',
    description: '36 名奇葩选手，四场意想不到的赛跑！',
  },
  {
    ...tableDefaults,
    id: 'gomoku',
    subtitle: 'GOMOKU',
    name: '五子棋',
    genre: '策略对弈',
    minutes: '10',
    color: '#bda6ff',
    description: '横、竖、斜，抢先连成五子就赢了！',
  },
  {
    ...tableDefaults,
    id: 'reversi',
    subtitle: 'REVERSI',
    name: '黑白棋',
    genre: '策略对弈',
    minutes: '15',
    color: '#72dfb1',
    description: '夹住棋子，翻转棋局。谁能守住四角？',
  },
  {
    ...tableDefaults,
    id: 'pairs',
    subtitle: 'MEMORY MATCH',
    soloChallenge: true,
    name: '翻翻配对',
    genre: '休闲益智',
    minutes: '5',
    color: '#ffb3c8',
    description: '记住图案的位置，用最少的步数找齐八对！',
  },
  {
    ...tableDefaults,
    id: 'skull',
    name: '骷髅牌',
    subtitle: 'SKULL',
    genre: '心理博弈',
    players: '3–6',
    minutes: '15–45',
    sameScreen: false,
    color: '#ffac72',
    description: '盖下鲜花或骷髅，猜猜谁敢翻到底！',
  },
  {
    ...tableDefaults,
    id: 'bulls',
    name: '牛头王',
    subtitle: 'BELL RUSH',
    genre: '欢乐派对',
    players: '2–10',
    minutes: '5–15',
    sameScreen: false,
    color: '#80dfd1',
    description: '摇铃抢先接牌，小心第六张吃下整行！',
  },
]
export const gamePath = (id) => '/games/' + id + '/'

// Keep the lobby and games in one history entry in WeChat. Apply the same
// policy to room redirects while preserving native links in other browsers.
export function bindGameNavigation(root, browser = window) {
  if (!/MicroMessenger/i.test(browser.navigator.userAgent)) return (url) => browser.location.assign(url)

  const navigate = (url) => browser.location.replace(url)
  root.addEventListener('click', (event) => {
    // A live game can cancel the link until the player confirms leaving.
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return
    const link = event.target.closest('a[href="/"], a[href^="/games/"]')
    if (!link || link.target || link.hasAttribute('download')) return
    event.preventDefault()
    navigate(link.href)
  })
  return navigate
}

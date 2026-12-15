import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bindGameNavigation } from '../public/catalog.js'

function navigation(userAgent) {
  const root = new EventTarget()
  const visits = []
  const navigate = bindGameNavigation(root, {
    navigator: { userAgent },
    location: {
      assign: (url) => visits.push(['assign', url]),
      replace: (url) => visits.push(['replace', url]),
    },
  })
  function click(href, options = {}) {
    root.closest = () => ({ href, hasAttribute: () => false })
    const event = new Event('click', { cancelable: true })
    Object.assign(event, { button: 0, ...options })
    root.dispatchEvent(event)
    return event.defaultPrevented
  }
  return { root, navigate, visits, click }
}

test('微信内进入游戏、续玩、输入房号和返回大厅都替换当前历史记录', () => {
  const { navigate, visits, click } = navigation('Mobile MicroMessenger/8.0')
  assert.ok(click('/games/gomoku/'))
  assert.ok(click('/games/athletics/?resume=1'))
  navigate('/games/pairs/?join=123456')
  assert.ok(click('/'))
  navigate('/')
  assert.deepEqual(visits, [
    ['replace', '/games/gomoku/'],
    ['replace', '/games/athletics/?resume=1'],
    ['replace', '/games/pairs/?join=123456'],
    ['replace', '/'],
    ['replace', '/'],
  ])
})

test('微信内尊重离开房间确认和特殊点击', () => {
  const { root, visits, click } = navigation('MicroMessenger')
  assert.equal(click('/', { ctrlKey: true }), false)
  assert.equal(click('/', { button: 1 }), false)
  const pending = new Event('click', { cancelable: true })
  pending.button = 0
  pending.preventDefault()
  root.dispatchEvent(pending)
  assert.deepEqual(visits, [])
})

test('普通浏览器沿用原生链接和正常的前进后退记录', () => {
  const { navigate, visits, click } = navigation('Mobile Safari')
  assert.equal(click('/games/reversi/'), false)
  assert.equal(click('/'), false)
  navigate('/games/reversi/?join=123456')
  assert.deepEqual(visits, [['assign', '/games/reversi/?join=123456']])
})

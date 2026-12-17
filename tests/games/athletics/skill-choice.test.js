import { test } from 'node:test'
import assert from 'node:assert/strict'
import { needsSkillChoice, skillChoice } from '../../../public/games/athletics/skill-choice.js'

test('只有需要决策的玩家看到技能弹窗，普通掷骰和起身仍一键完成', () => {
  const single = { waiting: [0], options: [[0, '掷骰子']] }
  assert.equal(needsSkillChoice({ ...single, kind: 'roll' }, 0), false)
  assert.equal(needsSkillChoice({ ...single, kind: 'skip' }, 0), false)
  assert.equal(needsSkillChoice({ ...single, kind: 'skill' }, 0), true)
  assert.equal(
    needsSkillChoice({ ...single, kind: 'roll', options: [...single.options, [5, '固定走 5 格']] }, 0),
    true,
  )
  assert.equal(needsSkillChoice({ kind: 'skill', waiting: [1], options: [] }, 0), false)
})

test('技能弹窗保留所有行动值，查看目标、收起和放弃彼此独立', () => {
  const html = skillChoice({
    kind: 'skill',
    actor: 10,
    text: '向同格选手发起决斗？',
    options: [
      [3, '香蕉', 3],
      [5, '半人马', 5],
      [0, '放弃'],
    ],
  })
  assert.match(html, /决斗家 · 技能选择/)
  assert.match(html, /data-do="hideChoice"/)
  assert.deepEqual(
    [...html.matchAll(/data-do="(act|info):(\d+)"/g)].map(([, op, id]) => [op, +id]),
    [
      ['act', 3],
      ['info', 3],
      ['act', 5],
      ['info', 5],
      ['act', 0],
    ],
  )
})

test('换位和猜点数时仍可以选择普通掷骰', () => {
  const roll = {
    kind: 'roll',
    text: '主要移动',
    actor: 12,
    options: [
      [0, '掷骰子'],
      [3, '换位 · 香蕉', 3],
    ],
  }
  const swap = skillChoice(roll)
  assert.match(swap, /换位/)
  assert.match(swap, /data-do="act:0"/)
  assert.match(swap, /data-do="act:3"/)
  const guesses = Array.from({ length: 6 }, (_, i) => [i + 1, '猜 ' + (i + 1)])
  const guess = skillChoice({
    ...roll,
    actor: 13,
    text: '猜中点数可再行动一次',
    options: [roll.options[0], ...guesses],
  })
  assert.equal(guess.match(/data-do="act:/g).length, 7)
  assert.doesNotMatch(guess, /data-do="info:/)
})

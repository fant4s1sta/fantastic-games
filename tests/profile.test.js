import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getProfile, saveProfile } from '../public/shared/profile.js'
import { athletics, lobby } from '../public/shared/storage.js'

test('旧资料沿用昵称和头像编号，修改后以大厅资料为准', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
  assert.deepEqual(getProfile(), { id: 1, name: '头号玩家' })
  const legacy = { id: 36, name: '老玩家' }
  athletics.put('profile', legacy)
  assert.deepEqual(getProfile(), legacy)
  saveProfile({ id: 8, name: ' 团子 ' })
  assert.deepEqual(getProfile(), { id: 8, name: '团子' })
  assert.deepEqual(athletics.get('profile'), legacy)
  lobby.put('profile', { id: -1, name: '团子' })
  assert.deepEqual(getProfile(), { id: 1, name: '团子' })
})

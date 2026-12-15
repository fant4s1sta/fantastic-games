import { avatarFor } from './avatars.js'
import { athletics, lobby } from './storage.js'

const defaultName = '头号玩家'

// Fall back to profiles created when athletics was the only game.
export function getProfile() {
  const p = lobby.get('profile') ?? athletics.get('profile')
  return { name: String(p?.name || defaultName), id: avatarFor(p?.id).id }
}
export function saveProfile({ id, name }) {
  const profile = { id, name: name.trim() || defaultName }
  lobby.put('profile', profile)
  return profile
}

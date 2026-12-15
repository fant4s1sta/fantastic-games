import { avatars } from './avatars.js'
import { saveProfile } from './profile.js'

export function mountProfileEditor(container, profile) {
  container.innerHTML = `<div class="profile-info">
    <img class="avatar-preview" alt="">
    <label>昵称<input name="nickname" maxlength="8" placeholder="输入你的昵称"></label>
  </div>
  <div class="avatar-heading">选择头像 <span aria-live="polite"></span></div>
  <div class="avatars" role="radiogroup" aria-label="选择头像">
    ${avatars
      .map(
        ({ id, src, name }) => `<label>
      <input type="radio" name="avatar" value="${id}" ${profile.id === id ? 'checked' : ''}>
      <img src="${src}" alt="${name}">
    </label>`,
      )
      .join('')}
  </div>`
  container.querySelector('[name=nickname]').value = profile.name
  function preview(id) {
    const avatar = avatars[id - 1]
    container.querySelector('.avatar-preview').src = avatar.src
    container.querySelector('.avatar-heading span').textContent = avatar.name
  }
  container.querySelector('.avatars').onchange = (event) => preview(event.target.value)
  preview(profile.id)
}

export function saveProfileEditor(container) {
  return saveProfile({
    name: container.querySelector('[name=nickname]').value,
    id: Number(container.querySelector('[name=avatar]:checked').value),
  })
}

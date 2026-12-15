const icons = {
  pad: '<path d="M7 5h10c3 0 4 4 5 11 .3 4-2.5 4-4.3 2L15 15H9l-2.6 3c-2.2 2.3-5 1.8-4.4-2C3 9 4 5 7 5Z"/><path d="M6 10.5h4m-2-2v4m7-1.1h.1M18 9h.1"/>',
  heart: '<path d="M12 20.5 3.8 13C-1 8.5 4 0 10 4.6L12 6l2-1.4C20 0 25 8.5 20.2 13Z"/>',
  time: '<circle cx="12" cy="12" r="9.25"/><path d="M12 7v5l3.5 2"/>',
  history: '<path d="M3 10a9 9 0 1 1 1 7m-2-12v5h5m5-3v5l3.5 2"/>',
  group:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a7 6 0 0 1 14 0v1zM16 5a3 3 0 0 1 0 6m2 3q4 1 4 6h-3"/>',
  enter: '<path d="M10 5V3h10v18H10v-2M2 12h12m-4-4 4 4-4 4"/>',
  left: '<path d="m14.5 6-6 6 6 6" stroke-width="2.8"/>',
  right: '<path d="m9.5 6 6 6-6 6" stroke-width="2.8"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15.5 15.5 5.5 5.5"/>',
  star: '<path d="m12 2 3.2 6.4 7 1-5 5 1.1 7-6.3-3.3-6.3 3.3 1.1-7-5-5 7-1Z" fill="#ffdb46"/>',
  play: '<path fill="currentColor" d="m6 4 14 8-14 8Z"/>',
  grid: '<rect x="2" y="2" width="8" height="8" rx="2" fill="#ff765a"/><rect x="14" y="2" width="8" height="8" rx="2" fill="#ffdd41"/><rect x="2" y="14" width="8" height="8" rx="2" fill="#71d4ff"/><rect x="14" y="14" width="8" height="8" rx="2" fill="#8ad89e"/>',
  tag: '<path d="M3 3h9l10 10-9 9L3 12z"/><circle cx="8.5" cy="8.5" r="1"/>',

  sound: '<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9q3 3 0 6m3-9q6 6 0 12"/>',
  mute: '<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="m17 10 5 5m-5 0 5-5"/>',
  gear: '<path d="m10 3 .5-1h3L14 4l3 1.2 2-.7 2 3-1.4 1.8.4 2.6 2 1-.8 3.4-2 .1-2 2 .2 2-3.5 1.4-1.3-1.7h-2L9 21.5l-3-1.7.3-2.2-1.5-2-2-.3-.6-3.7L4 11l.8-2.7-1-1.8L6.4 4l1.5 1L10 4Z"/><circle cx="12" cy="12" r="3.4"/>',
  help: '<path stroke-width="3.2" d="M7 7a5 4.3 0 1 1 8 3.8c-2 1.2-3 1.5-3 4M12 19.5v.2"/>',
  arrow: '<path stroke-width="3" d="m9 5 7 7-7 7"/>',
  back: '<path d="M21 12H3m7-7-7 7 7 7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  copy: '<rect x="8" y="8" width="12" height="14" rx="2"/><path d="M15 4v-2H3v14h1"/>',
  book: '<path fill="#fffef3" d="M12 6Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 2Z"/><path d="M12 6v14M5 8l4 1m-4 3 4 1m10-5-4 1"/>',
  cards:
    '<g transform="rotate(-15 12 12)"><rect x="3" y="3" width="13" height="17" rx="2" fill="#63c7ec"/></g><g transform="rotate(10 12 12)"><rect x="8" y="3" width="13" height="18" rx="2" fill="#fff9e5"/><path fill="#ff624b" stroke-width="1.2" d="m14.5 8 1.3 2.5 2.8.5-2 2 .4 3-2.5-1.4L12 16l.4-3-2-2 2.8-.5Z"/></g>',
  trophy:
    '<path fill="#ffbe2a" d="M6 5H2q0 8 6 8m10-8h4q0 8-6 8M11 14v4l-5 2v1h12v-1l-5-2v-4Z"/><path fill="#ffdf49" d="M6 3h12q0 12-6 12T6 3Z"/><path stroke="#fff" d="M9 6v2"/>',
  dice: '<g transform="rotate(-13 12 12)" fill="#fffef7"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M4 18h14V4" opacity=".22"/><path stroke-width="3.3" d="M8 8h.01M12 12h.01M16 16h.01"/></g>',
  bot: '<path d="M12 7V3"/><circle fill="#ff6954" cx="12" cy="3" r="1.7"/><rect x="1" y="11" width="22" height="6" rx="1.8" fill="#ff7051"/><rect x="3.5" y="6.5" width="17" height="14" rx="4" fill="#fffdf3"/><path stroke-width="3" d="M9 12v1m6-1v1"/><path stroke-width="1.4" d="M10 16.6q2 1.4 4 0"/>',
  people:
    '<path fill="#ffcc35" d="M12 20v-3a5 5 0 0 1 10 0v3Z"/><circle cx="17" cy="8" r="4" fill="#ffcc35"/><path fill="#fffaf0" d="M1 21v-3a7 6 0 0 1 14 0v3Z"/><circle cx="8" cy="7.5" r="5" fill="#fffaf0"/>',
  clock: '<circle cx="12" cy="12" r="9" fill="#fff"/><path d="M12 6v6l4 2"/>',
}
export function icon(name, size = 24) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`
}

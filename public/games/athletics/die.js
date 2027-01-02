// The same right-handed die in six resting orientations. Each row lists
// the top, right and front faces. Opposite sides always add up to seven.
const orientations = [null, [1, 2, 3], [2, 6, 3], [3, 2, 6], [4, 2, 1], [5, 1, 3], [6, 5, 3]]
const pips = [null, [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]]
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]

function rotate(vector, i, j, angle) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const a = vector[i],
    b = vector[j]
  vector[i] = a * c - b * s
  vector[j] = a * s + b * c
}

// Orthographic projection. Rotate the three local axes in space, then tilt
// the camera above the field so the upward face is always the most legible.
export function visibleFaces(value, spin, pitch = 0.46) {
  const axes = [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ]
  for (const axis of axes) {
    rotate(axis, 1, 2, spin)
    rotate(axis, 2, 0, spin * 0.63)
    rotate(axis, 0, 1, 0.32 + spin * 0.21)
    rotate(axis, 1, 2, pitch)
  }
  return axes
    .map((axis, i) => {
      const side = orientations[value][i]
      const front = axis[2] >= 0
      return {
        value: front ? side : 7 - side,
        normal: front ? axis : axis.map((x) => -x),
        u: axes[(i + 1) % 3],
        v: axes[(i + 2) % 3],
      }
    })
    .sort((a, b) => a.normal[2] - b.normal[2])
}

function drawFace(ctx, { normal, u, v, value }, outline) {
  const [x, y, z] = normal
  ctx.beginPath()
  for (const [a, b] of corners) ctx.lineTo(x + a * u[0] + b * v[0], y + a * u[1] + b * v[1])
  ctx.closePath()
  // Rounded strokes on the projected edges form a continuous bevel.
  if (outline) {
    ctx.strokeStyle = '#242034'
    ctx.lineWidth = 0.61
    ctx.stroke()
    return
  }
  const light = 0.76 * z - 0.52 * y - 0.42 * x
  const fill = ctx.createLinearGradient(-0.5, -1.4, 0.6, 1.5)
  fill.addColorStop(0, `hsl(42, 100%, ${92 + light * 24}%)`)
  fill.addColorStop(1, `hsl(36, 78%, ${73 + light * 23}%)`)
  ctx.lineWidth = 0.38
  ctx.fillStyle = ctx.strokeStyle = fill
  ctx.stroke()
  ctx.fill()
  if (z < 0.02) return
  ctx.save()
  // The outer surface is half the bevel width beyond the core cube.
  ctx.transform(u[0], u[1], v[0], v[1], x * 1.19, y * 1.19)
  for (const pip of pips[value]) {
    const px = ((pip % 3) - 1) * 0.65,
      py = (Math.floor(pip / 3) - 1) * 0.65
    const r = value === 1 ? 0.39 : 0.21
    const red = value === 1 || value === 4
    const ink = ctx.createLinearGradient(px, py - r, px, py + r)
    ink.addColorStop(0, red ? '#ae2832' : '#151323')
    ink.addColorStop(0.58, red ? '#ff5144' : '#302b40')
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.arc(px, py, r, 0, 2 * Math.PI)
    ctx.lineWidth = 0.05
    ctx.strokeStyle = '#ffffffaa'
    ctx.stroke()
    ctx.fill()
  }
  ctx.restore()
}

// Constant acceleration between contacts, with diminishing rebounds.
function arc(t, start, end, height) {
  const u = (t - start) / (end - start)
  return 4 * height * u * (1 - u)
}

function paint(ctx, { value, n }, t, pitch) {
  const lift = t < 0.56 ? arc(t, 0, 0.56, 74) : t < 0.84 ? arc(t, 0.56, 0.84, 18.5) : arc(t, 0.84, 1, 5)
  const spin = t < 0.56 ? 2.1 + 15 * (0.56 - t) : t < 0.84 ? 7.5 * (0.84 - t) : -lift * 0.023
  const direction = n % 2 ? 1 : -1
  const x = 180 + direction * 64 * (1 - t) ** 1.6
  const y = 180 + 19 * (1 - t) ** 1.7
  const size = (23 + lift * 0.055) * Math.min(1, 0.45 + t * 4.5)
  ctx.setTransform(ctx.canvas.width / 360, 0, 0, ctx.canvas.height / 360, 0, 0)
  ctx.clearRect(0, 0, 360, 360)
  ctx.save()
  ctx.translate(x + 4, y + 19)
  ctx.scale(1, 0.62)
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 44 + lift * 0.15)
  shadow.addColorStop(0, '#174633ad')
  shadow.addColorStop(0.55, '#17463373')
  shadow.addColorStop(1, '#17463300')
  ctx.globalAlpha = 1 - lift / 100
  ctx.fillStyle = shadow
  ctx.fillRect(-60, -60, 120, 120)
  ctx.restore()
  // A short ring at first contact makes the bounce visible from above.
  if (t > 0.56 && t < 0.81) {
    const spread = (t - 0.56) / 0.25
    ctx.beginPath()
    ctx.ellipse(180 + direction * 17, 198, 34 + spread * 25, 18 + spread * 14, 0, 0, Math.PI * 2)
    ctx.lineWidth = 3 * (1 - spread)
    ctx.strokeStyle = '#fffbdc'
    ctx.stroke()
  }
  ctx.translate(x, y - lift)
  ctx.scale(size, size)
  ctx.lineJoin = 'round'
  const faces = visibleFaces(value, spin, pitch)
  for (const face of faces) drawFace(ctx, face, true)
  for (const face of faces) drawFace(ctx, face, false)
}

export function throwDie(board, dice, duration, onLand) {
  const canvas = document.createElement('canvas')
  canvas.className = 'toss'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.width = canvas.height = Math.round(board.clientWidth * Math.min(devicePixelRatio, 3))
  const ctx = canvas.getContext('2d')
  if (!ctx) return onLand()
  board.querySelector('.toss')?.remove()
  board.append(canvas)
  const pitch = board.closest('.tabletop') ? Math.PI / 4 : 0.46
  const start = performance.now()
  function frame(now) {
    if (!canvas.isConnected) return onLand()
    const t = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1
    paint(ctx, dice, t, pitch)
    if (t < 1) requestAnimationFrame(frame)
    else onLand(canvas)
  }
  frame(start)
}

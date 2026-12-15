export const base = process.env.FG_TEST_URL

export async function command(body, path = '/api/rooms') {
  const response = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const result = await response.json()
  if (result.error) throw new Error(result.error)
  return result
}

export async function advance(ms) {
  const res = await fetch(base + '/advance?ms=' + ms, { method: 'POST' })
  if (!res.ok) throw new Error('test clock failed')
}

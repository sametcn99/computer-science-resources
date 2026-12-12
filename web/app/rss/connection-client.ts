export const storageKey = 'csbuddy.connections.v1'
export function keys(): Record<string, string> {
  return JSON.parse(localStorage.getItem(storageKey) || '{}')
}
export function remember(id: string, token?: string) {
  const saved = keys()
  if (token) saved[id] = token
  else delete saved[id]
  localStorage.setItem(storageKey, JSON.stringify(saved))
}
export async function api(
  id = '',
  action = '',
  body?: unknown,
  method = body ? 'POST' : 'GET',
  token = keys()[id],
  signal?: AbortSignal
) {
  const result = await fetch(
    '/api/v1/rss/connections' + (id ? '/' + id : '') + (action ? '/' + action : ''),
    {
      method,
      signal,
      redirect: 'error',
      headers: {
        'X-CSBuddy': 'connections',
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + (token || '')
      },
      body: JSON.stringify(body)
    }
  )
  const data = await result.json()
  if (!result.ok) throw Error(data.error || 'Request failed')
  return data
}

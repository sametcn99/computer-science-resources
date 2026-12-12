export const storageKey = 'csbuddy.connections.v1'
const base = '/api/v1/rss/connections'
const held: Record<string, string> = {}
const sessions = new Set<string>()
let pending: Promise<string> | undefined
const csrfHeaders = { 'X-CSBuddy': 'connections', 'X-CSBuddy-Browser': '1' }
export function initialize() {
  pending ??= fetch(base + '/session', {
    headers: csrfHeaders,
    redirect: 'error',
    cache: 'no-store'
  })
    .then(async (reply) => {
      if (!reply.ok) throw Error('Connections service unavailable.')
      const { ids, csrf } = await reply.json()
      if (!csrf || !Array.isArray(ids)) throw Error('Session unavailable')
      for (const id of ids) sessions.add(id)
      return csrf as string
    })
    .catch((e) => {
      pending = undefined
      throw e
    })
  return pending
}
export function keys(): Record<string, string> {
  const legacy = JSON.parse(localStorage.getItem(storageKey) || '{}')
  return { ...legacy, ...Object.fromEntries([...sessions].map((id) => [id, 'session'])) }
}
export function backupKeys(id?: string) {
  const values = { ...JSON.parse(localStorage.getItem(storageKey) || '{}'), ...held }
  const selected = id ? [id] : Object.keys(keys())
  if (!selected.length || selected.some((k) => !values[k]))
    throw Error('Use your saved recovery file. Rotate a key to issue a new one.')
  return Object.fromEntries(selected.map((k) => [k, values[k]]))
}
export function remember(id: string, token?: string) {
  if (token) {
    if (token !== 'session') held[id] = token
    sessions.add(id)
  } else {
    delete held[id]
    sessions.delete(id)
  }
  const legacy = JSON.parse(localStorage.getItem(storageKey) || '{}')
  if (legacy[id]) {
    delete legacy[id]
    localStorage.setItem(storageKey, JSON.stringify(legacy))
  }
}
function confirmKey() {
  return new Promise<string>((resolve) => {
    const dialog = document.createElement('dialog')
    dialog.className = 'm-auto max-w-sm p-5 rounded-xl text-(--slate-12) bg-(--slate-2)'
    const form = document.createElement('form')
    form.className = 'grid gap-4'
    const label = document.createElement('label')
    label.textContent = 'Enter the management key to confirm this change.'
    const field = document.createElement('input')
    field.type = 'password'
    field.autocomplete = 'off'
    field.required = true
    field.className = 'block mt-2 w-full rounded border border-(--slate-7) p-2!'
    const cancel = document.createElement('button')
    cancel.type = 'button'
    cancel.textContent = 'Cancel'
    cancel.onclick = () => dialog.close()
    const submit = document.createElement('button')
    submit.type = 'submit'
    submit.textContent = 'Confirm'
    form.onsubmit = (e) => {
      e.preventDefault()
      dialog.close('yes')
    }
    dialog.onclose = () => {
      const value = dialog.returnValue === 'yes' ? field.value : ''
      field.value = ''
      dialog.remove()
      resolve(value)
    }
    label.append(field)
    form.append(label, submit, cancel)
    dialog.append(form)
    ;(document.querySelector('[role=dialog]') ?? document.body).append(dialog)
    dialog.showModal()
    field.focus()
  })
}
export async function api(
  id = '',
  action = '',
  body?: unknown,
  method = body ? 'POST' : 'GET',
  token = keys()[id],
  signal?: AbortSignal
) {
  const csrf = await initialize()
  let input = body
  if (body && typeof body === 'object' && 'url' in body && !('feedOnly' in body && body.feedOnly)) {
    const reply = await fetch(base + '/transport', {
      headers: { ...csrfHeaders, 'X-CSRF': csrf },
      redirect: 'error',
      signal
    })
    if (!reply.ok) throw Error('Secure delivery unavailable.')
    const { key } = await reply.json()
    if (!key) throw Error('Missing delivery key')
    const { url, headers, secret, telegramChatId, ...config } = body as Record<string, unknown>
    const { pack } = await import('../../../shared/transport')
    input = {
      ...config,
      url: '',
      headers: '',
      secret: '',
      telegramChatId: '',
      packet: await pack(key, id || 'new', { url, headers, secret, telegramChatId })
    }
  }
  const headers = new Headers({
    ...csrfHeaders,
    'X-CSRF': csrf,
    'Content-Type': 'application/json'
  })
  if (token && token !== 'session') headers.set('Authorization', 'Bearer ' + token)
  const send = () =>
    fetch(base + (id ? '/' + id : '') + (action ? '/' + action : ''), {
      method,
      signal,
      redirect: 'error',
      headers,
      body: JSON.stringify(input)
    })
  let result = await send()
  if (result.status === 428) {
    const { options, confirm } = await result.json()
    if (confirm) {
      const value = (await confirmKey()).trim().split('.').pop()
      if (!value) throw Error('Confirmation cancelled.')
      headers.set('x-confirm', value)
    } else {
      const { startAuthentication } = await import('@simplewebauthn/browser')
      const response = await startAuthentication({ optionsJSON: options })
      headers.set('x-passkey', btoa(JSON.stringify({ response, n: options.challenge })))
    }
    result = await send()
  }
  if (result.status === 401) {
    pending = undefined
    sessions.clear()
  }
  const data = await result.json()
  if (!result.ok) throw Error(data.error || 'Request failed')
  if (token && token !== 'session' && method === 'GET' && data.id === id) {
    sessions.add(id)
    held[id] = token
  }
  return data
}

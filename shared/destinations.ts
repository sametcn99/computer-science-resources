import type { Config } from './connections'
export const emptySetup = {
  server: '',
  topic: '',
  credential: '',
  authentication: 'Bearer',
  username: '',
  headerName: ''
}
export type Setup = typeof emptySetup
export const auth = {
  n8n: ['Bearer token', 'Authorization'],
  Make: ['Make API key', 'x-make-apikey'],
  Gotify: ['Application token', 'X-Gotify-Key'],
  ntfy: ['Access token', 'Authorization']
}
export function destination(c: Config, setup: Setup, keep: boolean) {
  const { provider: p } = c
  let url = c.url
  let headers = c.headers
  let error = ''
  const server = setup.server.trim().replace(/\/+$/, '')
  if (p === 'Gotify' && server) url = server + '/message'
  if (p === 'ntfy' && (setup.topic || server)) {
    if (!server) error = 'Enter the ntfy server URL for this topic.'
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(setup.topic))
      error = 'Enter a topic using letters, numbers, underscores or hyphens.'
    if (server) url = server + '/' + setup.topic
  }
  if (server && (!URL.canParse(server) || /[?#]/.test(server)))
    error = 'Use a server base URL without query or fragment.'
  if (
    url &&
    url !== 'http://127.0.0.1:4319/inbox' &&
    (!URL.canParse(url) || new URL(url).protocol !== 'https:')
  )
    error = 'Use a public HTTPS URL.'
  if (p === 'Gotify' && server && !setup.credential)
    error = 'Enter the application token for this server.'
  if (p === 'n8n' && url.includes('/webhook-test/'))
    error = 'Use the production URL instead of the temporary test URL.'
  if (url.startsWith('http://') && setup.credential)
    error = 'Remove credentials before using the local receiver.'
  const basic = p === 'n8n' && setup.authentication === 'Basic'
  const header = p === 'n8n' && setup.authentication === 'Header'
  if (basic && (!setup.username || setup.username.includes(':') || !setup.credential))
    error = 'Enter a username without colons and a password.'
  if (header && (!/^(api-key|x-[\w-]+)$/i.test(setup.headerName) || !setup.credential))
    error = 'Enter an API-Key or X- header and its value.'
  if (Object.hasOwn(auth, p) && setup.credential) {
    const key = header ? setup.headerName : auth[p as keyof typeof auth][1]
    try {
      const values = JSON.parse(headers || '{}')
      if (!values || typeof values !== 'object' || Array.isArray(values)) throw Error()
      if (Object.keys(values).some((k) => k.toLowerCase() === key.toLowerCase()))
        error = 'Set ' + key + ' only once.'
      values[key] = basic
        ? 'Basic ' +
          btoa(
            String.fromCharCode(
              ...new TextEncoder().encode(setup.username + ':' + setup.credential)
            )
          )
        : (key === 'Authorization' ? 'Bearer ' : '') + setup.credential
      headers = JSON.stringify(values)
    } catch {
      error = 'Check the advanced headers JSON.'
    }
  }
  return { url, headers, error, missing: !!error || (!url && !keep) }
}

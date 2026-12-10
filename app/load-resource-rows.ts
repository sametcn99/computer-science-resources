import type { Entry } from './shared'

const requests = new Map<string, Promise<Entry[]>>()

export function loadResourceRows(base: string) {
  const path = base === '/' || base === '/saved' ? '/search-index.json' : '/collection-index' + base
  let request = requests.get(path)
  if (!request) {
    request = fetch(path)
      .then((response) => {
        if (!response.ok) throw new Error('Could not load resources')
        return response.json() as Promise<Entry[]>
      })
      .catch((error) => {
        requests.delete(path)
        throw error
      })
    requests.set(path, request)
  }
  return request
}

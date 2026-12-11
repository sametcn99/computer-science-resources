import type { Preview } from '../../shared/resources'
import { runtime } from '../../shared/runtime/database'

export function previewFor(url: string): Preview {
  const value = runtime()
    ?.query<{ preview: string | null }, [string]>('SELECT preview FROM previews WHERE url=?')
    .get(url)?.preview
  if (!value) return null
  try {
    const preview: Preview = JSON.parse(value)
    if (typeof preview?.title !== 'string' || !preview.title.trim()) return null
    const { title, description, site } = preview
    return {
      title,
      description: typeof description === 'string' ? description : undefined,
      site: typeof site === 'string' ? site : undefined
    }
  } catch {
    return null
  }
}

export function iconFor(host: string) {
  return runtime()
    ?.query<{ id: string; webp: Uint8Array }, [string]>(
      'SELECT id,webp FROM icons JOIN images USING(id) WHERE host=?'
    )
    .get(host)
}
export function liveRanks() {
  const ranks = runtime()
    ?.query<{ host: string; rank: number }, []>('SELECT host,rank FROM ranks')
    .all()
  if (ranks?.length) return Object.fromEntries(ranks.map((r) => [r.host, r.rank]))
}

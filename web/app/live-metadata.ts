import { runtime } from '../../shared/runtime/database'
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

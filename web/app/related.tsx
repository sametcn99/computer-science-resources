'use client'
import { useState } from 'react'
import { Card } from './library'
import type { Entry, Section } from './shared'
import { getJson } from './load-resource-rows'

export function Related({
  slug,
  initial,
  sections,
  hasMore
}: {
  slug: string
  initial: Entry[]
  sections: Section[]
  hasMore: boolean
}) {
  const [rows, setRows] = useState(initial)
  const [more, setMore] = useState(hasMore)
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  async function load() {
    setStatus('loading')
    try {
      const params = new URLSearchParams({ slug, page: String(rows.length / 6 + 1) })
      const next = await getJson<{ rows: Entry[]; more: boolean }>('/related.json?' + params)
      setRows([...rows, ...next.rows])
      setMore(next.more)
      setStatus('idle')
    } catch {
      setStatus('error')
    }
  }
  return (
    <>
      <ul className="results grid">
        {rows.map((row) => (
          <Card
            related
            row={row}
            section={sections.find((s) => s.id === row.category)!}
            key={row.url}
          />
        ))}
      </ul>
      {more && (
        <div className="pagination">
          <button type="button" disabled={status === 'loading'} onClick={load}>
            {status === 'loading'
              ? 'Loading…'
              : status === 'error'
                ? 'Retry'
                : 'Load more similar resources'}
          </button>
        </div>
      )}
    </>
  )
}

'use client'

import { gridViewClasses, resultsClasses } from './result-classes'
import { useState } from 'react'
import { Card } from './library'
import type { Entry, Section } from './shared'
import { getJson } from './load-resource-rows'

export function Related({
  topic,
  category,
  slug,
  initial,
  sections,
  hasMore
}: {
  topic: string
  category: string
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
      <ul className={`${resultsClasses} ${gridViewClasses}`}>
        {rows.map((row) => (
          <Card
            related
            reason={
              row.category === category
                ? row.topic === topic
                  ? 'Same topic'
                  : 'Same category'
                : undefined
            }
            row={row}
            section={sections.find((s) => s.id === row.category)!}
            key={row.url}
          />
        ))}
      </ul>
      {more && (
        <div
          className="pagination flex items-center justify-center gap-[6px] mt-[30px] [&>*:is(a,button):hover]:[background:var(--slate-3)]
            [&>*:is(a,button):hover]:text-(--slate-12) [&_:is(a,button)]:justify-center [&_:is(a,button)]:min-w-[36px]
            [&_:is(a,button)]:h-[36px] [&_:is(a,button)]:rounded-[7px] [&_[aria-current]]:[background:var(--slate-4)]
            [&_[aria-current]]:text-(--accent) max-700:gap-[2px] max-700:[&_:is(a,button)]:min-w-[31px]"
        >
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

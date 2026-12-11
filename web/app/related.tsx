'use client'

import { LoaderCircle, Plus, RotateCcw } from 'lucide-react'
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
  const loading = status === 'loading'
  const Icon = loading ? LoaderCircle : status === 'error' ? RotateCcw : Plus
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
        <button
          type="button"
          onClick={load}
          disabled={loading}
          aria-busy={loading}
          className="mx-auto mt-[26px] min-h-[40px] w-[240px] max-w-full max-480:w-full gap-[8px] px-[14px] rounded-[8px]
            [border:1px_solid_var(--slate-6)] bg-(--slate-3) text-(--slate-12) text-[13px] font-[550]
            enabled:hover:bg-(--slate-4) enabled:active:bg-(--slate-5)
            motion-safe:transition-colors disabled:cursor-wait [&_svg]:shrink-0"
        >
          <Icon aria-hidden="true" className={loading ? 'motion-safe:animate-spin' : undefined} />
          {loading ? 'Loading…' : status === 'error' ? 'Retry' : 'Load more similar resources'}
        </button>
      )}
    </>
  )
}

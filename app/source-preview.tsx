'use client'
import { useState, useEffect } from 'react'
import { ChevronRight } from 'lucide-react'
import type { Preview } from '../data/metadata'
import type { Entry } from './shared'
import { getJson } from './load-resource-rows'

export function SourcePreview({ row, initial }: { row: Entry; initial: Preview }) {
  const [preview, setPreview] = useState(initial)
  useEffect(() => {
    const controller = new AbortController()
    getJson<Preview>('/preview.json?slug=' + encodeURIComponent(row.slug), controller.signal)
      .then(setPreview)
      .catch(() => {})
    return () => controller.abort()
  }, [row.slug])
  const sourceTitle =
    preview?.title.toLowerCase() !== row.name.toLowerCase() ? preview?.title : undefined
  const sourceText = preview?.description !== row.description ? preview?.description : undefined
  if (!preview || (!sourceTitle && !sourceText)) return null
  return (
    <details className="source-preview">
      <summary>
        <ChevronRight />
        Source preview
      </summary>
      <div>
        {preview.site && preview.site !== row.name && preview.site !== sourceTitle && (
          <small dir="auto">{preview.site}</small>
        )}
        {sourceTitle && <strong dir="auto">{sourceTitle}</strong>}
        {sourceText && <p dir="auto">{sourceText}</p>}
      </div>
    </details>
  )
}

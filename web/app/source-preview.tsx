'use client'
import { useState, useEffect } from 'react'
import { ChevronRight } from 'lucide-react'
import type { Preview } from '../../shared/resources'
import type { Entry } from './shared'
import { getJson } from './load-resource-rows'

export function SourcePreview({ row }: { row: Entry }) {
  const [preview, setPreview] = useState<Preview>(null)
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
    <details
      className="source-preview mt-[12px] [&_summary]:inline-flex [&_summary]:items-center [&_summary]:gap-[6px]
        [&_summary]:cursor-pointer [&_summary]:min-h-[32px] [&_summary]:text-(--soft) [&_summary]:text-[13px]
        [&_summary]:font-[550] [&_summary]:rounded-[4px] [&_summary::-webkit-details-marker]:hidden
        [&_summary:hover]:text-(--accent) [&[open]_summary]:text-(--accent) [&_summary_svg]:w-[15px]
        [&[open]_summary_svg]:transform-[rotate(90deg)] [&>div]:m-[6px_0_4px] [&>div]:p-[4px_16px]
        [&>div]:[border-left:2px_solid_var(--slate-6)] [&>div]:wrap-anywhere [&_small]:text-[12px] [&_small]:text-(--soft)
        [&_strong]:block [&_strong]:mt-[3px] [&_strong]:font-[570] [&_p]:text-[14px] [&_p]:mt-[4px] [&_p]:text-(--soft)"
    >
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

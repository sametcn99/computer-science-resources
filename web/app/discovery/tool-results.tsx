import { ArrowUpRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ToolIcon } from '../tools/catalog'
import { matchingTools } from './tool-search'

export function ToolResults({
  draft,
  showAll,
  close
}: {
  draft: string
  showAll?: () => void
  close: () => void
}) {
  const matches = useMemo(() => matchingTools(draft), [draft])
  const [limit, setLimit] = useState(showAll ? 3 : 8)
  if (!matches.length)
    return showAll ? null : (
      <p role="status" className="px-3 py-4 text-sm text-(--soft)">
        No matching tools. Try a name or keyword like JSON, QR or timestamp.
      </p>
    )
  return (
    <section
      aria-label="Tools"
      className="pb-2 mb-2 [border-bottom:1px_solid_var(--line)] last:border-0"
    >
      <div className="flex items-center justify-between px-2 min-h-9">
        <h3 className="text-xs font-semibold text-(--mint-11)" aria-live="polite">
          Tools · {matches.length}
        </h3>
        {showAll && matches.length > limit && (
          <button
            type="button"
            onClick={showAll}
            className="min-h-9 text-xs text-(--mint-11) hover:underline"
          >
            Show all {matches.length} tools
          </button>
        )}
      </div>
      <ul>
        {matches.slice(0, limit).map(([id, name, detail, category]) => (
          <li key={id}>
            <a
              data-choice=""
              href={'/tools/' + id}
              onClick={close}
              className="w-full min-w-0 rounded-xl gap-3 p-2 hover:bg-(--slate-4) focus:bg-(--slate-4)"
            >
              <ToolIcon id={id} category={category} />
              <span className="grid min-w-0 flex-1 gap-0.5 wrap-anywhere">
                <strong className="text-sm font-semibold">{name}</strong>
                <span className="text-xs text-(--soft)">{detail}</span>
              </span>
              <ArrowUpRight aria-hidden="true" className="size-4! text-(--soft)" />
            </a>
          </li>
        ))}
      </ul>
      {!showAll && matches.length > limit && (
        <button
          type="button"
          onClick={() => setLimit((n) => n + 8)}
          className="min-h-10 px-2 text-sm text-(--mint-11) hover:underline"
        >
          More tools
        </button>
      )}
    </section>
  )
}

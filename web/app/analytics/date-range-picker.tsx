import { useRef, useState } from 'react'
import { type Range, day, iso, dateIssue, lastWeek, ranges, toggle } from './format'

export function DateRangePicker({
  today,
  range,
  from,
  to,
  onChange
}: {
  today: string
  range: Range
  from: string
  to: string
  onChange: (range: Range) => void
}) {
  const [draft, setDraft] = useState<{ from: string; to: string }>()
  const custom = useRef<HTMLButtonElement>(null)
  const error = draft ? dateIssue(draft.from, draft.to, today) : ''
  const input =
    'block mt-1 w-full min-w-0 min-h-[44px] rounded-lg border border-solid border-(--slate-6)! px-2 bg-(--slate-2)!'
  function close() {
    setDraft(undefined)
    custom.current?.focus()
  }
  return (
    <div className="w-full md:w-auto">
      <div className="flex p-1 bg-(--slate-3) rounded-xl">
        {ranges.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={'days' in range && range.days === n}
            className={toggle + ' flex-1 md:flex-auto max-359:px-1'}
            onClick={() => {
              setDraft(undefined)
              onChange({ days: n })
            }}
          >
            {n === 1 ? 'Today' : n + 'D'}
          </button>
        ))}
        <button
          type="button"
          ref={custom}
          aria-expanded={!!draft}
          aria-pressed={'from' in range}
          className={toggle + ' flex-1 md:flex-auto max-359:px-1'}
          onClick={() => setDraft(draft ? undefined : { from, to })}
        >
          Custom
        </button>
      </div>
      {draft && (
        <form
          noValidate
          className="mt-3 text-[13px] md:w-[360px]"
          onSubmit={(e) => {
            e.preventDefault()
            if (!error) {
              onChange(draft)
              close()
            }
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            {(['from', 'to'] as const).map((k) => (
              <label key={k} className="min-w-0">
                {k === 'from' ? 'From' : 'To'} (UTC)
                <input
                  type="date"
                  className={input}
                  min={iso(Date.parse(today) - 89 * day)}
                  max={today}
                  value={draft[k]}
                  aria-invalid={!!error}
                  aria-describedby="range-help"
                  onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <p role="status" className="mt-2! text-(--amber-11)" id="range-help">
            {error}
          </p>
          <div className="flex flex-wrap items-center gap-x-3">
            <button
              className="min-h-[44px] mr-auto text-(--accent)"
              type="button"
              onClick={() => setDraft(lastWeek(today))}
            >
              Last complete week
            </button>
            <button type="button" className="min-h-[44px]" onClick={close}>
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-3 bg-(--mint-4)! text-(--accent) rounded-lg disabled:opacity-60"
              disabled={!!error}
            >
              Apply
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

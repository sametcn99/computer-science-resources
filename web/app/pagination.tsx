'use client'

import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { type FormEvent, type ReactNode, useId, useState } from 'react'
import { SiteLink, useSiteNavigation } from './navigation'
import { pagePath } from './shared'

const control =
  'inline-flex min-h-[44px] min-w-[44px] shrink-0 justify-center font-medium tabular-nums motion-safe:transition-colors hover:text-(--accent) aria-[current=page]:font-bold aria-[current=page]:text-(--accent) aria-[current=page]:underline underline-offset-[6px] decoration-2'
const direction = control + ' gap-2'

function PageJump({
  page,
  count,
  onJump
}: {
  page: number
  count: number
  onJump: (n: number) => void
}) {
  const id = useId()
  const [invalid, setInvalid] = useState(false)

  function jump(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = String(new FormData(event.currentTarget).get('page') ?? '').trim()
    const target = Number(value)
    if (!/^\d+$/.test(value) || target < 1 || target > count) {
      setInvalid(true)
      event.currentTarget.querySelector('input')?.focus()
      return
    }
    setInvalid(false)
    event.currentTarget.reset()
    if (target !== page) onJump(target)
  }

  return (
    <form noValidate onSubmit={jump} className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="font-medium text-(--slate-12)">
          Go to page
        </label>
        <input
          id={id}
          name="page"
          type="text"
          inputMode="numeric"
          required
          autoComplete="off"
          placeholder={String(page)}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? id + '-error' : undefined}
          onInput={() => setInvalid(false)}
          className="h-[44px] w-[60px] text-center tabular-nums underline decoration-dotted underline-offset-4 caret-(--accent) aria-invalid:text-(--amber-11) placeholder:text-(--soft)"
        />
        <button
          type="submit"
          className="h-[44px] min-w-[44px] gap-1 font-semibold text-(--accent) hover:underline underline-offset-4"
        >
          Go <ArrowRight aria-hidden="true" className="size-4" />
        </button>
      </div>
      {invalid && (
        <p
          id={id + '-error'}
          role="alert"
          className="mt-2! text-sm text-(--amber-11)"
        >{`Enter a page number from 1 to ${count}.`}</p>
      )}
    </form>
  )
}

export function Pagination({
  base,
  page,
  count,
  local,
  grouped,
  canJump,
  onChange
}: {
  base: string
  page: number
  count: number
  local: boolean
  grouped?: boolean
  canJump: boolean
  onChange: (n: number) => void
}) {
  const { go } = useSiteNavigation()
  if (count < 2) return null

  function item(n: number, title: string, content: ReactNode, className: string) {
    const props = {
      className,
      'aria-label': title,
      'aria-current': n === page ? ('page' as const) : undefined
    }
    if (n < 1 || n > count)
      return (
        <button
          type="button"
          className={className + ' opacity-40 cursor-default! pointer-events-none'}
          disabled
          aria-label={title}
        >
          {content}
        </button>
      )
    return local ? (
      <button type="button" {...props} onClick={() => onChange(n)}>
        {content}
      </button>
    ) : (
      <SiteLink {...props} href={pagePath(base, n)}>
        {content}
      </SiteLink>
    )
  }
  const pages = [...new Set([1, page - 1, page, page + 1, count])]
    .filter((n) => n >= 1 && n <= count)
    .sort((a, b) => a - b)

  return (
    <nav aria-label="Pages" className="pagination @container mt-8">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
        <p className="font-medium tabular-nums text-(--soft)">
          <span className="text-(--slate-12)">Page {page}</span> of {count}
          {grouped && (
            <span className="text-xs max-700:block">
              <span className="max-700:hidden"> · </span>grouped by source
            </span>
          )}
        </p>
        {canJump && (
          <PageJump
            key={base + ':' + page + ':' + count}
            page={page}
            count={count}
            onJump={(n) => (local ? onChange(n) : go(pagePath(base, n)))}
          />
        )}
      </div>
      <div className="grid grid-cols-[minmax(44px,1fr)_auto_minmax(44px,1fr)] items-center gap-1.5 mt-2 @min-[608px]:gap-4">
        <div className="justify-self-start">
          {item(
            page - 1,
            'Previous page',
            <>
              <ChevronLeft aria-hidden="true" />
              <span className="hidden @min-[608px]:inline">Previous</span>
            </>,
            direction
          )}
        </div>
        <div className="flex items-center gap-1 @min-[448px]:gap-1.5">
          {pages.map((n, index) => (
            <div
              key={n}
              className={
                n > 1 && n < count && n !== page
                  ? 'hidden items-center gap-1.5 @min-[448px]:flex'
                  : 'flex items-center gap-1.5'
              }
            >
              {n - (pages[index - 1] ?? n) > 1 && (
                <span
                  aria-hidden="true"
                  className="hidden px-0.5 text-(--soft) @min-[448px]:inline"
                >
                  …
                </span>
              )}
              {item(n, 'Page ' + n, n, control)}
            </div>
          ))}
        </div>
        <div className="justify-self-end">
          {item(
            page + 1,
            'Next page',
            <>
              <span className="hidden @min-[608px]:inline">Next</span>
              <ChevronRight aria-hidden="true" />
            </>,
            direction
          )}
        </div>
      </div>
    </nav>
  )
}

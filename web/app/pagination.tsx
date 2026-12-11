'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { type FormEvent, type ReactNode, useId, useState } from 'react'
import { SiteLink, useSiteNavigation } from './navigation'
import { pagePath } from './shared'

const control =
  'inline-flex min-h-[44px] min-w-[44px] shrink-0 justify-center rounded-lg font-medium tabular-nums motion-safe:transition-colors hover:bg-(--slate-4) hover:text-(--slate-12) aria-[current=page]:border aria-[current=page]:border-solid aria-[current=page]:border-(--mint-7) aria-[current=page]:bg-(--mint-3) aria-[current=page]:text-(--mint-11)'
const direction = control + ' gap-2 border border-solid border-(--line) px-2 @min-[608px]:px-3'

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
          className="h-[44px] w-[88px] rounded-lg border border-solid border-(--slate-7) bg-(--slate-1) px-2 text-center tabular-nums aria-invalid:border-(--amber-9) placeholder:text-(--soft)"
        />
        <button
          type="submit"
          className="h-[44px] min-w-[44px] rounded-lg bg-(--mint-9) px-4 font-semibold text-(--mint-1) hover:bg-(--mint-10)"
        >
          Go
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
  canJump,
  onChange
}: {
  base: string
  page: number
  count: number
  local: boolean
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
    <nav
      aria-label="Pages"
      className="pagination @container mt-8 rounded-xl border border-solid border-(--line) bg-(--slate-2)"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2 border-0 border-b border-solid border-(--line) px-3 py-2.5 @min-[608px]:px-5">
        <p className="self-center py-1! font-medium tabular-nums text-(--soft)">
          <span className="text-(--slate-12)">Page {page}</span> of {count}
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
      <div className="grid grid-cols-[minmax(44px,1fr)_auto_minmax(44px,1fr)] items-center gap-1.5 px-2 py-2.5 @min-[608px]:gap-4 @min-[608px]:px-5">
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

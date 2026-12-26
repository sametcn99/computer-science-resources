'use client'

import { CatalogReview } from './webmcp/catalog-review'
import { Pins } from './pins'
import { useState, useRef, useEffect, type FormEvent } from 'react'
import { ArrowRight, Search, X } from 'lucide-react'
import { limitQuery, suggestTechnology } from '../../shared/search'
import { Mark } from './mark'
import { SiteLink, useSiteNavigation } from './navigation'
import { Skeleton } from './skeleton'
import { resourcePath, type Entry } from './shared'

type ArchiveSearch = {
  title: string
  base: string
  price: string
  saved?: boolean
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onBlur: () => void
  matches: (value: string) => Promise<{ resources: Entry[]; total: number }>
}

export function SearchBox({ archive }: { archive?: ArchiveSearch }) {
  const { go } = useSiteNavigation()
  const input = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [suggestions, setSuggestions] = useState<{ term: string; rows: Entry[] | null }>()
  const [modifier, setModifier] = useState('Ctrl')
  const value = archive?.value ?? draft
  const term = value.trim()
  const correction = suggestTechnology(term)
  const show = !archive && open && !!term
  const current = suggestions?.term === term ? suggestions : undefined
  const options = show ? (current?.rows ?? []) : []
  const selected = options[active]
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setModifier('⌘')
    function focusSearch(e: KeyboardEvent) {
      if (
        e.key.toLowerCase() !== 'k' ||
        !(e.ctrlKey || e.metaKey) ||
        e.altKey ||
        e.isComposing ||
        document.querySelector('[role=dialog],[role=listbox]:not(#quick-results)')
      )
        return
      e.preventDefault()
      input.current?.focus()
      input.current?.select()
      setOpen(true)
    }
    document.addEventListener('keydown', focusSearch)
    return () => document.removeEventListener('keydown', focusSearch)
  }, [])
  useEffect(() => {
    if (!show) return
    const controller = new AbortController()
    fetch('/suggestions.json?q=' + encodeURIComponent(term), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load suggestions')
        return response.json()
      })
      .then((rows) => {
        if (!controller.signal.aborted) setSuggestions({ term, rows })
      })
      .catch(() => {
        if (!controller.signal.aborted) setSuggestions({ term, rows: null })
      })
    return () => controller.abort()
  }, [show, term])
  function change(next: string) {
    setActive(-1)
    setOpen(true)
    if (archive) archive.onChange(next)
    else setDraft(next)
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    const request = event.nativeEvent as SubmitEvent & {
      agentInvoked?: boolean
      respondWith?: (response: Promise<unknown>) => void
    }
    if (request.agentInvoked && request.respondWith) {
      event.preventDefault()
      const q = String(new FormData(event.currentTarget).get('q') ?? '')
      if (archive) {
        request.respondWith(archive.matches(q))
      } else
        request.respondWith(
          fetch('/.well-known/search?q=' + encodeURIComponent(q)).then((r) => r.text())
        )
      return
    }
    event.preventDefault()
    if (!term) return
    if (archive) archive.onSubmit()
    else {
      setOpen(false)
      go(selected ? resourcePath(selected) : '/resources?q=' + encodeURIComponent(term))
    }
  }
  return (
    <>
      {!archive?.saved && (
        <CatalogReview
          key={archive?.base}
          collection={archive?.base ?? '/'}
          price={archive?.price ?? 'all'}
        />
      )}
      <form
        className="search flex items-center [background:var(--slate-2)] [border:1px_solid_var(--slate-6)] h-[40px] p-[0_12px] gap-[10px]
        rounded-[9px] flex-1 min-w-0 max-w-[530px] text-(--soft) relative focus-within:[outline:2px_solid_var(--accent)]
        focus-within:outline-offset-[3px] [&_input]:text-(--slate-12) [&_input]:w-full [&_input]:min-w-0 [&_input]:[outline:none]
        [&_input::placeholder]:text-(--soft) [&_button]:min-w-[28px] [&_button]:h-[32px]
        [&_input::-webkit-search-cancel-button]:hidden max-700:max-w-none max-700:[&_input]:text-[16px]"
        role="search"
        action={archive?.base ?? '/resources'}
        method="get"
        onSubmit={submit}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            archive?.onBlur()
            setOpen(false)
            setActive(-1)
          }
        }}
        {...(!archive?.saved
          ? {
              toolname: 'search_resources',
              toolautosubmit: '',
              tooldescription: archive
                ? 'Search the open collection by keyword and return JSON with resources and total.'
                : 'Search the full catalog by keyword and return Markdown links.'
            }
          : {})}
      >
        <Search />
        <input
          type="search"
          name="q"
          ref={input}
          autoComplete="off"
          enterKeyHint="search"
          spellCheck={false}
          aria-keyshortcuts="Control+k Meta+k"
          {...{ toolparamdescription: 'A keyword, topic, or platform name' }}
          aria-label={'Search ' + (archive?.title ?? 'all resources')}
          placeholder={
            archive && (archive.saved || archive.base !== '/resources')
              ? 'Search ' + archive.title + '…'
              : 'Search resources…'
          }
          {...(!archive
            ? {
                role: 'combobox',
                'aria-autocomplete': 'list' as const,
                'aria-expanded': show,
                'aria-controls': show ? 'quick-results' : undefined,
                'aria-activedescendant': selected ? 'quick-' + active : undefined
              }
            : {})}
          value={value}
          onChange={(e) => change(limitQuery(e.target.value))}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape') {
              e.preventDefault()
              if (show) {
                setOpen(false)
                setActive(-1)
              } else if (value) change('')
              else input.current?.blur()
            } else if (term && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
              if (archive) {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  archive.onSubmit()
                }
              } else {
                e.preventDefault()
                setOpen(true)
                const next =
                  e.key === 'ArrowDown'
                    ? (active + 1) % (options.length + 1)
                    : active < 0
                      ? options.length - 1
                      : active - 1
                setActive(next === options.length ? -1 : next)
                document.getElementById('quick-' + next)?.scrollIntoView({ block: 'nearest' })
              }
            }
          }}
        />
        {open && !value && <Pins close={() => setOpen(false)} />}
        {value ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              change('')
              input.current?.focus()
            }}
          >
            <X />
          </button>
        ) : (
          <span
            className="search-shortcut inline-flex flex-none gap-[3px] [&_kbd]:grid [&_kbd]:min-w-[19px] [&_kbd]:h-[20px]
            [&_kbd]:place-items-center [&_kbd]:p-[0_4px] [&_kbd]:[border:1px_solid_var(--slate-6)] [&_kbd]:rounded-[5px]
            [&_kbd]:[background:var(--slate-3)] [&_kbd]:text-(--slate-11)
            [&_kbd]:[font:550_11px/1_var(--inter),system-ui,sans-serif] max-700:hidden"
            aria-hidden="true"
          >
            <kbd>{modifier}</kbd>
            <kbd>K</kbd>
          </span>
        )}
        {show && (
          <div
            className="quick-search [&_li]:flex [&_li]:items-center [&_li]:gap-[8px] [&_li]:justify-between [&_li]:p-[9px_12px]
            [&_li]:rounded-[7px] [&_li]:cursor-pointer [&_li]:text-(--slate-12) [&_li]:font-[550] [&_li]:wrap-anywhere [&_a]:flex
            [&_a]:items-center [&_a]:gap-[8px] [&_a]:text-(--accent) [&_a]:font-[550] [&_a]:text-[13px] [&_a]:min-h-[32px]
            [&_a]:justify-between [&_a]:p-[9px_12px] [&_a]:rounded-[7px] [&_svg]:w-[16px] [&_a:hover]:[text-decoration:underline]
            absolute z-1 top-[calc(100%+10px)] -left-px -right-px p-[6px] [border:1px_solid_var(--slate-6)] rounded-[12px]
            [background:var(--slate-2)] [box-shadow:0_16px_48px_#0008] max-h-[min(55dvh,420px)] overflow-y-auto
            overscroll-contain [&_p]:p-[10px_12px] [&_small]:block [&_small]:font-normal [&_small]:text-(--soft)
            [&_small]:text-[12px] [&_li:hover]:[background:var(--slate-4)] [&_li:hover]:text-(--accent)
            [&_li[aria-selected=true]]:[background:var(--slate-4)] [&_li[aria-selected=true]]:text-(--accent)
            [&_li>span:not(.initial)]:flex-1 [&_li_:is(.brand,.initial)]:text-[14px] [&_li_:is(.brand,.initial)]:size-[24px]"
          >
            {!current ? (
              <>
                <span
                  className="sr absolute p-0 -m-px overflow-hidden [clip-path:inset(50%)] whitespace-nowrap [border:0] size-px"
                  role="status"
                >
                  Searching…
                </span>
                <div aria-hidden="true">
                  {['64%', '53%', '71%'].map((width) => (
                    <div
                      className="skeleton-option [.quick-search_&]:flex [.quick-search_&]:items-center [.quick-search_&]:gap-[10px]
                      [.quick-search_&]:min-h-[43px] [.quick-search_&]:p-[9px_12px]"
                      key={width}
                    >
                      <Skeleton
                        className="skeleton-icon inline-[32px] block-[32px] flex-none rounded-[8px]
                        [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:inline-[22px]
                        [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:block-[22px] [.skeleton-option_&]:inline-[24px]
                        [.skeleton-option_&]:block-[24px] [.skeleton-option_&]:rounded-[6px]"
                      />
                      <Skeleton width={width} />
                    </div>
                  ))}
                </div>
              </>
            ) : !options.length ? (
              <p role="status">
                {current.rows === null ? 'Press Enter to search the archive.' : 'No quick matches'}
                {correction && (
                  <SiteLink href={'/resources?q=' + encodeURIComponent(correction)}>
                    Try {correction}
                  </SiteLink>
                )}
              </p>
            ) : null}
            <ul role="listbox" aria-label="Matching resources" id="quick-results">
              {options.map((r, i) => (
                <li
                  role="option"
                  key={r.slug}
                  id={'quick-' + i}
                  aria-selected={active === i}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setOpen(false)
                    go(resourcePath(r))
                  }}
                >
                  <Mark row={r} />
                  <span>
                    {r.name}
                    <small>{r.topic}</small>
                  </span>
                  <ArrowRight />
                </li>
              ))}
            </ul>
            <SiteLink
              href={'/resources?q=' + encodeURIComponent(term)}
              beforeNavigate={() => setOpen(false)}
            >
              Search all resources <ArrowRight />
            </SiteLink>
          </div>
        )}
      </form>
    </>
  )
}

'use client'

import { useState, useRef, useEffect, type FormEvent } from 'react'
import { ArrowRight, Search, X } from 'lucide-react'
import { maxQuery } from './search'
import { Mark } from './mark'
import { SiteLink, useSiteNavigation } from './navigation'
import { Skeleton } from './skeleton'
import { pageSize, resourcePath, type Entry } from './shared'

type ArchiveSearch = {
  title: string
  base: string
  saved?: boolean
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onBlur: () => void
  matches: (value: string) => Promise<Entry[]>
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
        archive.onChange(q)
        request.respondWith(
          archive
            .matches(q)
            .then((rows) => ({ total: rows.length, resources: rows.slice(0, pageSize) }))
        )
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
      go(selected ? resourcePath(selected) : '/?q=' + encodeURIComponent(term))
    }
  }
  return (
    <form
      className="search"
      role="search"
      action={archive?.base ?? '/'}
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
            tooldescription:
              'Search this computer science collection by keyword, topic or platform.'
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
        maxLength={maxQuery}
        spellCheck={false}
        aria-keyshortcuts="Control+k Meta+k"
        {...{ toolparamdescription: 'A keyword, topic, or platform name' }}
        aria-label={'Search ' + (archive?.title ?? 'all resources')}
        placeholder={
          archive && archive.base !== '/' ? 'Search ' + archive.title + '…' : 'Search resources…'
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
        onChange={(e) => change(e.target.value)}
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
        <span className="search-shortcut" aria-hidden="true">
          <kbd>{modifier}</kbd>
          <kbd>K</kbd>
        </span>
      )}
      {show && (
        <div className="quick-search">
          {!current ? (
            <>
              <span className="sr" role="status">
                Searching…
              </span>
              <div aria-hidden="true">
                {['64%', '53%', '71%'].map((width) => (
                  <div className="skeleton-option" key={width}>
                    <Skeleton className="skeleton-icon" />
                    <Skeleton width={width} />
                  </div>
                ))}
              </div>
            </>
          ) : !options.length ? (
            <p role="status">
              {current.rows === null ? 'Press Enter to search the archive.' : 'No quick matches'}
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
          <SiteLink href={'/?q=' + encodeURIComponent(term)} beforeNavigate={() => setOpen(false)}>
            Search all resources <ArrowRight />
          </SiteLink>
        </div>
      )}
    </form>
  )
}

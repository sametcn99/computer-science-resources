'use client'

import { useState, useRef, useEffect, type FormEvent } from 'react'
import { ArrowRight, Search, X } from 'lucide-react'
import { createSearchIndex, searchRows, maxQuery } from './search'
import { Mark } from './mark'
import { pageSize, resourcePath, type Entry, type Section } from './shared'

type ArchiveSearch = {
  title: string
  base: string
  saved?: boolean
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onBlur: () => void
  matches: (value: string) => Entry[]
}

export function SearchBox({ sections, archive }: { sections: Section[]; archive?: ArchiveSearch }) {
  const input = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [unavailable, setUnavailable] = useState(false)
  const [index, setIndex] = useState<ReturnType<typeof createSearchIndex>>()
  const [modifier, setModifier] = useState('Ctrl')
  const value = archive?.value ?? draft
  const term = value.trim()
  const show = !archive && open && !!term
  const options = show && index ? searchRows(index, term).slice(0, 5) : []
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
  // Detail pages load the catalog only on demand.
  useEffect(() => {
    if (!show || index) return
    setUnavailable(false)
    const controller = new AbortController()
    fetch('/search-index.json', { signal: controller.signal })
      .then((response) => response.json())
      .then((rows) => setIndex(createSearchIndex(rows, sections)))
      .catch(() => {
        if (!controller.signal.aborted) setUnavailable(true)
      })
    return () => controller.abort()
  }, [show, index, sections])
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
        const rows = archive.matches(q)
        request.respondWith(
          Promise.resolve({ total: rows.length, resources: rows.slice(0, pageSize) })
        )
      } else
        request.respondWith(
          fetch('/.well-known/search?q=' + encodeURIComponent(q)).then((r) => r.text())
        )
      return
    }
    if (archive || !term || selected) event.preventDefault()
    if (!term) return
    if (selected) location.assign(resourcePath(selected))
    else archive?.onSubmit()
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
          {!options.length && (
            <p role="status">
              {unavailable
                ? 'Press Enter to search the archive.'
                : index
                  ? 'No quick matches'
                  : 'Searching…'}
            </p>
          )}
          <ul role="listbox" aria-label="Matching resources" id="quick-results">
            {options.map((r, i) => (
              <li
                role="option"
                key={r.slug}
                id={'quick-' + i}
                aria-selected={active === i}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => location.assign(resourcePath(r))}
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
          <a href={'/?q=' + encodeURIComponent(term)}>
            Search all resources <ArrowRight />
          </a>
        </div>
      )}
    </form>
  )
}

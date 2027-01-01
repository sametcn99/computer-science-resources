'use client'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, ArrowUpRight, Command, Compass, Search, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { parseQuery, technologies, languages } from '../../../shared/discovery'
import { remember } from '../start/activity'
import { countAction, useDeviceOption, publicStart } from './device'
import { tools, aliases } from '../tools/registry'
import { Pins } from '../pins'
import { enabled } from './features'
import { useLibraryHydration } from './hydrate'
import { actionMatch } from './library'
import { type Launch, randomKey } from './launcher'
import { type Scope, SearchResults } from './results'
import { RandomPicker } from './random'
import { ToolResults } from './tool-results'

const examples = [
  'postgresql indexing type:benchmark',
  'redis distributed locks -site:dev.to',
  'go memory leak type:postmortem',
  'docker networking source:personal-blog',
  '"transactional outbox" language:typescript',
  'author:"Julia Evans" after:2026-12-01 before:2026-12-15',
  'tech:postgresql is:following is:unread',
  'is:independent site:jvns.ca',
  'is:saved "connection pool"'
]
const control =
  'rounded-lg px-3 max-440:px-1 max-440:text-[12px] min-h-10 shrink-0 text-sm font-medium text-(--soft) hover:bg-(--slate-4) aria-pressed:bg-(--mint-4) aria-pressed:text-(--mint-11)'
const row =
  'w-full justify-between gap-3 text-left px-3 py-2.5 rounded-xl text-sm hover:bg-(--slate-4) focus:bg-(--slate-4)'
type PanelScope = Scope | 'Tools'
const scopes: PanelScope[] = ['All', 'Resources', 'Articles', 'Tools', 'Library']
type Action = { name: string; href?: string; run?: () => void; hint?: string; aliases?: string }

export default function Panel({ launch, close }: { launch: Launch; close: () => void }) {
  useLibraryHydration()
  const masked = publicStart(useDeviceOption('hide-personal', '0', '1'))
  const initialMask = useRef(masked)
  useLayoutEffect(() => {
    if (initialMask.current !== masked) close()
  }, [masked, close])
  const counted = useRef(false)
  useLayoutEffect(() => {
    if (!counted.current && location.pathname === '/start' && !launch.random) {
      countAction('start_search_opened')
      counted.current = true
    }
  }, [launch.random])
  // A mobile keyboard can shrink and pan the visual viewport without changing dvh.
  const [bounds, setBounds] = useState<{ top: number; maxHeight: number }>()
  useLayoutEffect(() => {
    const viewport = window.visualViewport
    function update() {
      const height = viewport?.height ?? window.innerHeight
      const top = viewport?.offsetTop ?? 0
      setBounds(
        height < 520 || height < window.innerHeight - 1 || top > 0
          ? { top: top + 8, maxHeight: Math.max(0, height - 16) }
          : undefined
      )
    }
    update()
    viewport?.addEventListener('resize', update)
    viewport?.addEventListener('scroll', update)
    window.addEventListener('resize', update)
    return () => {
      viewport?.removeEventListener('resize', update)
      viewport?.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  const [scope, setScope] = useState<PanelScope>(launch.scope)
  const [draft, setDraft] = useState(launch.query)
  const [random, showRandom] = useState(launch.random)
  const compact = !!bounds && !random
  const scrollArea = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [plan, setPlan] = useState<ReturnType<typeof parseQuery>>()
  const actions = draft.startsWith('>')
  const privateOnly = scope === 'Library' || /(^|\s)is:saved(\s|$)/i.test(draft)
  const focus = () => input.current?.focus()
  function edit(value: string) {
    scrollArea.current?.scrollTo(0, 0)
    setDraft(value)
    setError('')
    setPlan(undefined)
  }
  function choose(next: PanelScope) {
    if (actions || (scope === 'Library' && next !== 'Library')) edit('')
    else {
      setPlan(undefined)
      setError('')
    }
    scrollArea.current?.scrollTo(0, 0)
    setScope(next)
    showRandom(false)
    focus()
  }
  function submit() {
    if (!draft.trim() || scope === 'Tools') return
    try {
      const result = parseQuery(
        scope === 'All' && enabled('tools') ? draft.replaceAll('↔', ' ') : draft
      )
      if (masked && (scope === 'Library' || result.saved || result.following || result.unread))
        throw new Error('Show personal items to search your library or use personal filters.')
      remember({ kind: 'search', name: draft.trim(), scope })
      setPlan(result)
      setError('')
    } catch (err) {
      setPlan(undefined)
      setError(err instanceof Error ? err.message : 'Check your query.')
    }
  }
  const choices: Action[] = [
    { name: 'Search across everything', run: () => choose('All') },
    ...(!masked ? [{ name: 'Search my library privately', run: () => choose('Library') }] : []),
    { name: 'Browse resources', href: '/resources' },
    { name: 'Open RSS reader', href: '/rss' },
    { name: 'Open my library', href: '/profile' },
    { name: 'Open saved articles', href: '/profile#posts' },
    { name: 'View personal notes', href: '/profile#notes' }
  ]
  if (enabled('start')) choices.push({ name: 'Open start page', href: '/start' })
  if (enabled('queue')) choices.push({ name: 'Open reading queue', href: '/profile#queue' })
  if (enabled('random'))
    choices.unshift({
      name: 'Discover a random article',
      run: () => showRandom(true),
      hint: randomKey() === 'off' ? undefined : 'Alt + ' + randomKey().toUpperCase()
    })
  if (actions && enabled('tools')) {
    choices.push({ name: 'Browse developer tools', href: '/tools' })
    for (const [key, name] of tools)
      choices.push({ name: 'Tool · ' + name, href: '/tools/' + key, aliases: aliases[key] })
  }
  const card = launch.target?.closest('.card,[data-command-target]')
  for (const [name, selector] of [
    ['Organize focused result', '.organize'],
    ['Save or unsave focused result', '.bookmark'],
    ['Toggle read status', '.rss-toggle'],
    ['Queue this article', '[data-queue]']
  ]) {
    const item = card
      ? [...card.querySelectorAll<HTMLButtonElement>(selector)].filter(
          (node) => node.closest('.card,[data-command-target]') === card
        )
      : undefined
    if (item?.length === 1 && !item[0].disabled)
      choices.unshift({
        name,
        run: () => {
          close()
          window.requestAnimationFrame(() => {
            if (item[0].isConnected) item[0].click()
          })
        }
      })
  }
  const filtered = !actions
    ? []
    : choices.filter((action) =>
        actionMatch(action.name + ' ' + (action.aliases ?? ''), draft.slice(1))
      )
  function keyboard(e: KeyboardEvent<HTMLElement>) {
    if (
      (e.target instanceof Element && e.target.closest('[role=dialog]') !== e.currentTarget) ||
      e.nativeEvent.isComposing ||
      e.defaultPrevented ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      random
    )
      return
    const options = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-choice]')]
    if (!options.length) return
    if (e.key === 'Enter' && e.target === input.current && (actions || plan || scope === 'Tools')) {
      e.preventDefault()
      if (!e.repeat) options[0].click()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const i = options.indexOf(document.activeElement as HTMLElement)
      const index =
        i < 0
          ? e.key === 'ArrowDown'
            ? 0
            : options.length - 1
          : (i + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
      options[index].focus()
    }
  }
  return (
    <Dialog.Root
      open
      onOpenChange={(value) => {
        if (!value) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 bg-black/65 backdrop-blur-[3px]" />
        <Dialog.Content
          style={bounds}
          onKeyDown={keyboard}
          onOpenAutoFocus={(e) => {
            if (input.current) {
              e.preventDefault()
              focus()
              input.current.select()
            }
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            // Radix fires this after unmount. A fast keyboard user may have
            // already moved to a result, another dialog or the original search.
            if (launch.target?.isConnected && document.activeElement === document.body)
              launch.target.focus({ preventScroll: true })
          }}
          className="fixed top-[min(10vh,84px)] max-700:top-3 left-1/2 z-31 flex w-[min(680px,94vw)] -translate-x-1/2 flex-col overflow-hidden rounded-[20px] border border-solid border-(--slate-7) bg-(--slate-2) shadow-2xl max-h-[80dvh] max-700:max-h-[calc(100dvh-24px)]"
        >
          <div
            className={
              compact ? 'absolute top-3 right-2' : 'flex shrink-0 items-center gap-2 px-5 pt-4 pb-3'
            }
          >
            {compact ? null : random ? (
              <Compass className="text-(--accent)" />
            ) : (
              <Command className="text-(--accent)" />
            )}
            <Dialog.Title className={compact ? 'sr-only' : 'text-base font-semibold'}>
              {random ? 'Discover an article' : 'Search & commands'}
            </Dialog.Title>
            <Dialog.Close
              className="size-9 rounded-lg ml-auto hover:bg-(--slate-4)"
              aria-label="Close panel"
            >
              <X />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            {random
              ? 'Pick an unread article.'
              : 'Search resources, RSS, private notes and saved posts. Type > to run a command.'}
            {!random && enabled('tools') && ' Search tools by name or keyword.'}
          </Dialog.Description>
          {random ? (
            <div className="overflow-auto px-5 pb-5">
              <RandomPicker masked={masked} />
            </div>
          ) : (
            <>
              <form
                className={
                  (compact ? 'mt-2 ml-2 mr-12' : 'mx-4') +
                  ' flex shrink-0 items-center gap-2 rounded-xl border border-solid border-(--slate-6) bg-(--slate-1) px-3 focus-within:border-(--mint-8)'
                }
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!actions && scope === 'Tools')
                    scrollArea.current?.querySelector<HTMLAnchorElement>('a[data-choice]')?.click()
                  else if (!actions) submit()
                }}
              >
                <Search className="text-(--soft)" />
                <input
                  ref={input}
                  type="search"
                  autoComplete="off"
                  spellCheck={false}
                  aria-label="Search or enter a command"
                  placeholder={
                    scope === 'Tools' && !actions
                      ? 'Search tools by name or keyword…'
                      : scope === 'Library'
                        ? 'Search on this device…'
                        : 'Search or type > for actions…'
                  }
                  value={draft}
                  onChange={(e) => edit(e.target.value)}
                  className="min-w-0 flex-1 h-12 text-base max-700:text-[16px] outline-none! [&::-webkit-search-cancel-button]:hidden"
                />
                {!!draft && (
                  <button
                    type="button"
                    className="size-8 text-(--soft)"
                    aria-label="Clear query"
                    onClick={() => {
                      edit('')
                      focus()
                    }}
                  >
                    <X />
                  </button>
                )}
                {!actions && scope !== 'Tools' && (
                  <button
                    type="submit"
                    className="size-8 rounded-lg bg-(--mint-4) text-(--mint-11)"
                    aria-label="Run search"
                  >
                    <ArrowRight />
                  </button>
                )}
              </form>
              <div
                className={compact ? 'min-h-0 overflow-y-auto overscroll-contain' : 'contents'}
                ref={scrollArea}
              >
                <div className="flex flex-wrap px-4 max-440:px-2 gap-1 max-440:gap-0 mt-3 max-440:justify-between">
                  {scopes
                    .filter(
                      (s) => (!masked || s !== 'Library') && (s !== 'Tools' || enabled('tools'))
                    )
                    .map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={control}
                        aria-pressed={!actions && scope === s}
                        onClick={() => choose(s)}
                      >
                        {s}
                      </button>
                    ))}
                  <button
                    type="button"
                    className={control}
                    aria-pressed={actions}
                    onClick={() => {
                      edit('>')
                      focus()
                    }}
                  >
                    Actions
                  </button>
                </div>
                <div className="px-5 pt-2 pb-3 text-xs text-(--soft) [border-bottom:1px_solid_var(--line)]">
                  {actions
                    ? 'Use ↑ ↓ to choose, Enter to run and Esc to close.'
                    : scope === 'Tools'
                      ? 'Local · Use ↑ ↓ to choose a tool and Enter to open it.'
                      : privateOnly
                        ? 'Private · Only data stored in this browser.'
                        : 'Online · Enter submits public terms. Notes, read history and follows stay here.'}
                </div>
                <div
                  className={compact ? 'p-3' : 'min-h-0 overflow-y-auto overscroll-contain p-3'}
                  key={scope + draft}
                >
                  {!actions && scope === 'All' && enabled('tools') && draft.trim() && !error && (
                    <ToolResults draft={draft} close={close} showAll={() => choose('Tools')} />
                  )}
                  {actions ? (
                    <div>
                      {filtered.map((a) =>
                        a.href ? (
                          <a
                            key={a.name}
                            className={row}
                            data-choice=""
                            href={a.href}
                            onClick={close}
                          >
                            {a.name}
                            <ArrowUpRight className="text-(--soft)" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            data-choice=""
                            key={a.name}
                            className={row}
                            onClick={a.run}
                          >
                            {a.name}
                            <span className="ml-auto text-(--soft)">{a.hint}</span>
                          </button>
                        )
                      )}
                      {!filtered.length && (
                        <p role="status" className="p-3">
                          No matching commands.
                        </p>
                      )}
                    </div>
                  ) : scope === 'Tools' ? (
                    <ToolResults draft={draft} close={close} />
                  ) : error ? (
                    <p role="alert" className="text-(--amber-11) px-2 py-3 wrap-anywhere">
                      {error}
                    </p>
                  ) : plan ? (
                    <SearchResults masked={masked} plan={plan} scope={scope} close={close} />
                  ) : (
                    <>
                      {!masked && !draft && scope !== 'Library' && <Pins close={close} inline />}
                      <div className="flex items-center justify-between px-3 pb-2">
                        <b className="text-xs text-(--soft)">Try a search</b>
                        {enabled('random') && (
                          <button
                            className="gap-2 text-xs text-(--mint-11) min-h-9"
                            type="button"
                            onClick={() => showRandom(true)}
                          >
                            <Compass /> Surprise me
                          </button>
                        )}
                      </div>
                      {examples.slice(0, 5).map((example) => (
                        <button
                          className={row + ' font-mono! wrap-anywhere'}
                          type="button"
                          data-choice=""
                          key={example}
                          onClick={() => {
                            edit(example)
                            focus()
                          }}
                        >
                          {example}
                          <ArrowUpRight className="ml-auto size-4! text-(--soft)" />
                        </button>
                      ))}
                      <details className="p-3 text-sm wrap-anywhere text-(--soft) [&_p]:mt-3">
                        <summary className="text-(--mint-11) cursor-pointer">
                          Search syntax and limits
                        </summary>
                        <p>
                          Combine words and “quoted phrases” using straight quotes. Repeat a field
                          to accept any value. Excluded hosts always win. Use up to 200 characters
                          and 32 terms.
                        </p>
                        {examples.slice(5).map((example) => (
                          <button
                            type="button"
                            key={example}
                            className={row + ' font-mono!'}
                            onClick={() => {
                              edit(example)
                              focus()
                            }}
                          >
                            {example}
                          </button>
                        ))}
                        <p>
                          Use after: for an inclusive date and before: for an exclusive date in UTC.
                          Articles cover up to 20 dated posts per feed in 30 days. Saved links may
                          be older.
                        </p>
                        <p>
                          Search the credited byline with author:. Use type:benchmark or
                          type:postmortem for matching headlines. An independent site must be listed
                          as such in the catalog.
                        </p>
                        <p>Programming languages supported by language: {languages.join(', ')}.</p>
                        <p>
                          Technology filters also accept{' '}
                          {technologies.slice(languages.length).join(', ')}. Use quotes for
                          multiword values. Tags are estimates. Missing metadata can limit matches.
                        </p>
                        <p>
                          Advanced filters apply only to this panel. Feed views and Connections keep
                          their existing keyword rules.
                        </p>
                      </details>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

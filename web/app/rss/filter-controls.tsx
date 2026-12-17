import { Follow } from '../profile/follow'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowDownUp, Bookmark, Check, Plus, SlidersHorizontal, X } from 'lucide-react'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import {
  dateLabel,
  dateRanges,
  defaults,
  filterParams,
  maxFilterLength,
  maxSources,
  maxTopics,
  presets,
  toggle,
  toggleTopic,
  type FeedFilters,
  type Filters
} from './filters'
import { useReader } from './state'

const rssPanelInputClasses = `w-full min-w-0 min-h-[40px] p-[8px_10px] [border:1px_solid_var(--slate-7)] rounded-[8px] [background:var(--slate-1)]
    text-inherit [font:inherit]`
const rssControlClasses = `inline-flex items-center gap-[6px] p-[6px_10px] min-h-[34px] min-w-0 [border:1px_solid_var(--slate-6)] rounded-[8px]
    [background:var(--slate-2)] text-(--slate-12) text-[13px] wrap-anywhere [&_svg]:shrink-0 [&_svg]:size-[15px]
    [&:hover]:border-(--slate-8) [&:hover]:[background:var(--slate-4)]`
const rssPanelBodyClasses =
  'overflow-auto overscroll-contain grid [align-content:start] gap-[20px] p-[16px_18px]'
const rssChipsClasses = 'flex flex-wrap items-center gap-[6px] min-w-0'
const rssChipClasses = `min-h-[30px] inline-flex items-center gap-[6px] p-[6px_10px] min-w-0 [border:1px_solid_var(--slate-6)]
    [background:var(--slate-2)] text-(--slate-12) text-[13px] wrap-anywhere rounded-[999px] [&_svg]:shrink-0 [&_svg]:size-[15px]
    aria-pressed:border-(--mint-8) aria-pressed:[background:var(--mint-3)] aria-pressed:text-(--mint-12)
    [&:hover]:border-(--slate-8) [&:hover]:[background:var(--slate-4)]`
const rssPrimaryClasses = `min-h-[36px] p-[6px_12px] rounded-[8px] [background:var(--mint-9)] text-(--slate-1) font-[650] disabled:opacity-[0.55]
    disabled:cursor-default`
const rssViewListClasses = `[&_button[aria-pressed=true]]:border-(--mint-8) [&_button[aria-pressed=true]]:[background:var(--mint-3)]
    [&_button[aria-pressed=true]]:text-(--mint-12) [&_button:hover]:border-(--slate-8)
    [&_button:hover]:[background:var(--slate-4)] [&_button]:grid [&_button]:[justify-content:start] [&_button]:text-start
    [&_button]:wrap-anywhere [&_button]:[align-content:start] [&_button]:[border:1px_solid_var(--slate-6)]
    [&_button]:rounded-[8px] [&_button]:p-[7px_10px] [&_button]:min-w-0 [&_small]:text-(--soft) grid gap-[6px] p-0
    [list-style:none] [&_li]:grid [&_li]:grid-cols-[minmax(0,1fr)_auto] [&_li]:gap-[6px]`

type Props = {
  onSources: () => void
  sourcesReady: boolean
  sourceFailure: boolean
  retrySources: () => void
  filters: Filters
  topics: string[]
  sources: [string, string][]
  apply: (patch: Partial<Filters>) => void
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay
        className="rss-panel-overlay motion-safe:[&[data-state=open]]:animate-overlay-enter
          motion-safe:[&[data-state=closed]]:animate-overlay-exit fixed inset-0 z-20 [background:#0009]"
      />
      <Dialog.Content
        className="rss-panel motion-safe:[&[data-state=open]]:animate-panel-enter motion-safe:[&[data-state=closed]]:animate-panel-exit
          [&_button_svg]:shrink-0 [&_button_svg]:size-[15px] [&_fieldset]:min-inline-0 [&_fieldset]:m-0 [&_fieldset]:p-0
          [&_fieldset]:[border:0] [--panel-offset-x:100%] fixed z-21 inset-[0_0_0_auto] w-[min(100%,440px)] grid
          grid-rows-[auto_minmax(0,1fr)_auto] [border-left:1px_solid_var(--slate-6)] [background:var(--slate-2)]
          [&_legend]:m-[0_0_8px] [&_legend]:text-[14px] [&_legend]:font-[650] [&_h3]:m-[0_0_8px] [&_h3]:text-[14px]
          [&_h3]:font-[650] max-700:[--panel-offset-x:0] max-700:[--panel-offset-y:100%] max-700:inset-[auto_0_0]
          max-700:w-full max-700:max-h-mobile-dialog max-700:[border:1px_solid_var(--slate-6)]
          max-700:rounded-[14px_14px_0_0]"
        aria-describedby={undefined}
      >
        <div
          className="rss-panel-heading flex items-center justify-between gap-[10px] p-[14px_18px] [border-bottom:1px_solid_var(--slate-6)]
            [&_h2]:text-[18px] [&_button]:grid [&_button]:place-items-center [&_button]:size-[36px]"
        >
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close type="button" aria-label={'Close ' + title.toLowerCase()}>
            <X aria-hidden="true" />
          </Dialog.Close>
        </div>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  )
}

function displayHost(url: string) {
  return URL.canParse(url) ? new URL(url).hostname : url
}

const sourceLetters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ#']

function sourceInitial(name: string) {
  const initial = name.trim().normalize('NFKD').charAt(0).toUpperCase()
  return /^[A-Z]$/.test(initial) ? initial : '#'
}

function SourcePicker({
  sources,
  selected,
  onChange
}: {
  sources: Props['sources']
  selected: string[]
  onChange: (url: string) => void
}) {
  const [search, setSearch] = useState('')
  const headings = useRef(new Map<string, HTMLHeadingElement>())
  const { selection, groups } = useMemo(() => {
    const names = new Map(sources)
    const term = search.trim().toLowerCase()
    return {
      selection: selected.map((url) => [url, names.get(url) ?? displayHost(url)] as const),
      groups: Object.groupBy(
        sources.filter(
          ([url, name]) =>
            !selected.includes(url) &&
            (!term ||
              name.toLowerCase().includes(term) ||
              displayHost(url).toLowerCase().includes(term))
        ),
        ([, name]) => sourceInitial(name)
      )
    }
  }, [selected, search, sources])

  function sourceOption([url, name]: readonly [string, string]) {
    const checked = selected.includes(url)
    return (
      <div key={url} className="flex items-center gap-1">
        <label
          className="rss-source-option flex-1 min-w-0 [&:hover]:border-(--slate-8) [&:hover]:[background:var(--slate-4)] flex items-center gap-[10px]
              p-[7px_6px] [border:1px_solid_transparent] rounded-[7px] cursor-pointer [&_input]:shrink-0
              [&_input]:accent-(--mint-9) [&_input]:size-[16px] [&_span]:grid [&_span]:[justify-content:start]
              [&_span]:text-start [&_span]:wrap-anywhere [&_small]:text-(--soft)"
        >
          <input
            type="checkbox"
            checked={checked}
            disabled={!checked && selected.length >= maxSources}
            onChange={() => onChange(url)}
          />
          <span>
            <strong>{name}</strong>
            <small>{displayHost(url)}</small>
          </span>
        </label>
        <Follow compact name={name} url={url} />
      </div>
    )
  }

  return (
    <fieldset>
      <legend>Sources</legend>
      <input
        type="search"
        className={`rss-panel-input ${rssPanelInputClasses}`}
        aria-label="Search sources"
        placeholder="Search by name or domain"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {selection.map(sourceOption)}
      {Object.keys(groups).length > 0 ? (
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
          <div>
            {sourceLetters.map(
              (letter) =>
                groups[letter] && (
                  <section key={letter}>
                    <h3
                      tabIndex={-1}
                      ref={(node) => {
                        if (node) headings.current.set(letter, node)
                        else headings.current.delete(letter)
                      }}
                      className="scroll-mt-2 border-b border-(--line) px-1.5 py-1 text-(--accent)"
                    >
                      {letter}
                    </h3>
                    {groups[letter].map(sourceOption)}
                  </section>
                )
            )}
          </div>
          <nav
            aria-label="Source index"
            className="sticky top-0 grid grid-cols-2 max-h-[calc(100dvh-180px)] max-700:max-h-[calc(var(--spacing-mobile-dialog)-180px)] overflow-y-auto rounded-xl bg-(--slate-3) p-0.5 min-[701px]:[@media(min-height:840px)]:grid-cols-1"
          >
            {sourceLetters.map((letter) => (
              <button
                type="button"
                key={letter}
                disabled={!groups[letter]}
                className="size-6 rounded-md text-xs font-semibold text-(--accent) enabled:cursor-pointer enabled:hover:bg-(--mint-5) focus-visible:-outline-offset-2 disabled:text-(--soft) disabled:opacity-45"
                onClick={() => {
                  const heading = headings.current.get(letter)
                  heading?.scrollIntoView({ block: 'start' })
                  heading?.focus({ preventScroll: true })
                }}
              >
                {letter}
              </button>
            ))}
          </nav>
        </div>
      ) : (
        <p className="rss-hint text-(--soft)">No other sources match.</p>
      )}
      {selected.length === maxSources && (
        <p className="rss-hint text-(--soft)">You can select up to {maxSources} sources.</p>
      )}
    </fieldset>
  )
}

function subtopicGroups(topics: string[]) {
  return Object.entries(
    Object.groupBy(
      topics.filter((topic) => topic.includes(' / ')),
      (topic) => topic.split(' / ')[0]
    )
  )
}

function FilterPanel({
  sourcesReady,
  sourceFailure,
  retrySources,
  onSources,
  filters,
  topics,
  sources,
  apply
}: Props) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<FeedFilters>(filters)
  const filterCount = filters.topics.length + filters.sources.length + Number(!!filters.days)
  const overBudget = filterParams({ ...filters, ...draft }).toString().length > maxFilterLength
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next) {
          onSources()
          setDraft(filters)
        }
        setOpen(next)
      }}
    >
      <Dialog.Trigger type="button" className={`rss-control ${rssControlClasses}`}>
        <SlidersHorizontal aria-hidden="true" /> Filters
        {filterCount > 0 && ' (' + filterCount + ')'}
      </Dialog.Trigger>
      <Panel title="Filters">
        <div className={`rss-panel-body ${rssPanelBodyClasses}`}>
          <fieldset>
            <legend>Publisher topics</legend>
            <div className={`rss-chips ${rssChipsClasses}`}>
              <TopicChips
                topics={topics.filter((t) => !t.includes(' / '))}
                selected={draft.topics}
                onChange={(topic) =>
                  setDraft({ ...draft, topics: toggleTopic(draft.topics, topic) })
                }
              />
            </div>
          </fieldset>
          {subtopicGroups(topics).map(([parent, children]) => (
            <fieldset key={parent}>
              <legend>{parent}</legend>
              <div className={`rss-chips ${rssChipsClasses}`}>
                <TopicChips
                  topics={children ?? []}
                  selected={draft.topics}
                  onChange={(topic) =>
                    setDraft({ ...draft, topics: toggleTopic(draft.topics, topic) })
                  }
                />
              </div>
            </fieldset>
          ))}
          <fieldset>
            <legend>Published</legend>
            <div className={`rss-chips ${rssChipsClasses}`}>
              {dateRanges.map(([days, label]) => (
                <button
                  key={label}
                  type="button"
                  className={`rss-chip ${rssChipClasses}`}
                  aria-pressed={draft.days === days}
                  onClick={() => setDraft({ ...draft, days })}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          {!sourcesReady &&
            (sourceFailure ? (
              <button type="button" onClick={retrySources}>
                Retry publishers
              </button>
            ) : (
              <p role="status">Loading publishers…</p>
            ))}
          <SourcePicker
            sources={sources}
            selected={draft.sources}
            onChange={(url) =>
              setDraft((current) => ({ ...current, sources: toggle(current.sources, url) }))
            }
          />
        </div>
        <div
          className="rss-panel-actions flex items-center justify-between gap-[10px] p-[14px_18px] [border-top:1px_solid_var(--slate-6)]
            pb-[max(14px,env(safe-area-inset-bottom))]"
        >
          {overBudget && <p role="alert">Remove a source to shorten this filter.</p>}
          <button type="button" onClick={() => setDraft(defaults)}>
            Reset filters
          </button>
          <button
            type="button"
            className={`rss-primary ${rssPrimaryClasses}`}
            disabled={overBudget}
            onClick={() => {
              apply({ topics: draft.topics, sources: draft.sources, days: draft.days })
              setOpen(false)
            }}
          >
            Apply filters
          </button>
        </div>
      </Panel>
    </Dialog.Root>
  )
}

const viewGroups = Object.entries(
  Object.groupBy(presets, (view) => {
    const topics = view.filters.topics
    return topics.length === 1 && topics[0].includes(' / ')
      ? topics[0].split(' / ')[0]
      : 'Recommended'
  })
)

function ViewsPanel({ filters, sources, apply }: Pick<Props, 'filters' | 'sources' | 'apply'>) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const { savedViews, addView, removeView } = useReader()
  const alreadyUsed = savedViews.some(
    (view) => view.name.toLowerCase() === name.trim().toLowerCase()
  )
  const active = filterParams(filters).toString()
  const sourceNames = useMemo(() => new Map(sources), [sources])
  function activate(view: Filters) {
    apply(view)
    setOpen(false)
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next)
          setName(
            filters.sources.length === 1
              ? (
                  (sourceNames.get(filters.sources[0]) ?? displayHost(filters.sources[0])).slice(
                    0,
                    28
                  ) + (filters.days ? ' · ' + dateLabel(filters.days) : '')
                ).slice(0, 40)
              : ''
          )
        setOpen(next)
      }}
    >
      <Dialog.Trigger type="button" className={`rss-control ${rssControlClasses}`}>
        <Bookmark aria-hidden="true" /> Views
      </Dialog.Trigger>
      <Panel title="Feed views">
        <div className={`rss-panel-body ${rssPanelBodyClasses}`}>
          {viewGroups.map(([group, views]) => (
            <section key={group}>
              <h3>{group}</h3>
              <div
                className={`rss-view-list rss-recommended-views grid-cols-[repeat(auto-fit,minmax(min(100%,148px),1fr))] ${rssViewListClasses}`}
              >
                {views?.map((view) => (
                  <button
                    type="button"
                    key={view.id}
                    aria-pressed={active === filterParams(view.filters).toString()}
                    onClick={() => activate(view.filters)}
                  >
                    <strong>{view.name}</strong>
                    <small>
                      {[
                        view.filters.tab === 'Most Read'
                          ? 'Ranked by opens'
                          : view.filters.tab === 'All'
                            ? ''
                            : view.filters.tab,
                        ...view.filters.topics.filter((t) => !t.startsWith(group + ' / ')),
                        ...view.filters.sources.map(
                          (url) => sourceNames.get(url) ?? displayHost(url)
                        ),
                        view.filters.query && '“' + view.filters.query + '”',
                        view.filters.tab !== 'Most Read' && dateLabel(view.filters.days)
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </button>
                ))}
              </div>
            </section>
          ))}
          <section>
            <h3>Saved on this browser</h3>
            {savedViews.length ? (
              <ul className={`rss-view-list ${rssViewListClasses}`}>
                {savedViews.map((view) => (
                  <li key={view.id}>
                    <button
                      type="button"
                      aria-pressed={active === filterParams(view.filters).toString()}
                      onClick={() => activate(view.filters)}
                    >
                      {view.name}
                    </button>
                    <button
                      type="button"
                      aria-label={'Delete view ' + view.name}
                      onClick={() => removeView(view.id)}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rss-hint text-(--soft)">No saved views yet.</p>
            )}
          </section>
          <form
            className="rss-save-view [&_label]:m-[0_0_8px] [&_label]:text-[14px] [&_label]:font-[650] grid gap-[6px] p-0 [list-style:none]
              [&_button]:[justify-self:start]"
            onSubmit={(event) => {
              event.preventDefault()
              if (!name.trim() || alreadyUsed) return
              addView({ id: crypto.randomUUID(), name: name.trim(), filters })
              setName('')
            }}
          >
            <label htmlFor="rss-view-name">Save current view</label>
            <input
              id="rss-view-name"
              className={`rss-panel-input ${rssPanelInputClasses}`}
              placeholder="e.g. Weekend reading"
              value={name}
              maxLength={48}
              onChange={(event) => setName(event.target.value)}
            />
            {alreadyUsed && (
              <p className="rss-hint text-(--soft)">A view already uses that name.</p>
            )}
            <button
              type="submit"
              className={`rss-primary ${rssPrimaryClasses}`}
              disabled={!name.trim() || alreadyUsed}
            >
              Save view
            </button>
          </form>
        </div>
      </Panel>
    </Dialog.Root>
  )
}

function TopicChips({
  topics,
  selected,
  quick = false,
  onChange
}: {
  quick?: boolean
  topics: string[]
  selected: string[]
  onChange: (topic: string) => void
}) {
  return topics.map((topic) => {
    const active = selected.includes(topic)
    return (
      <button
        type="button"
        className={`rss-chip rss-topic-chip cursor-pointer disabled:cursor-default disabled:opacity-50 ${quick ? 'max-700:aria-[pressed=false]:hidden!' : ''} ${rssChipClasses}`}
        key={topic}
        disabled={
          !active && selected.length >= maxTopics && toggleTopic(selected, topic).length > maxTopics
        }
        aria-pressed={active}
        onClick={() => onChange(topic)}
      >
        {!quick &&
          topic.includes(' / ') &&
          (active ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />)}
        {topic.split(' / ').at(-1)}
        {quick && active && (
          <X
            className="rss-topic-remove hidden max-700:[.rss-filter-strip_&]:block"
            aria-hidden="true"
          />
        )}
      </button>
    )
  })
}

export function FeedControls(props: Props) {
  const { filters, apply } = props
  return (
    <>
      <FilterPanel {...props} />
      <ViewsPanel filters={filters} sources={props.sources} apply={apply} />
      {filters.tab === 'Most Read' ? (
        <select
          className="rounded-lg bg-(--slate-3) text-xs px-2 min-h-9"
          aria-label="Most read period"
          value={filters.window ?? '24h'}
          onChange={(e) => apply({ window: e.target.value === '7d' ? '7d' : '24h' })}
        >
          <option value="24h">Last 24 hours</option>
          <option value="7d">Last 7 days</option>
        </select>
      ) : (
        <button
          type="button"
          className={`rss-control ${rssControlClasses}`}
          aria-label="Sort posts"
          onClick={() => apply({ oldest: !filters.oldest })}
        >
          <ArrowDownUp aria-hidden="true" />
          {filters.oldest ? 'Oldest first' : 'Newest first'}
        </button>
      )}
    </>
  )
}

export function ActiveFilters({ filters, topics, sources, apply }: Props) {
  const labels = new Map(sources)
  const visibleTopics = [
    ...new Set([
      ...filters.topics.filter((topic) => !topic.includes(' / ') || !topics.includes(topic)),
      ...topics.filter((topic) => !topic.includes(' / '))
    ])
  ]
  const chips = filters.sources.map((url) => ({
    id: url,
    label: labels.get(url) ?? displayHost(url),
    remove: () => apply({ sources: toggle(filters.sources, url) })
  }))
  if (filters.days)
    chips.push({ id: 'days', label: dateLabel(filters.days), remove: () => apply({ days: '' }) })
  const hasFilters = filters.topics.length > 0 || chips.length > 0
  return (
    <fieldset
      className="rss-chips rss-filter-strip @container min-inline-0 m-[0_0_16px] p-0 [border:0]"
      aria-label="Feed filters"
    >
      <div className="flex items-center gap-1.5 overflow-x-auto overscroll-x-contain @max-[800px]:[&>button]:text-xs @max-[800px]:[&>button]:px-1.5 [scrollbar-width:thin] [&>button]:shrink-0 [&>button:focus-visible]:outline-offset-[-3px]">
        <TopicChips
          quick
          topics={visibleTopics}
          selected={filters.topics}
          onChange={(topic) => apply({ topics: toggleTopic(filters.topics, topic) })}
        />
        {chips.map(({ id, label, remove }) => (
          <button
            type="button"
            className={`rss-chip rss-applied border-(--mint-8) [background:var(--mint-3)] text-(--mint-12) ${rssChipClasses}`}
            key={id}
            aria-label={'Remove filter ' + label}
            onClick={remove}
          >
            {label} <X aria-hidden="true" />
          </button>
        ))}
        {hasFilters && (
          <button
            type="button"
            className="rss-clear text-(--accent) p-[4px_8px] text-[13px]"
            onClick={() => apply({ topics: [], sources: [], days: '' })}
          >
            Clear filters
          </button>
        )}
      </div>
      {subtopicGroups(topics).map(
        ([parent, children]) =>
          filters.topics.some((topic) => topic === parent || topic.startsWith(parent + ' / ')) && (
            <fieldset
              key={parent}
              aria-label={parent + ' subtopics'}
              className={`mt-2 min-inline-0 border-0 p-0 ${rssChipsClasses}`}
            >
              <span className="text-xs text-(--soft)">{parent}</span>
              <TopicChips
                topics={children ?? []}
                selected={filters.topics}
                onChange={(topic) => apply({ topics: toggleTopic(filters.topics, topic) })}
              />
            </fieldset>
          )
      )}
    </fieldset>
  )
}

import * as Dialog from '@radix-ui/react-dialog'
import { ArrowDownUp, Bookmark, SlidersHorizontal, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import {
  dateLabel,
  dateRanges,
  defaults,
  filterParams,
  maxFilterLength,
  maxSources,
  presets,
  toggle,
  type FeedFilters,
  type Filters
} from './filters'
import { useReader } from './state'

type Props = {
  filters: Filters
  topics: string[]
  sources: [string, string][]
  apply: (patch: Partial<Filters>) => void
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="rss-panel-overlay" />
      <Dialog.Content className="rss-panel" aria-describedby={undefined}>
        <div className="rss-panel-heading">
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

function FilterPanel({ filters, topics, sources, apply }: Props) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<FeedFilters>(filters)
  const [search, setSearch] = useState('')
  const [visible, setVisible] = useState(40)
  const names = new Map(open ? sources : [])
  const selection = draft.sources.map((url) => [url, names.get(url) ?? displayHost(url)] as const)
  const term = search.trim().toLowerCase()
  const matching = open
    ? sources.filter(
        ([url, name]) =>
          !draft.sources.includes(url) &&
          (!term ||
            name.toLowerCase().includes(term) ||
            displayHost(url).toLowerCase().includes(term))
      )
    : []
  const filterCount = filters.topics.length + filters.sources.length + Number(!!filters.days)
  const overBudget = filterParams({ ...filters, ...draft }).toString().length > maxFilterLength
  function sourceOption([url, name]: readonly [string, string], checked: boolean) {
    return (
      <label className="rss-source-option" key={url}>
        <input
          type="checkbox"
          checked={checked}
          disabled={!checked && draft.sources.length >= maxSources}
          onChange={() => setDraft({ ...draft, sources: toggle(draft.sources, url) })}
        />
        <span>
          <strong>{name}</strong>
          <small>{displayHost(url)}</small>
        </span>
      </label>
    )
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDraft(filters)
          setSearch('')
          setVisible(40)
        }
        setOpen(next)
      }}
    >
      <Dialog.Trigger type="button" className="rss-control">
        <SlidersHorizontal aria-hidden="true" /> Filters
        {filterCount > 0 && ' (' + filterCount + ')'}
      </Dialog.Trigger>
      <Panel title="Filters">
        <div className="rss-panel-body">
          <fieldset>
            <legend>Topics</legend>
            <TopicChips
              topics={topics}
              selected={draft.topics}
              onChange={(topic) => setDraft({ ...draft, topics: toggle(draft.topics, topic) })}
            />
          </fieldset>
          <fieldset>
            <legend>Published</legend>
            <div className="rss-chips">
              {dateRanges.map(([days, label]) => (
                <button
                  key={label}
                  type="button"
                  className="rss-chip"
                  aria-pressed={draft.days === days}
                  onClick={() => setDraft({ ...draft, days })}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Sources</legend>
            <input
              type="search"
              className="rss-panel-input"
              aria-label="Search sources"
              placeholder="Search by name or domain"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setVisible(40)
              }}
            />
            {[...selection, ...matching.slice(0, visible)].map((row) =>
              sourceOption(row, draft.sources.includes(row[0]))
            )}
            {!matching.length && <p className="rss-hint">No other sources match.</p>}
            {matching.length > 40 && (
              <p className="rss-hint">
                Showing 40 of {matching.length}. Search to narrow the list.
              </p>
            )}
            {draft.sources.length === maxSources && (
              <p className="rss-hint">You can select up to {maxSources} sources.</p>
            )}
          </fieldset>
        </div>
        <div className="rss-panel-actions">
          {overBudget && <p role="alert">Remove a source to shorten this filter.</p>}
          <button type="button" onClick={() => setDraft(defaults)}>
            Reset filters
          </button>
          <button
            type="button"
            className="rss-primary"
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

function ViewsPanel({ filters, apply }: Pick<Props, 'filters' | 'apply'>) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const { savedViews, addView, removeView } = useReader()
  const alreadyUsed = savedViews.some(
    (view) => view.name.toLowerCase() === name.trim().toLowerCase()
  )
  const active = filterParams(filters).toString()
  function activate(view: Filters) {
    apply(view)
    setOpen(false)
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setName('')
        setOpen(next)
      }}
    >
      <Dialog.Trigger type="button" className="rss-control">
        <Bookmark aria-hidden="true" /> Views
      </Dialog.Trigger>
      <Panel title="Feed views">
        <div className="rss-panel-body">
          <section>
            <h3>Recommended</h3>
            <div className="rss-view-list">
              {presets.map((view) => (
                <button
                  type="button"
                  key={view.id}
                  aria-pressed={active === filterParams(view.filters).toString()}
                  onClick={() => activate(view.filters)}
                >
                  <strong>{view.name}</strong>
                  <small>
                    {[view.filters.tab, ...view.filters.topics, dateLabel(view.filters.days)].join(
                      ' · '
                    )}
                  </small>
                </button>
              ))}
            </div>
          </section>
          <section>
            <h3>Saved on this browser</h3>
            {savedViews.length ? (
              <ul className="rss-view-list">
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
              <p className="rss-hint">No saved views yet.</p>
            )}
          </section>
          <form
            className="rss-save-view"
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
              className="rss-panel-input"
              placeholder="e.g. Weekend reading"
              value={name}
              maxLength={48}
              onChange={(event) => setName(event.target.value)}
            />
            {alreadyUsed && <p className="rss-hint">A view already uses that name.</p>}
            <button type="submit" className="rss-primary" disabled={!name.trim() || alreadyUsed}>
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
  onChange
}: {
  topics: string[]
  selected: string[]
  onChange: (topic: string) => void
}) {
  return (
    <div className="rss-chips">
      {topics.map((topic) => (
        <button
          type="button"
          className="rss-chip"
          key={topic}
          aria-pressed={selected.includes(topic)}
          onClick={() => onChange(topic)}
        >
          {topic}
        </button>
      ))}
    </div>
  )
}

export function FeedControls(props: Props) {
  const { filters, apply } = props
  return (
    <div className="rss-options">
      <FilterPanel {...props} />
      <ViewsPanel filters={filters} apply={apply} />
      <button
        type="button"
        className="rss-control"
        aria-label="Sort posts"
        onClick={() => apply({ oldest: !filters.oldest })}
      >
        <ArrowDownUp aria-hidden="true" />
        {filters.oldest ? 'Oldest first' : 'Newest first'}
      </button>
    </div>
  )
}

export function ActiveFilters({ filters, topics, sources, apply }: Props) {
  const labels = new Map(sources)
  const chips = [
    ...filters.topics.map((topic) => ({
      id: topic,
      label: topic,
      remove: () => apply({ topics: toggle(filters.topics, topic) })
    })),
    ...filters.sources.map((url) => ({
      id: url,
      label: labels.get(url) ?? displayHost(url),
      remove: () => apply({ sources: toggle(filters.sources, url) })
    }))
  ]
  if (filters.days)
    chips.push({ id: 'days', label: dateLabel(filters.days), remove: () => apply({ days: '' }) })
  return (
    <div className="rss-filter-strip">
      <nav aria-label="Quick topics" className="rss-quick-topics">
        <TopicChips
          topics={topics}
          selected={filters.topics}
          onChange={(topic) => apply({ topics: toggle(filters.topics, topic) })}
        />
      </nav>
      {!!chips.length && (
        <fieldset className="rss-chips" aria-label="Applied filters">
          {chips.map(({ id, label, remove }) => (
            <button
              type="button"
              className="rss-chip rss-applied"
              key={id}
              aria-label={'Remove filter ' + label}
              onClick={remove}
            >
              {label} <X aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            className="rss-clear"
            onClick={() => apply({ topics: [], sources: [], days: '' })}
          >
            Clear filters
          </button>
        </fieldset>
      )}
    </div>
  )
}

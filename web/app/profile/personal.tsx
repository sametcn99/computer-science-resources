import { useState } from 'react'
import {
  ArrowLeftRight,
  ChartNoAxesColumn,
  ChevronRight,
  Clock3,
  Link2,
  PencilLine,
  Plus,
  Trash2,
  X
} from 'lucide-react'
import { dimension } from '../../../shared/resource-facets'
import { useReader } from '../rss/state'
import { notify } from '../notice'
import { type Reference, link } from './local'
import { change, useProfile } from './state'
import { Panel } from './panel'
import { Organize } from './organize'

export const personal = {
  recent: 'Recently viewed',
  notes: 'Personal notes',
  links: 'Personal links',
  compare: 'Compare resources',
  activity: 'Reading activity'
}
type Section = keyof typeof personal
const icons = {
  recent: Clock3,
  notes: PencilLine,
  links: Link2,
  compare: ArrowLeftRight,
  activity: ChartNoAxesColumn
}
const stamp = (when: number) =>
  new Date(when).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })
const destination = (item: Reference) => (item.slug ? '/resource/' + item.slug : item.url)

export function PersonalLinks() {
  const p = useProfile((s) => s.prefs)
  const numbers = {
    recent: p.recent.length,
    links: p.custom.length,
    compare: p.compared.length,
    notes: Object.keys(p.notes).length,
    activity: useReader((s) => s.read.length)
  }
  return (
    <>
      {(Object.keys(personal) as Section[]).map((section) => {
        const Icon = icons[section]
        return (
          <a key={section} href={'#' + section} className="shortcut">
            <Icon />
            {personal[section]}
            <span>{numbers[section]}</span>
            <ChevronRight />
          </a>
        )
      })}
    </>
  )
}

function Comparison() {
  const p = useProfile((s) => s.prefs)
  return (
    <>
      <p className="hint">
        Choose up to four resources with Organize or Compare. Labels describe the catalog at the
        time of selection. Unknown fields have no recorded evidence.
      </p>
      <a href="/resources" className="pick">
        <Plus />
        Browse resources
      </a>
      {!!p.compared.length && (
        <div className="mt-4 overflow-x-auto rounded-xl border border-solid border-(--line)">
          <table className="w-full text-sm text-left border-collapse @max-[500px]:[&_td]:min-w-[95px] @max-[500px]:[&_td]:p-2 @max-[500px]:[&_th]:p-2 @max-[500px]:text-xs [&_td]:min-w-40 [&_td]:max-w-64 [&_td]:p-3 [&_th]:p-3 [&_th]:font-medium [&_tr:nth-child(even)]:bg-(--slate-3)">
            <caption className="sr-only">Side-by-side comparison of selected resources</caption>
            <thead>
              <tr>
                <th scope="col" className="text-(--soft)">
                  Resource
                </th>
                {p.compared.map((r) => (
                  <th scope="col" key={r.url}>
                    <div className="flex gap-2 justify-between items-center @max-[500px]:flex-col @max-[500px]:items-start @max-[500px]:gap-0">
                      <a className="text-(--accent) hover:underline" href={destination(r)}>
                        {r.name}
                      </a>
                      <button
                        type="button"
                        className="mini"
                        aria-label={'Remove ' + r.name + ' from comparison'}
                        onClick={() =>
                          change({ ...p, compared: p.compared.filter((x) => x.url !== r.url) })
                        }
                      >
                        <X />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                'Price',
                'Access',
                'Setup',
                'Level',
                'Format',
                'Duration',
                'Language',
                'Maintenance',
                'License',
                'Technology',
                'Last access check'
              ].map((field) => (
                <tr key={field}>
                  <th
                    scope="row"
                    className="sticky left-0 bg-(--slate-2) min-w-24 @max-[500px]:min-w-[70px] text-(--soft)"
                  >
                    {field}
                  </th>
                  {p.compared.map((r) => {
                    const value =
                      field === 'Price'
                        ? r.price
                        : field === 'Last access check'
                          ? r.checked
                          : dimension(r.labels, field)
                    return (
                      <td
                        key={r.url}
                        className={
                          !value || value === 'Unknown' ? 'text-(--soft)' : 'first-letter:uppercase'
                        }
                      >
                        {value || 'Unknown'}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

export function Activity() {
  const { readAt, read, saved } = useReader()
  const now = new Date()
  const days = Array.from(
    { length: 7 },
    (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i - 6)
  )
  const totals = days.map(
    (day, i) =>
      Object.values(readAt).filter(
        (t) => t >= day.getTime() && t < (days[i + 1]?.getTime() ?? now.getTime() + 1)
      ).length
  )
  const max = Math.max(...totals, 1)
  const marked = new Set(read)
  const unread = saved.filter((post) => !marked.has(post.url)).length
  const publishers = new Map<string, number>()
  for (const post of saved)
    if (marked.has(post.url))
      publishers.set(post.source.name, (publishers.get(post.source.name) ?? 0) + 1)
  return (
    <>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,144px),1fr))]">
        {[
          [read.length, 'Marked read'],
          [totals.reduce((a, b) => a + b, 0), 'Last seven days'],
          [unread, 'Saved and unread']
        ].map(([count, label]) => (
          <div key={label} className="rounded-xl p-4 bg-(--slate-3)">
            <b className="block text-2xl tabular-nums">{count}</b>
            <span className="text-xs text-(--soft)">{label}</span>
          </div>
        ))}
      </div>
      <figure
        className="grid grid-cols-7 gap-2 text-center m-0 mt-5 text-xs"
        aria-label="Read marks by day"
      >
        {days.map((d, i) => (
          <div key={d.getTime()} title={stamp(d.getTime())} className="grid gap-2">
            <span>{totals[i]}</span>
            <div className="mx-auto flex items-end rounded-md bg-(--slate-3) h-20 w-full max-w-12">
              <div
                className="w-full bg-(--accent) rounded-md"
                style={{ height: (100 * totals[i]) / max + '%' }}
              />
            </div>
            <span className="text-(--soft)">
              {d.toLocaleDateString('en', { weekday: 'short' })}
            </span>
          </div>
        ))}
      </figure>
      <p className="hint">
        Counts include bulk actions. Marking a post unread removes its mark. Older backups may have
        undated read marks.
      </p>
      {!!publishers.size && (
        <>
          <h3 className="font-semibold mt-4 mb-2">Read from your saved posts</h3>
          {[...publishers]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([name, n]) => (
              <div key={name} className="shortcut">
                {name}
                <span>{n}</span>
              </div>
            ))}
        </>
      )}
      <a className="pick" href="#posts">
        Go to saved posts <ChevronRight />
      </a>
    </>
  )
}

function LinkForm() {
  const prefs = useProfile((s) => s.prefs)
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [description, setDescription] = useState('')
  const [target, setTarget] = useState('')
  const [error, setError] = useState('')
  return (
    <form
      className="grid gap-3 mb-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (!link.safeParse(url.trim()).success || !/^https?:\/\//i.test(url.trim())) {
          setError('Enter a public HTTP or HTTPS address without credentials.')
          return
        }
        const address = new URL(url.trim()).href
        if (prefs.custom.some((item) => item.url === address)) {
          setError('That link is already in your library.')
          return
        }
        const item = {
          url: address,
          name: name.trim() || new URL(address).hostname,
          kind: 'link' as const
        }
        if (
          !change({
            ...prefs,
            custom: [{ ...item, description: description.trim(), at: Date.now() }, ...prefs.custom],
            collections: prefs.collections.map((c) =>
              c.name === target ? { ...c, urls: [...new Set([...c.urls, address])] } : c
            ),
            items: target ? { ...prefs.items, [address]: item } : prefs.items
          })
        ) {
          setError('Could not save this link. Check browser storage.')
          return
        }
        setName('')
        setUrl('')
        setDescription('')
        setTarget('')
        setError('')
        notify('Personal link saved', 'success')
      }}
    >
      <p className="hint">
        Keep a link outside the public catalog. Check the address for private tokens before saving.
      </p>
      <div className="flex flex-wrap gap-3">
        <input
          required
          aria-label="Link address"
          placeholder="https://example.org"
          className="min-w-0 flex-[2_1_220px]"
          type="url"
          maxLength={4096}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <input
          aria-label="Link title"
          placeholder="Title (optional)"
          className="min-w-0 flex-[1_1_150px]"
          maxLength={200}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <input
        aria-label="Link description"
        placeholder="Description (optional)"
        className="min-w-0 w-full"
        maxLength={2000}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <div className="tools">
        {!!prefs.collections.length && (
          <select
            className="min-w-0 max-w-full"
            aria-label="Save in collection"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          >
            <option value="">No collection</option>
            {prefs.collections.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
          </select>
        )}
        <button type="submit">
          <Plus />
          Save personal link
        </button>
      </div>
      {error && (
        <p className="text-(--amber-11)" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

export function Personal({
  section,
  entries
}: {
  section: Section
  entries: Map<string, Reference>
}) {
  const prefs = useProfile((s) => s.prefs)
  const [query, search] = useState('')
  const [limit, more] = useState(30)
  const history = section === 'recent'
  const notes = section === 'notes'
  const data = history
    ? prefs.recent.map((r) => ({ item: entries.get(r.url) ?? r, at: r.at, detail: r.topic }))
    : notes
      ? Object.entries(prefs.notes)
          .sort((a, b) => b[1].at - a[1].at)
          .map(([url, n]) => ({
            item: entries.get(url) ?? { name: n.name, url, kind: 'link' as const },
            at: n.at,
            detail: n.body
          }))
      : prefs.custom.map((r) => ({
          item: { url: r.url, name: r.name, kind: 'link' as const },
          at: r.at,
          detail: r.description
        }))
  const matches = data.filter(({ item, detail }) =>
    [item.name, item.url, detail].join(' ').toLowerCase().includes(query.toLowerCase().trim())
  )
  return (
    <Panel title={personal[section]} icon={icons[section]} tone="blue">
      {section === 'activity' ? (
        <Activity />
      ) : section === 'compare' ? (
        <Comparison />
      ) : (
        <>
          {section === 'links' && <LinkForm />}
          {history && (
            <div className="tools mb-3">
              <span className="text-(--soft) text-xs">
                Up to 50 resource pages in this browser.
              </span>
              <button type="button" onClick={() => change({ ...prefs, remember: !prefs.remember })}>
                {prefs.remember ? 'Pause history' : 'Resume history'}
              </button>
              {!!data.length && (
                <button
                  type="button"
                  onClick={() => {
                    const old = prefs.recent
                    if (change({ ...prefs, recent: [] }))
                      notify('Cleared resource history', () =>
                        change({ ...useProfile.getState().prefs, recent: old })
                      )
                  }}
                >
                  Clear history
                </button>
              )}
            </div>
          )}
          {!data.length ? (
            <p className="hint">
              {notes
                ? 'Use Organize on any resource or saved post to write a private note.'
                : history
                  ? 'Resource pages you open will appear here.'
                  : 'Your personal links will appear here.'}
            </p>
          ) : (
            <input
              type="search"
              className="w-full mb-3"
              aria-label={'Search ' + personal[section]}
              placeholder="Search by title, URL or text"
              value={query}
              onChange={(e) => {
                search(e.target.value)
                more(30)
              }}
            />
          )}
          {!!data.length && !matches.length && <p className="hint">No matches.</p>}
          {matches.slice(0, limit).map(({ item, detail, at }) => (
            <div className="item" key={item.url}>
              <div className="min-w-0 flex-1">
                <a
                  className="font-medium hover:text-(--accent)"
                  referrerPolicy="no-referrer"
                  href={destination(item)}
                >
                  {item.name}
                </a>
                <p className="text-(--soft) text-xs mt-1">
                  {new URL(item.url).hostname} · {stamp(at)}
                </p>
                {detail && <p className="whitespace-pre-wrap mt-2 text-sm">{detail}</p>}
              </div>
              <Organize item={item} />
              {!notes && (
                <button
                  type="button"
                  className="mini"
                  aria-label={'Remove ' + item.name}
                  onClick={() => {
                    const field = history ? 'recent' : 'custom'
                    const previous = prefs[field]
                    if (change({ ...prefs, [field]: previous.filter((r) => r.url !== item.url) }))
                      notify(
                        history
                          ? 'Removed from history'
                          : 'Removed personal link. Collections and notes are unchanged.',
                        () => {
                          const current = useProfile.getState().prefs
                          if (!current[field].some((r) => r.url === item.url))
                            change({
                              ...current,
                              [field]: [
                                ...current[field],
                                ...previous.filter((r) => r.url === item.url)
                              ]
                                .sort((a, b) => b.at - a.at)
                                .slice(0, history ? 50 : 15000)
                            })
                        }
                      )
                  }}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          ))}
          {matches.length > limit && (
            <button className="pick" type="button" onClick={() => more(limit + 30)}>
              Show more
            </button>
          )}
        </>
      )}
    </Panel>
  )
}

import { createRoot } from 'react-dom/client'
import { useState, useEffect } from 'react'
import { dailyTopic } from '../app/start/learning/topics'
import { tools, type Tool } from '../app/tools/registry'
import Workbench from '../app/tools/workbench'
import { box, chip, muted, heading } from '../app/start/ui'

declare const LEARNING: boolean
declare const TOOLS: boolean
declare const PERSONALIZATION: boolean
function get(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
function safe(url: unknown) {
  if (typeof url !== 'string' || !URL.canParse(url)) return false
  const parsed = new URL(url)
  return (
    (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
    !parsed.username &&
    !parsed.password
  )
}
function local() {
  try {
    if (!PERSONALIZATION || localStorage.getItem('csbuddy-hide-personal') === '1') return []
    const start = get('csbuddy-start-v1')
    const profile = get('csbuddy-profile-v1')
    const resources = get('cs-resources')?.state
    const posts = get('cs-resources-rss')?.state
    const rows = new Map<string, string>()
    const add = (url: unknown, name: unknown) => {
      if (typeof url === 'string' && safe(url) && typeof name === 'string') rows.set(url, name)
    }
    for (const row of start?.links ?? []) add(row.url, row.name)
    for (const row of profile?.queue ?? []) add(row.publisherUrl ?? row.url, row.title)
    for (const url of resources?.saved ?? [])
      add(url, resources?.snapshots?.[url]?.row?.name ?? url)
    for (const row of posts?.saved ?? []) add(row.publisherUrl ?? row.url, row.title)
    return [...rows]
  } catch {
    return []
  }
}
function Shell() {
  const [tool, choose] = useState<Tool>()
  const [query, search] = useState('')
  const [links, set] = useState(local)
  const [limit, show] = useState(12)
  const [online, update] = useState(navigator.onLine)
  const [offset, next] = useState(0)
  const d = new Date()
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
  const lesson = LEARNING ? dailyTopic(day + offset, []) : null
  useEffect(() => {
    const refresh = () => {
      update(navigator.onLine)
      set(local())
    }
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])
  return (
    <main className="w-[min(980px,92%)] mx-auto my-10 space-y-5">
      <h1 className="text-2xl font-semibold">CSBuddy · Offline Start</h1>
      <p className={muted}>
        RSS and publisher pages require a connection.{' '}
        {online ? 'You can try connecting again.' : 'You are offline.'}
      </p>
      <a className={chip} href="/start">
        Reconnect to Start
      </a>
      {TOOLS && (
        <section className={box}>
          <h2 className={heading}>Local tools</h2>
          <input
            type="search"
            autoComplete="off"
            value={query}
            onChange={(e) => search(e.target.value)}
            aria-label="Filter local tools"
            placeholder="Filter local tools"
            className="mt-3 px-3 h-11 rounded-md border border-(--slate-6) w-full"
          />
          <div className="mt-3 flex flex-wrap gap-2 max-h-52 overflow-y-auto p-1">
            {tools
              .filter((row) =>
                [...row.slice(0, 4), row[5]]
                  .join(' ')
                  .toLowerCase()
                  .includes(query.trim().toLowerCase())
              )
              .map(([id, name]) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={tool === id}
                  className={chip}
                  onClick={() => choose(tool === id ? undefined : id)}
                >
                  {name}
                </button>
              ))}
          </div>
        </section>
      )}
      {TOOLS && tool && (
        <>
          <h2 className={heading}>{tools.find((row) => row[0] === tool)?.[1]}</h2>
          <Workbench key={tool} id={tool} />
        </>
      )}
      {lesson && (
        <section className={box + ' space-y-3'}>
          <h2 className={heading}>{lesson.title}</h2>
          <p>{lesson.question}</p>
          <p>{lesson.intro}</p>
          <p className={muted}>{lesson.exercise}</p>
          <button className={chip} type="button" onClick={() => next(offset + 1)}>
            Another topic
          </button>
        </section>
      )}
      {links.length > 0 && (
        <section className={box + ' space-y-3'}>
          <h2 className={heading}>Your links · online destinations</h2>
          <div className="flex gap-2 flex-wrap">
            {links.slice(0, limit).map(([url, name]) => (
              <a
                key={url}
                className={chip + ' wrap-anywhere'}
                href={url}
                rel="noreferrer"
                target="_blank"
              >
                {name}
              </a>
            ))}
          </div>
          {links.length > limit && (
            <button className={chip} type="button" onClick={() => show(limit + 12)}>
              Show more
            </button>
          )}
        </section>
      )}
    </main>
  )
}
createRoot(document.getElementById('offline')!).render(<Shell />)

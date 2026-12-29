'use client'
import { CalendarDays, ArrowUpRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { enabled } from './features'
import { QueueButton, ReadingLink } from '../profile/queue'
import type { PublicationCalendar, RangeDay } from './calendar-data'

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const date = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC'
})
const label = ({ day, count }: RangeDay, today: boolean) =>
  date.format(new Date(day)) +
  ' UTC · ' +
  (count ? count + (count === 1 ? ' retained post' : ' retained posts') : 'No retained posts') +
  (today ? ' · partial day' : '')

export function PublisherCalendar({ publisher }: { publisher: string }) {
  if (!enabled('calendar')) return null
  return <Calendar key={publisher} publisher={publisher} />
}

function Calendar({ publisher }: { publisher: string }) {
  const [open, toggle] = useState(false)
  const [data, show] = useState<PublicationCalendar>()
  const [request, load] = useState<{ day?: string; version?: string }>({})
  const [failed, error] = useState(false)
  const [loading, busy] = useState(false)
  const controls = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const { signal } = controller
    const params = new URLSearchParams({ publisher })
    if (request.day) params.set('day', request.day)
    if (request.version) params.set('version', request.version)
    error(false)
    busy(true)
    void fetch('/discovery/calendar.json?' + params, { signal, credentials: 'omit' })
      .then(async (response) => {
        if (!response.ok) throw Error()
        const next: PublicationCalendar = await response.json()
        if (!signal.aborted) show(next)
      })
      .catch(() => {
        if (!signal.aborted) error(true)
      })
      .finally(() => {
        if (!signal.aborted) busy(false)
      })
    return () => controller.abort()
  }, [open, request, publisher])
  const days = data?.days ?? []
  const today = days.at(-1)?.day
  const shift = days.length ? (new Date(days[0].day).getUTCDay() + 6) % 7 : 0
  function choose(day: string) {
    load({ day, version: data?.version })
  }
  function back() {
    const day = data?.selected
    if (!day || !data) return
    controls.current?.querySelector<HTMLButtonElement>('[data-day="' + day + '"]')?.focus()
    show({ ...data, selected: undefined, rows: [] })
    load({})
  }
  return (
    <details
      className="publisher-calendar mb-4 rounded-2xl bg-(--slate-2) border border-solid border-(--line) px-4 text-sm"
      onToggle={(event) => toggle(event.currentTarget.open)}
    >
      <summary className="cursor-pointer py-3 font-medium">
        <CalendarDays className="inline-block align-middle mx-2 text-(--mint-11)" /> Publisher
        activity <span className="font-normal text-(--soft)">· 30 UTC days</span>
      </summary>
      {loading && (
        <p role="status" className="pb-3 text-(--soft)">
          Checking retained posts…
        </p>
      )}
      {failed && (
        <div role="alert" className="flex gap-3 pb-3">
          Calendar unavailable.{' '}
          <button className="underline" type="button" onClick={() => load({ ...request })}>
            Retry
          </button>
        </div>
      )}
      {data && !failed && (
        <div className="pb-4 grid gap-4 grid-cols-[minmax(0,430px)_minmax(0,1fr)] max-800:grid-cols-1">
          <div>
            <h3 className="text-base font-semibold wrap-anywhere mb-3">{data.name}</h3>
            <div className="grid grid-cols-7 gap-1 text-center" ref={controls}>
              {weekdays.map((day) => (
                <span key={day} className="text-xs text-(--soft) py-1">
                  {day}
                </span>
              ))}
              {!!shift && <span style={{ gridColumn: 'span ' + shift }} aria-hidden="true" />}
              {days.map((day) => (
                <button
                  key={day.day}
                  type="button"
                  data-day={day.day}
                  aria-pressed={data.selected === day.day}
                  aria-label={label(day, day.day === today)}
                  title={label(day, day.day === today)}
                  onClick={() => choose(day.day)}
                  data-filled={!!day.count}
                  className="flex-col relative min-h-12 rounded-lg bg-(--slate-3) hover:bg-(--slate-5) data-[filled=true]:bg-(--mint-4) data-[filled=true]:text-(--mint-11) aria-pressed:ring-2 aria-pressed:ring-(--mint-9)"
                >
                  <span className="text-[11px] text-(--soft)">
                    {day.day.slice(-2)}
                    {today === day.day ? '*' : ''}
                  </span>
                  <b className="tabular-nums text-sm">{day.count || '–'}</b>
                </button>
              ))}
            </div>
            <div className="mt-3 text-xs text-(--soft)">
              {days[0].day} to {today} · * Today is partial · – No retained posts
            </div>
            <label className="block mt-3">
              <span className="sr-only">Select a UTC day</span>
              <select
                className="block max-w-full w-full mt-1 rounded-lg bg-(--slate-3) p-2 min-h-10"
                value={data.selected ?? ''}
                onChange={(e) => (e.target.value ? choose(e.target.value) : back())}
              >
                <option value="">Select a UTC day</option>
                {days
                  .slice()
                  .reverse()
                  .map((day) => (
                    <option key={day.day} value={day.day}>
                      {label(day, day.day === today)}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <div className="min-w-0 grid content-start gap-3 text-(--soft)">
            {data.changed && (
              <p role="status" className="text-(--mint-11)">
                The feed or date range changed. Refreshed the calendar and results.
              </p>
            )}
            {data.missing && <p>No retained posts or active feed found for this publisher.</p>}
            {data.outage && (
              <p className="text-(--amber-11)">
                The latest feed refresh failed. Some posts may be missing.
              </p>
            )}
            {data.coverage.map((note) => (
              <p key={note}>{note}</p>
            ))}
            {data.checked && <p>Last checked {new Date(data.checked).toLocaleString()}</p>}
            <div aria-live="polite" aria-busy={loading}>
              {data.selected && (
                <>
                  <h3 className="font-semibold text-(--slate-12)">
                    {date.format(new Date(data.selected))} UTC ·{' '}
                    {data.rows.length
                      ? data.rows.length + (data.rows.length === 1 ? ' post' : ' posts')
                      : 'No retained posts'}
                  </h3>
                  <ul className="list-none">
                    {data.rows.map((post) => (
                      <li
                        key={post.url}
                        className="flex gap-2 items-center [border-bottom:1px_solid_var(--line)] py-2"
                        data-command-target=""
                      >
                        <ReadingLink
                          item={post}
                          className="min-w-0 flex-1 gap-2 wrap-anywhere text-(--slate-12) hover:text-(--mint-11)"
                        >
                          {post.title}
                          <ArrowUpRight />
                        </ReadingLink>
                        <QueueButton post={post} />
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="text-(--mint-11) min-h-10" onClick={back}>
                    Back to calendar
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </details>
  )
}

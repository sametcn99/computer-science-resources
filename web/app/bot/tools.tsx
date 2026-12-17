'use client'
import { useState } from 'react'
import { crawlerName } from '../../../shared/crawler'

const input = 'rounded-lg border border-(--line) bg-(--slate-2) px-3 py-2 text-inherit max-w-full'
export function Preferences() {
  const [rss, setRss] = useState(true)
  const [previews, setPreviews] = useState(true)
  const [excerpts, setExcerpts] = useState(true)
  const [delay, setDelay] = useState('2')
  const [message, setMessage] = useState('')
  const valid = /^\d{1,5}$/.test(delay) && Number(delay) >= 2 && Number(delay) <= 86400
  const text = [
    `User-agent: ${crawlerName}`,
    ...(!rss && !previews ? ['Disallow: /'] : []),
    ...(!rss ? ['CSBuddy-RSS: no'] : []),
    ...(!previews ? ['CSBuddy-Previews: no'] : []),
    ...(!excerpts ? ['CSBuddy-Excerpts: no'] : []),
    `Crawl-delay: ${Number(delay)}`
  ].join('\n')
  return (
    <fieldset
      className="mt-5 rounded-xl border border-(--line) p-5"
      onChange={() => setMessage('')}
    >
      <legend className="px-2 font-semibold">Build your robots.txt group</legend>
      {(
        [
          ['RSS, Atom & JSON Feed discovery and updates', rss, setRss],
          ['Page previews and icons', previews, setPreviews],
          ['Article excerpts', excerpts, setExcerpts]
        ] as const
      ).map(([label, enabled, set]) => (
        <label key={label} className="flex items-center gap-3 py-2">
          <input
            className="size-5"
            type="checkbox"
            checked={enabled}
            onChange={(e) => set(e.target.checked)}
          />
          {label}
        </label>
      ))}
      <label className="mt-3 flex flex-wrap items-center gap-3">
        Minimum seconds between requests
        <input
          className={input + ' w-28'}
          type="number"
          min="2"
          max="86400"
          value={delay}
          aria-invalid={!valid}
          onChange={(e) => setDelay(e.target.value)}
        />
      </label>
      {valid ? (
        <>
          <pre className="my-4 overflow-x-auto rounded-lg bg-(--slate-3) p-4">
            <code>{text}</code>
          </pre>
          <button
            type="button"
            className="rounded-lg bg-(--mint-3) px-4 py-2 font-semibold text-(--mint-11) hover:bg-(--mint-4)"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text)
                setMessage('Copied')
              } catch {
                setMessage('Select and copy the text above.')
              }
            }}
          >
            Copy rules
          </button>
          <span className="ml-3" role="status">
            {message}
          </span>
        </>
      ) : (
        <p role="alert">Enter a whole number from 2 to 86400.</p>
      )}
    </fieldset>
  )
}

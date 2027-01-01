import { useState } from 'react'
import { LibraryBig, Rss, SlidersHorizontal, EyeOff } from 'lucide-react'
import { reportLinks } from '../issue-links'
import { usePreferences } from '../store'
import { useReader } from '../rss/state'
import { change, useProfile } from './state'
import { toggle } from './local'
import { OfflineStatus, shortcuts } from './browser'
import { Snooze } from './subscriptions'
import { enabled } from '../discovery/features'
import { useDeviceOption, setOption, VisitSettings } from '../discovery/device'
import { topics } from './model'

export function Preferences() {
  const r = useReader(),
    l = usePreferences(),
    { prefs: p } = useProfile()
  const counts = useDeviceOption('discovery-counts') === '1'
  const shareTools = useDeviceOption('tool-counts', '1') === '1'
  const key = useDeviceOption('random-key', 'j')
  const hidden = useDeviceOption('hide-personal') === '1'
  const [phrase, setPhrase] = useState('')
  const fields = {
    bylines: 'Followed authors',
    quietBylines: 'Muted authors',
    muted: 'Muted publishers',
    domains: 'Muted domains',
    hidden: 'Hidden posts',
    words: 'Muted title phrases'
  }
  return (
    <div className="overview settings">
      <section className="shelf">
        <h2>
          <span className="tile">
            <LibraryBig />
          </span>
          Resources
        </h2>
        <OfflineStatus />
        <VisitSettings />
        <label>
          Share discovery action counts
          <input
            type="checkbox"
            checked={counts}
            onChange={(e) => setOption('discovery-counts', e.target.checked ? '1' : '0')}
          />
        </label>
        <p className="hint">
          Count Start visits and actions such as opening tools, lessons, search, shortcuts, trends
          or the queue, changing the layout, saving resources and copying the homepage URL. Also
          count public result opens, random article opens and queue completions. These events
          exclude inputs, queries and item details.
        </p>
        {enabled('tools') && (
          <>
            <label>
              Share anonymous tool usage
              <input
                type="checkbox"
                checked={shareTools}
                onChange={(e) => setOption('tool-counts', e.target.checked ? '1' : '0')}
              />
            </label>
            <p className="hint">
              Count the first successful result on each online tool page to help identify popular
              tools. Only the public tool ID and delivery metadata are sent. Do Not Track and Global
              Privacy Control override this setting.
            </p>
          </>
        )}
        {enabled('start') && (
          <label>
            Hide personal items on Start
            <input
              type="checkbox"
              checked={hidden}
              onChange={(e) => setOption('hide-personal', e.target.checked ? '1' : '0')}
            />
          </label>
        )}
        {enabled('random') && (
          <label>
            Random article shortcut
            <select value={key} onChange={(e) => setOption('random-key', e.target.value)}>
              <option value="j">Alt + J</option>
              <option value="y">Alt + Y</option>
              <option value="u">Alt + U</option>
              <option value="off">Off</option>
            </select>
          </label>
        )}
        <details className="mb-3">
          <summary>Keyboard shortcuts</summary>
          {shortcuts.map(([keys, text]) => (
            <div className="shortcut" key={keys}>
              <kbd>{keys}</kbd>
              <span>{text}</span>
            </div>
          ))}
        </details>
        <label>
          Remember recently viewed resources
          <input
            type="checkbox"
            checked={p.remember}
            onChange={(e) => change({ ...p, remember: e.target.checked })}
          />
        </label>
        <label>
          Card layout
          <select
            value={l.view}
            onChange={(e) => l.setView(e.target.value === 'list' ? 'list' : 'grid')}
          >
            <option value="grid">Grid</option>
            <option value="list">List</option>
          </select>
        </label>
        <label>
          Infinite scroll
          <input
            type="checkbox"
            checked={l.infinite}
            onChange={(e) => l.setInfinite(e.target.checked)}
          />
        </label>
        <label>
          Stack by source in Resources and RSS
          <input
            type="checkbox"
            checked={l.stacked}
            onChange={(e) => l.setStacked(e.target.checked)}
          />
        </label>
      </section>
      <section className="shelf peach">
        <h2>
          <span className="tile">
            <Rss />
          </span>
          RSS reader
        </h2>
        <label>
          Post layout
          <select value={r.view} onChange={(e) => r.setView(e.target.value as typeof r.view)}>
            <option value="grid">Grid</option>
            <option value="list">List</option>
            <option value="compact">Compact</option>
          </select>
        </label>
        <label>
          Infinite scroll
          <input
            type="checkbox"
            checked={r.infinite}
            onChange={(e) => r.setInfinite(e.target.checked)}
          />
        </label>
        <p className="hint">{r.read.length} marked read, including bulk actions.</p>
      </section>
      <section className="shelf lilac">
        <h2>
          <span className="tile">
            <SlidersHorizontal />
          </span>
          Following preferences
        </h2>
        <label>
          Preferred language
          <select value={p.language} onChange={(e) => change({ ...p, language: e.target.value })}>
            <option value="">All languages</option>
            {['English', 'Spanish', 'French', 'Portuguese', 'Turkish'].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label>
          Hide repeated titles
          <input
            type="checkbox"
            checked={p.duplicates}
            onChange={(e) => change({ ...p, duplicates: e.target.checked })}
          />
        </label>
        <p className="hint">
          Prioritize these subjects in This week. Language and subject labels are estimates. Unknown
          languages remain visible.
        </p>
        <div className="tools">
          {topics.map((t) => (
            <button
              type="button"
              key={t}
              aria-pressed={p.interests.includes(t)}
              onClick={() => change({ ...p, interests: toggle(p.interests, t) })}
            >
              {t}
            </button>
          ))}
        </div>
      </section>
      <section className="shelf blue">
        <h2>
          <span className="tile">
            <EyeOff />
          </span>
          Content controls
        </h2>
        <p className="hint">Hide posts containing a phrase in your Following feed.</p>
        <form
          className="tools"
          onSubmit={(e) => {
            e.preventDefault()
            const word = phrase.toLowerCase().trim()
            if (word && !p.words.includes(word)) {
              change({ ...p, words: [...p.words, word] })
              setPhrase('')
            }
          }}
        >
          <input
            placeholder="Title phrase"
            aria-label="Title phrase"
            value={phrase}
            maxLength={80}
            onChange={(e) => setPhrase(e.target.value)}
          />
          <button type="submit" disabled={!phrase.trim()}>
            Mute
          </button>
        </form>
        {Object.entries(p.snoozed)
          .filter(([, until]) => until > Date.now())
          .map(([url, until]) => (
            <div className="shortcut" key={url}>
              <span>
                {url} · Snoozed until {new Date(until).toLocaleDateString()}
              </span>
              <Snooze url={url} name={url} />
            </div>
          ))}
        {(Object.keys(fields) as (keyof typeof fields)[]).map(
          (k) =>
            p[k].length > 0 && (
              <details key={k}>
                <summary>
                  {fields[k]} ({p[k].length})
                </summary>
                {p[k].map((v) => (
                  <div className="shortcut" key={v}>
                    <span>{v}</span>
                    <button type="button" onClick={() => change({ ...p, [k]: toggle(p[k], v) })}>
                      {k === 'bylines' ? 'Unfollow' : 'Restore'}
                    </button>
                  </div>
                ))}
              </details>
            )
        )}
      </section>
      <a
        className="text-xs text-(--accent) hover:underline"
        href={reportLinks.profile}
        target="_blank"
        rel="noreferrer"
      >
        Report a profile problem ↗
      </a>
    </div>
  )
}

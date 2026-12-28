import { useState, useRef, useEffect, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import { Notifications, copyText } from '../web/app/notice'
import { Editor } from '../web/app/rss/connection-editor'
import { defaults } from '../web/app/rss/filters'
import { decodeRecipe, encodeRecipe } from '../shared/connection-transfer'
import type { Config } from '../shared/connections'
import { platformTopics, type Post } from '../shared/rss/posts'

type Item = { id: string; config: Config; status: string; feedToken?: string }
function App() {
  const [access, set] = useState('')
  const [data, show] = useState<{ items: Item[]; posts: Post[]; syncMessage: string }>()
  const [error, warn] = useState('')
  const [draft, edit] = useState<Item | null>()
  const [recipe, copy] = useState<Config>()
  const [busy, wait] = useState(false)
  const changes = useRef<() => boolean>(null)
  const call = useCallback(
    async (action: string, id?: string, body?: unknown, signal?: AbortSignal) => {
      const r = await fetch('/local', {
        method: 'POST',
        signal,
        headers: { authorization: 'Bearer ' + access, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, id, body })
      })
      if (!r.ok)
        throw Error(
          (await r.json().catch(() => ({}))).error || 'Check the access file and try again.'
        )
      return r.json()
    },
    [access]
  )
  const loadRanking = useCallback(
    (period: '24h' | '7d', signal: AbortSignal) => call('ranking', undefined, { period }, signal),
    [call]
  )
  async function run(action = 'list', id?: string, body?: unknown) {
    wait(true)
    warn('')
    try {
      if (action !== 'list') {
        await call(action, id, body)
        edit(undefined)
        if (action === 'stop') {
          set('')
          show(undefined)
          return
        }
      }
      show(await call('list'))
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    if (!data) return
    const t = setTimeout(() => void run(), 30000)
    return () => clearTimeout(t)
  })
  const sources = [...new Map(data?.posts.map((p) => [p.source.url, p.source.name])).entries()]
  return (
    <main className="mx-auto max-w-2xl p-5 grid gap-5">
      <header className="flex justify-between items-center">
        <strong>CSBuddy · Private</strong>
        {data && (
          <button
            type="button"
            onClick={() => {
              edit(undefined)
              copy(undefined)
              show(undefined)
              set('')
            }}
          >
            Lock
          </button>
        )}
      </header>
      {error && <p role="alert">{error}</p>}
      {!data ? (
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            void run()
          }}
        >
          <h1>Unlock this device</h1>
          <label>
            Local session code
            <input
              type="password"
              autoComplete="off"
              value={access}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <small>
            Use the access file in your Private data directory. Keep the recovery key offline.
          </small>
          <button className="primary" type="submit">
            Unlock
          </button>
        </form>
      ) : (
        <fieldset disabled={busy} className="grid gap-4 min-w-0">
          <small>{data.syncMessage}</small>
          {draft !== undefined ? (
            <Editor
              ref={changes}
              filters={defaults}
              posts={data.posts}
              loadRanking={loadRanking}
              sources={sources}
              topics={[
                ...new Set([
                  ...data.posts.map((p) => p.source.topic),
                  ...platformTopics.map(({ name }) => name)
                ])
              ]}
              onSources={() => {}}
              demo={false}
              existing={draft?.config}
              duplicate={recipe}
              save={(c) => void run('', draft?.id, c)}
              cancel={() => {
                if (!changes.current?.() || confirm('Discard changes?')) edit(undefined)
              }}
            />
          ) : (
            <>
              <h1>My connections</h1>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    copy(undefined)
                    edit(null)
                  }}
                >
                  New connection
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      copy(
                        decodeRecipe(encodeURIComponent(prompt('Paste reviewed recipe JSON') ?? ''))
                      )
                      edit(null)
                    } catch {
                      warn('Invalid recipe')
                    }
                  }}
                >
                  Import recipe
                </button>
              </div>
              {data.items.map((item) => {
                const { id, config, status } = item
                return (
                  <article className="grid gap-3 p-4 rounded-xl" key={id}>
                    <strong>{config.name}</strong>
                    <small>
                      {config.feedOnly ? 'Personal feed' : config.provider} · {status}
                      {config.mostRead &&
                        ' · Most Read ' + config.mostRead + ' · Top ' + config.limit}
                    </small>
                    <div className="flex gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          copy(undefined)
                          edit(item)
                        }}
                      >
                        Edit
                      </button>
                      {status === 'pending' ? (
                        <button
                          type="button"
                          onClick={() =>
                            void run('verify', id, { code: prompt('Verification code') })
                          }
                        >
                          Verify
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void run(status === 'active' ? 'pause' : 'resume', id)}
                          >
                            {status === 'active' ? 'Pause' : 'Resume'}
                          </button>
                          {!config.feedOnly && (
                            <button type="button" onClick={() => void run('test', id)}>
                              Test
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm('Issue a new feed URL and invalidate existing links?'))
                                void run('rotate-feed', id)
                            }}
                          >
                            Rotate feed
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Delete connection and history?')) void run('delete', id)
                        }}
                      >
                        Delete
                      </button>
                    </div>
                    {item.feedToken &&
                      ['xml', 'atom', 'json'].map((ext) => (
                        <button
                          type="button"
                          key={ext}
                          onClick={() =>
                            copyText(
                              'http://127.0.0.1:4326/feeds/' + item.feedToken + '.' + ext,
                              ext.toUpperCase() + ' URL copied'
                            )
                          }
                        >
                          Copy {ext} URL
                        </button>
                      ))}
                    <details>
                      <summary>Move settings to Hosted</summary>
                      <p>
                        Review filters and sources before sharing. Enter fresh credentials on
                        CSBuddy.
                      </p>
                      <textarea
                        aria-label="Recipe"
                        readOnly
                        value={decodeURIComponent(encodeRecipe(config))}
                      />
                    </details>
                  </article>
                )
              })}
              <button type="button" onClick={() => void run('stop')}>
                Lock and stop deliveries
              </button>
            </>
          )}
        </fieldset>
      )}
    </main>
  )
}
createRoot(document.getElementById('app')!).render(
  <>
    <Notifications />
    <App />
  </>
)

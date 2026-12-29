import { feature } from '../metrics/client'
import { ArrowDownUp, Bookmark, Download, FileUp, History, Plus, Rss, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { reportLinks } from '../issue-links'
import { Transfer } from '../transfer'
import { Panel } from './panel'
import { type Settings, download, opml, subscriptions } from './local'
import {
  BackupError,
  contents,
  downloadable,
  maxBytes,
  readBackup,
  type Library,
  type OldRevision,
  type Revision,
  version
} from './backup'
import { capture, prepare, restore, type Before } from './restore'
import {
  deleteVersion,
  keepVersions,
  listVersions,
  saveVersion,
  type StoredFile,
  type LocalVersion
} from './versions'
import type { Writer } from './model'

type Preview = { before: Before; data: Library; label: string }
function exportFile(file: StoredFile) {
  if (file.format === 'csbuddy-damaged')
    return download(
      JSON.stringify(file),
      'csbuddy-damaged-' + file.exportedAt.replaceAll(':', '-') + '.json'
    )
  const stamp = file.exportedAt.replaceAll(':', '-')
  const output = downloadable(file)
  download(JSON.stringify(output), 'csbuddy-library-v' + output.version + '-' + stamp + '.json')
}

function summary(data: Library) {
  return [
    data.resources.length + ' favorites',
    data.reader.saved.length + ' posts',
    data.reader.read.length + ' read',
    data.settings.queue.length + ' queued',
    data.settings.follows.length + ' publishers',
    data.settings.bylines.length + ' authors',
    data.settings.collections.length + ' collections',
    data.pins.length + ' pins',
    Object.keys(data.settings.notes).length + ' notes',
    data.settings.custom.length + ' personal links',
    data.settings.recent.length + ' recent resources',
    data.settings.compared.length + ' comparisons',
    data.reader.savedViews.length + ' RSS views'
  ].join(' · ')
}

export function Portable({ writers, prefs }: { writers: Writer[]; prefs: Settings }) {
  const [versions, setVersions] = useState<LocalVersion[]>([])
  const [unavailable, setUnavailable] = useState(false)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<Preview>()
  const [busy, setBusy] = useState(false)
  const [remove, setRemove] = useState<number>()
  const cancel = useRef<HTMLButtonElement>(null)
  const follows = new Set(prefs.follows)
  const feeds = writers.filter((w) => follows.has(w.url) && w.feed)
  const refresh = useCallback(async () => {
    try {
      setVersions(await listVersions())
      setUnavailable(false)
    } catch {
      setUnavailable(true)
    }
  }, [])
  useEffect(() => {
    void refresh()
  }, [refresh])
  useEffect(() => {
    if (pending && !busy) cancel.current?.focus()
  }, [pending, busy])
  async function run(job: () => Promise<void>, fallback: string) {
    if (busy) return
    setBusy(true)
    setPending(undefined)
    setMessage('')
    setRemove(undefined)
    try {
      await job()
    } catch (e) {
      setMessage(e instanceof BackupError ? e.message : fallback)
    } finally {
      await refresh()
      setBusy(false)
    }
  }
  function save(localOnly: boolean) {
    void run(async () => {
      const file = capture()
      if (!localOnly) {
        exportFile(file)
        feature('profile_export')
      }
      try {
        await saveVersion(file, localOnly ? 'Manual' : 'Export')
        setMessage(
          localOnly
            ? 'Version saved in this browser.'
            : 'Backup created. A local version was saved.'
        )
      } catch {
        setMessage(
          localOnly
            ? 'Could not save a local version. Check storage.'
            : 'Download started. No local copy could be saved.'
        )
      }
    }, 'Could not validate the current library. No file created.')
  }
  function preview(file: File | Revision | OldRevision) {
    void run(async () => {
      if (file instanceof File && file.size > maxBytes)
        throw new BackupError('Backup exceeds 20 MB.')
      const raw = file instanceof File ? await file.text() : JSON.stringify(file)
      const before = prepare()
      const current = before.file.format === 'csbuddy-damaged' ? undefined : contents(before.file)
      if (raw.trimStart().startsWith('<')) {
        if (!current)
          throw new BackupError(
            'Recover your library with a complete backup before importing subscriptions.'
          )
        if (!writers.length)
          throw new BackupError('Publisher list unavailable. Retry after it loads.')
        const { urls, unknown, duplicates } = subscriptions(raw, writers)
        if (!urls.length) throw new BackupError('No supported subscriptions found.')
        const follows = [...new Set([...current.settings.follows, ...urls])]
        setPending({
          before,
          data: { ...current, settings: { ...current.settings, follows } },
          label:
            'Merge OPML · ' +
            (follows.length - current.settings.follows.length) +
            ' new subscriptions · ' +
            unknown +
            ' unsupported · ' +
            (duplicates + urls.length - (follows.length - current.settings.follows.length)) +
            ' already followed or repeated.'
        })
        return
      }
      const result = readBackup(raw, current)
      const label =
        result.version === 1
          ? 'Merge v1 bookmarks. Existing data stays.'
          : result.version === 2
            ? 'Replace library from v2. ' +
              (result.keptHistory
                ? 'Existing read history stays.'
                : 'Read history will be replaced.')
            : 'Replace library from v' +
              result.version +
              ' · ' +
              new Date(result.exportedAt).toLocaleString() +
              ' · Checksum verified.'
      setPending({
        before,
        data: result.data,
        label:
          label +
          (result.version < version && current ? ' Your existing reading queue stays.' : '') +
          (result.version === 2 || result.version === 3
            ? ' Missing newer settings, notes and activity will reset to defaults.'
            : '')
      })
    }, 'Invalid file. Check the format, links and required fields. Nothing was imported.')
  }
  function confirm() {
    if (!pending) return
    void run(async () => {
      await restore(pending.data, pending.before)
      feature('profile_import')
      setMessage('Import complete.')
    }, 'Could not complete import. Check storage and Local versions.')
  }

  return (
    <div className="backup">
      <Panel title="Import & export" icon={ArrowDownUp}>
        <div className="portable">
          <h3>Full library · JSON v{version}</h3>
          <p>
            All favorites, saved posts, reading queue, read history, collections, follows, filters,
            pins, views and display settings, including personal links, notes, comparisons, snoozes
            and recent activity. Keep this file private. Connection keys have a separate recovery
            file.
          </p>
          <div className="tools">
            <button type="button" disabled={busy} onClick={() => save(false)}>
              <Download /> Export library
            </button>
            <button
              type="button"
              disabled={busy || !feeds.length}
              onClick={() => {
                download(opml(feeds), 'csbuddy.opml')
                feature('opml_export')
              }}
            >
              <Rss /> Export OPML ({feeds.length} of {prefs.follows.length})
            </button>
          </div>
          <h3>Restore a file</h3>
          <p>
            Review changes before importing. A local copy is saved before each restore. Files omit
            publisher-restricted excerpts.
          </p>
          <label className="file-picker">
            <FileUp /> JSON v1–v5 or OPML · up to 20 MB
            <input
              type="file"
              accept=".json,.opml,.xml"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) preview(file)
                e.target.value = ''
              }}
            />
          </label>
          <a
            className="text-xs text-(--accent) hover:underline"
            href={reportLinks.backup}
            target="_blank"
            rel="noreferrer"
          >
            Report a backup or recovery problem ↗
          </a>
          <p role="status">{busy ? 'Checking local data…' : message}</p>
          {pending && !busy && (
            <div className="bg-(--slate-1) rounded-[12px] p-[16px]">
              <strong>{pending.label}</strong>
              {pending.before.file.format === 'csbuddy-damaged' && (
                <div
                  role="alert"
                  className="mt-3 rounded-xl border border-solid border-(--amber-7) bg-(--amber-2) p-3 text-sm text-(--amber-11)"
                >
                  Local records are unreadable. Recovery replaces all three stores. A raw copy will
                  be kept under Local versions for manual repair. This copy may contain private
                  data.
                  <button
                    type="button"
                    className="block underline mt-2"
                    onClick={() => exportFile(pending.before.file)}
                  >
                    Download damaged records
                  </button>
                </div>
              )}
              <p>After import · {summary(pending.data)}</p>
              <div className="tools">
                <button type="button" onClick={confirm}>
                  {pending.before.file.format === 'csbuddy-damaged'
                    ? 'Confirm recovery'
                    : 'Confirm import'}
                </button>
                <button
                  type="button"
                  ref={cancel}
                  onClick={() => {
                    setPending(undefined)
                    setMessage('Cancelled.')
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </Panel>
      <div className="grid gap-[16px] min-w-0">
        <Panel title="Local versions" icon={History} tone="lilac">
          <p className="hint">
            This browser keeps the last {keepVersions} copies, including read history. Clearing site
            data removes them.
          </p>
          <div className="tools">
            <button type="button" disabled={busy} onClick={() => save(true)}>
              <Plus />
              Save version
            </button>
          </div>
          {unavailable && <p role="alert">Local versions unavailable. Check browser storage.</p>}
          {versions.map(({ id, file, reason }) => (
            <div key={id} className="py-[12px] [border-top:1px_solid_var(--line)]">
              <strong className="text-[13px]">
                #{id} · {reason} ·{' '}
                {file.format === 'csbuddy-damaged' ? 'Damaged records' : 'v' + file.version}
              </strong>
              <div className="text-[12px] text-(--soft)">
                {new Date(file.exportedAt).toLocaleString()}
              </div>
              <div className="tools">
                {remove === id ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await deleteVersion(id)
                          setMessage('Version deleted.')
                        }, 'Could not delete version.')
                      }
                    >
                      Confirm deletion
                    </button>
                    <button type="button" onClick={() => setRemove(undefined)}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    {file.format !== 'csbuddy-damaged' && (
                      <button type="button" disabled={busy} onClick={() => preview(file)}>
                        Restore
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={'Download version ' + id}
                      title="Download version"
                      onClick={() =>
                        void run(
                          async () => exportFile(file),
                          'Could not verify this local version.'
                        )
                      }
                    >
                      <Download />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={'Delete version ' + id}
                      title="Delete version"
                      onClick={() => setRemove(id)}
                    >
                      <Trash2 />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </Panel>
        <Panel title="Bookmarks only" icon={Bookmark} tone="peach">
          <p className="hint">
            Merge v1 bookmarks or download favorites and saved posts as JSON or Markdown.
          </p>
          <Transfer onMerged={refresh} />
        </Panel>
      </div>
    </div>
  )
}

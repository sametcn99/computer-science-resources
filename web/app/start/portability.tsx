import { useState } from 'react'
import { download } from '../profile/local'
import { exportStart, parts, previewStart, type Parts } from './transfer'
import { type Preferences, readStart, toggleChoice, updateStart } from './preferences'
import { action, chip, muted, field } from './ui'
import Offline from './offline'
import { enabled } from '../discovery/features'
export default function Portability({ prefs }: { prefs: Preferences }) {
  const [selected, select] = useState<Parts[]>(['layout'])
  const [message, say] = useState('')
  const [merge, setMerge] = useState(true)
  const [plan, show] = useState<{
    preview: ReturnType<typeof previewStart>
    current: Preferences
  }>()
  return (
    <div className="grid gap-3">
      <h3 className="font-semibold">Start configuration</h3>
      <p className={muted}>
        Choose what to include. Shortcuts may contain private URLs. Keep the file safe. History,
        permissions, tracking choices and your library stay separate.
      </p>
      <div className="flex flex-wrap gap-2">
        {parts.map((key) => (
          <button
            type="button"
            className={chip}
            key={key}
            aria-pressed={selected.includes(key)}
            onClick={() => select(toggleChoice(selected, key))}
          >
            {key}
          </button>
        ))}
      </div>
      <button
        type="button"
        className={chip}
        disabled={!selected.length}
        onClick={() => download(exportStart(prefs, selected), 'csbuddy-start.json')}
      >
        Export selected settings
      </button>
      <h3 className="mt-5 font-semibold">Import a Start file</h3>
      <select
        className={field}
        aria-label="Import mode"
        value={merge ? 'merge' : 'replace'}
        onChange={(e) => {
          setMerge(e.target.value === 'merge')
          show(undefined)
          say('')
        }}
      >
        <option value="merge">Merge lists, keep existing duplicates</option>
        <option value="replace">Replace included sections</option>
      </select>
      <input
        key={String(merge)}
        className={field}
        type="file"
        accept=".json"
        aria-label="Choose Start file"
        onChange={async (e) => {
          const input = e.currentTarget
          const file = input.files?.[0]
          show(undefined)
          say('')
          if (!file) return
          try {
            if (file.size > 1_000_000) throw Error()
            const valid = new Set<string>()
            if (enabled('learning')) {
              const content = await import('./learning/content')
              for (const key of ['topics', 'challenges', 'papers', 'quizzes'] as const)
                for (const { id } of content.collection[key]) valid.add(key + '/' + id)
            }
            const preview = previewStart(await file.text(), prefs, merge, valid)
            if (input.isConnected && input.files?.[0] === file) show({ preview, current: prefs })
          } catch {
            say('This file is invalid, incompatible or exceeds the limits. Nothing changed.')
          }
        }}
      />
      {plan && (
        <div className="grid gap-2">
          <p>Preview · {plan.preview.keys.join(', ')}</p>
          {plan.preview.keys.includes('layout') && (
            <p className={muted}>The imported layout will replace your current layout.</p>
          )}
          {plan.preview.patch.links && (
            <p className={muted + ' wrap-anywhere'}>
              {plan.preview.patch.links.length} links after import. Shared URLs ·{' '}
              {plan.preview.conflicts.join(', ') || 'none'}.
            </p>
          )}
          {plan.preview.overlap.length > 0 && (
            <details>
              <summary className="cursor-pointer">
                {plan.preview.overlap.length} shared learning records ·{' '}
                {merge ? 'keep local results' : 'use file results'}
              </summary>
              <p className={muted + ' wrap-anywhere max-h-36 overflow-auto'}>
                {plan.preview.overlap.join(', ')}
              </p>
            </details>
          )}
          {plan.preview.patch.progress && (
            <p className={muted}>
              Only the latest 365 quiz results and 365 challenge records are retained.
            </p>
          )}
          <details>
            <summary className="cursor-pointer">Review proposed values</summary>
            <pre className="text-xs whitespace-pre-wrap wrap-anywhere max-h-48 overflow-auto">
              {JSON.stringify(plan.preview.patch, null, 2)}
            </pre>
          </details>
          <button
            type="button"
            className={action}
            onClick={() => {
              if (readStart().value !== plan.current)
                say('Settings changed. Choose the file again.')
              else if (updateStart(plan.preview.patch, true)) say('Start settings imported.')
              else say('Could not save the import. Nothing changed.')
              show(undefined)
            }}
          >
            Apply import
          </button>
        </div>
      )}
      <p role="status" className={muted}>
        {message}
      </p>
      {enabled('offline-start') && <Offline />}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { chip, muted } from '../../start/ui'
import { Pick, Row } from './controls'
import type { Editor } from './session'

type Change = { start: number; end: number; replacement: string }
// Keep full quoted strings together and use source offsets, so unchecked edits
// always preserve their exact original bytes, including whitespace and escapes.
function tokens(s: string) {
  return Array.from(
    s.matchAll(
      /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[{}[\],:]|\s+|[^{}[\],:'"\s]+|['"]/gu
    ),
    (m) => ({ at: m.index, value: m[0] })
  )
}
export function repairChanges(source: string, target: string): Change[] | undefined {
  if (source === target) return []
  if (source.length + target.length > 60000) return
  const a = tokens(source),
    b = tokens(target)
  const cols = b.length + 1,
    count = (a.length + 1) * cols
  if (count > 1_500_000) return
  const scores = new Uint16Array(count)
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) {
      const n = i * cols + j
      scores[n] =
        a[i].value === b[j].value
          ? scores[n + cols + 1] + 1
          : Math.max(scores[n + cols], scores[n + 1])
    }
  const changes: Change[] = []
  let i = 0,
    j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i].value === b[j].value) {
      i++
      j++
      continue
    }
    const start = a[i]?.at ?? source.length,
      before = b[j]?.at ?? target.length
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i].value === b[j].value) break
      if (
        i < a.length &&
        (j === b.length || scores[(i + 1) * cols + j] >= scores[i * cols + j + 1])
      )
        i++
      else j++
    }
    changes.push({
      start,
      end: a[i]?.at ?? source.length,
      replacement: target.slice(before, b[j]?.at ?? target.length)
    })
    if (changes.length > 200) return
  }
  return changes
}
export function repairSelection(text: string, changes: Change[], skip: Set<number>) {
  let result = '',
    at = 0
  for (const [i, c] of changes.entries()) {
    if (skip.has(i)) continue
    result += text.slice(at, c.start) + c.replacement
    at = c.end
  }
  return result + text.slice(at)
}
const snippet = (s: string) => (s ? JSON.stringify(s.length > 90 ? s.slice(0, 90) + '…' : s) : '∅')
export function Repairs({ e, value }: { e: Editor; value: string }) {
  const [skipped, skip] = useState(new Set<number>())
  const changes = useMemo(() => repairChanges(e.text, value), [e.text, value])
  if (!changes)
    return (
      <p className={muted}>
        Full repair below. For individual edits, review a shorter section with fewer changes.
      </p>
    )
  if (!changes.length) return <p className={muted}>No repairs needed.</p>
  const next = repairSelection(e.text, changes, skipped)
  let valid = true
  try {
    JSON.parse(next)
  } catch {
    valid = false
  }
  return (
    <section aria-label="Review repairs" className="grid gap-2 min-w-0">
      <Row>
        <strong>
          Review repairs · {changes.length - skipped.size} / {changes.length}
        </strong>
        <Pick onClick={() => skip(new Set())}>Include all</Pick>
        <Pick onClick={() => skip(new Set(changes.map((_, i) => i)))}>Exclude all</Pick>
      </Row>
      <div className="max-h-56 overflow-auto grid gap-1">
        {changes.map((c, i) => (
          <div
            key={c.start}
            className="flex items-start gap-2 p-2 bg-(--slate-3) rounded-lg text-xs"
          >
            <Pick onClick={() => e.select(c.start, c.end)}>At {c.start + 1}</Pick>
            <label className="font-mono wrap-anywhere min-w-0 py-1">
              <input
                type="checkbox"
                aria-label={'Include repair ' + (i + 1)}
                checked={!skipped.has(i)}
                onChange={(ev) => {
                  const v = new Set(skipped)
                  if (ev.target.checked) v.delete(i)
                  else v.add(i)
                  skip(v)
                }}
              />{' '}
              <span className="text-(--amber-11)">{snippet(e.text.slice(c.start, c.end))}</span> →{' '}
              <span className="text-(--mint-11)">{snippet(c.replacement)}</span>
            </label>
          </div>
        ))}
      </div>
      <p className={muted} role="status">
        {valid
          ? 'Selected changes produce valid JSON.'
          : 'The selection still needs editing to become valid JSON.'}
      </p>
      <pre
        data-repair-selection=""
        className="max-h-36 overflow-auto text-xs whitespace-pre-wrap wrap-anywhere"
      >
        {next}
      </pre>
      <Row>
        <button
          className={chip}
          type="button"
          disabled={skipped.size === changes.length}
          onClick={() => e.edit({ text: next })}
        >
          Apply selected repairs
        </button>
      </Row>
      <p className={muted}>
        Applying changes updates the source. You can undo this edit. Copy and download use the
        complete proposal.
      </p>
    </section>
  )
}

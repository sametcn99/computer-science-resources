import { useMemo, useState } from 'react'
import Papa from 'papaparse'
import { muted, field } from '../../start/ui'
import { choices } from './choices'
import { config } from '../config'
import { workerFor } from '../registry'
import type { Editor } from './session'
import { Grid, Lines, Pick, Row, Toggle, Range } from './controls'
import { jsonScan, readGrid, rowOf } from './inspect'

function Tree({ e }: { e: Editor }) {
  const { id, other, text, mode } = e
  const [find, search] = useState('')
  const scan = useMemo(() => jsonScan(text), [text])
  const { nodes, error, fix } = scan
  if (error) {
    if (
      ['json-lines', 'ndjson-group', 'json-array-lines', 'jq'].includes(id) &&
      text.includes('\n')
    ) {
      const bad = text
        .split('\n')
        .map((s, i) => {
          try {
            if (s.trim()) JSON.parse(s)
            return -1
          } catch {
            return i
          }
        })
        .filter((n) => n >= 0)
      return (
        <>
          <p>
            {bad.length
              ? bad.length + ' invalid lines'
              : 'Valid JSON Lines · ' + text.split('\n').length + ' lines'}
          </p>
          <Row>
            {!bad.length &&
              id === 'ndjson-group' &&
              [
                ...new Set(
                  text
                    .split('\n')
                    .slice(0, 100)
                    .filter((s) => s.trim())
                    .flatMap((s) => Object.keys(JSON.parse(s) ?? {}))
                )
              ]
                .slice(0, 32)
                .map((k) => (
                  <Pick key={k} active={other === k} onClick={() => e.edit({ other: k })}>
                    {k}
                  </Pick>
                ))}
            {bad.slice(0, 12).map((n) => (
              <Pick key={n} onClick={() => e.select(...rowOf(text, n))}>
                Line {n + 1}
              </Pick>
            ))}
          </Row>
        </>
      )
    }
    if (id === 'json-string' && mode === 'Escape')
      return (
        <>
          <code className="wrap-anywhere">{JSON.stringify(text.slice(0, 150))}</code>
          <Pick onClick={() => e.edit({ text: JSON.stringify(text), mode: 'Unescape' })}>
            Inspect escaped copy
          </Pick>
        </>
      )
    if (id === 'json-repair')
      return (
        <>
          <Pick onClick={() => e.select(scan.at ?? 0)}>{error}</Pick>
          <p>Run to preview repairs without modifying the source.</p>
          {fix && <Pick onClick={() => e.edit({ text: fix })}>Remove trailing comma</Pick>}
        </>
      )
    return (
      <>
        <Row>
          <Pick onClick={() => e.select(scan.at ?? 0)}>{error}</Pick>
        </Row>
        {fix && (
          <div className="grid gap-2">
            <code className="wrap-anywhere">
              {fix.slice(Math.max(0, (scan.at ?? 0) - 42), (scan.at ?? 0) + 20)}
            </code>
            <Pick onClick={() => e.edit({ text: fix })}>Remove trailing comma</Pick>
          </div>
        )}
      </>
    )
  }
  const matches = nodes.filter(
    (n) =>
      (!find || n.path.toLowerCase().includes(find.toLowerCase()) || n.kind === find) &&
      (id !== 'json-paths' ||
        !e.options.kind ||
        e.options.kind === 'All' ||
        e.options.kind === n.kind)
  )
  const root = nodes[0]?.kind
  const fields = new Set(
    nodes.filter((n) => n.depth === (root === 'array' ? 2 : 1)).map((n) => n.label)
  )
  const expr = (name: string) => {
    const key = JSON.stringify(name),
      path = '[' + key + ']'
    switch (id) {
      case 'jq':
        return root === 'array' ? 'map(.' + path + ')' : '.' + path
      case 'json-path':
        return (root === 'array' ? '$[*]' : '$') + path
      case 'jmespath':
        return (root === 'array' ? '[*].' : '') + key
      case 'json-order':
        return [...new Set([...other.split('\n').filter(Boolean), name])].join('\n')
      case 'json-pick':
        return [...new Set([...other.split(',').filter(Boolean), name])].join(',')
      case 'json-rename':
        return JSON.stringify({ [name]: name + 'New' })
      case 'json-filter':
        return (
          name +
          '=' +
          JSON.stringify(
            (root === 'array' ? JSON.parse(text)[0] : JSON.parse(text))?.[name] ?? null
          )
        )
      default:
        return name
    }
  }
  const columns = [
    'json-pick',
    'json-group',
    'json-order',
    'json-index',
    'json-filter',
    'json-rename',
    'json-pluck',
    'jq',
    'ndjson-group',
    'json-path',
    'jmespath'
  ]
  const dupes = nodes.filter((n) => n.duplicate)
  const summary = [...(scan.distribution ?? [])].map(([k, v]) => k + ' ' + v).join(' · ')
  let deleted: string[] = []
  if (id === 'json-merge')
    try {
      deleted = Object.entries(JSON.parse(other))
        .filter(([, v]) => v === null)
        .map(([k]) => k)
    } catch {}
  return (
    <>
      <p>
        {summary} · depth {scan.max}
        {nodes.length === 2500 || Number(scan.max) > 64 ? ' · partial preview' : ''}
      </p>
      {!!dupes.length && (
        <>
          <p className="text-(--amber-11)">Repeated keys. Select each occurrence to inspect it.</p>
          <Row>
            {dupes.slice(0, 12).map((n) => (
              <Pick key={n.start} onClick={() => e.select(n.start, n.end)}>
                {n.label} · {n.start + 1}
              </Pick>
            ))}
          </Row>
        </>
      )}
      {!!deleted.length && <p className="text-(--amber-11)">Merge removes {deleted.join(', ')}</p>}
      {columns.includes(id) && (
        <Row>
          {[...fields].slice(0, 16).map((k) => (
            <Pick key={k} title={'Use ' + expr(k)} onClick={() => e.edit({ other: expr(k) })}>
              {k} ·{' '}
              {nodes.filter((n) => n.label === k && n.depth === (root === 'array' ? 2 : 1)).length}
            </Pick>
          ))}
        </Row>
      )}
      {['json-order', 'json-filter', 'json-pick'].includes(id) && (
        <>
          <p>
            {id === 'json-pick'
              ? 'Separate fields with commas. Use original as alias to rename a column.'
              : id === 'json-order'
                ? 'One field per line, most important first.'
                : 'One field=value condition per line. Quote string values.'}
          </p>
          <Lines e={e} second sep={id === 'json-pick' ? ',' : '\n'} title="Arrange rules" />
        </>
      )}
      {id === 'json-unique' && (
        <Row>
          <Pick active={!e.options.uniqueKey} onClick={() => e.set('uniqueKey', '')}>
            Whole record
          </Pick>
          {[...fields].slice(0, 18).map((k) => (
            <Pick key={k} active={e.options.uniqueKey === k} onClick={() => e.set('uniqueKey', k)}>
              {k}
            </Pick>
          ))}
        </Row>
      )}
      {id === 'json-paths' && (
        <p>
          {
            nodes.filter(
              (n) => !e.options.kind || e.options.kind === 'All' || n.kind === e.options.kind
            ).length
          }{' '}
          matching nodes in the source tree
        </p>
      )}
      {id === 'json-types' && (
        <label>
          Root type
          <input
            className={field}
            placeholder="Root"
            value={e.options.root ?? ''}
            onChange={(ev) => e.set('root', ev.target.value)}
          />
        </label>
      )}
      {id === 'json-schema' && (
        <Row>
          <span>Required</span>
          {[...fields].slice(0, 32).map((k) => {
            const omit = (e.options.optional ?? '').split('\n')
            return (
              <Pick
                key={k}
                active={!omit.includes(k)}
                onClick={() =>
                  e.set(
                    'optional',
                    omit.includes(k)
                      ? omit.filter((s) => s !== k).join('\n')
                      : [...omit, k].join('\n')
                  )
                }
              >
                {k}
              </Pick>
            )
          })}
        </Row>
      )}
      {id === 'json-query' && (
        <Toggle e={e} name="format" label="Array keys" values={['Repeat', 'Brackets', 'Index']} />
      )}
      {id === 'json-flat' && (
        <Toggle e={e} name="format" label="Paths" values={['Pointer', 'Dots', 'Brackets']} />
      )}
      {id === 'json-sort' && (
        <Toggle e={e} name="sort" label="Sort keys" values={['Recursive', 'Top level']} />
      )}
      {id === 'json-chunks' && (
        <Range
          name="Elements per batch"
          min={1}
          max={100}
          value={+other || 2}
          change={(other) => e.edit({ other })}
        />
      )}
      {workerFor(id) === 'models' && (
        <>
          <Row>
            {['Profile', 'RecordModel', 'Account', 'ResponseData'].map((other) => (
              <Pick key={other} onClick={() => e.edit({ other })}>
                {other}
              </Pick>
            ))}
          </Row>
          <p>
            {config[id].label} · {other || 'Choose a root name'} · {fields.size} fields. Arrays
            infer types from the first entry.
          </p>
        </>
      )}
      <details
        className="min-w-0 max-w-full"
        open={id === 'json' || id === 'json-pointer' || undefined}
      >
        <summary className="cursor-pointer">Source tree · {nodes.length} values</summary>
        <input
          className={field + ' my-2'}
          aria-label="Find a path or type"
          placeholder="Find a path or type…"
          value={find}
          onChange={(evt) => search(evt.target.value)}
        />
        <div className="grid grid-cols-1 min-w-0 max-h-60 overflow-auto font-mono text-xs">
          {matches.slice(0, 100).map((n) => (
            <button
              key={n.start}
              type="button"
              className="flex min-w-0 w-full items-center gap-2 px-2 text-left min-h-8 rounded hover:bg-(--mint-3) focus:bg-(--mint-3)"
              style={{ paddingLeft: 8 + Math.min(n.depth, 6) * 12 }}
              title={n.path || 'Root'}
              onClick={() => {
                if (id === 'json-pointer') e.edit({ other: n.path })
                e.select(n.start, n.end)
              }}
            >
              <span
                className={
                  'shrink-0 truncate max-w-1/2 ' +
                  (n.duplicate ? 'text-(--amber-11)' : 'text-(--mint-11)')
                }
              >
                {n.label.slice(0, 60)}
              </span>
              <span className="truncate">
                {text.slice(n.valueStart, Math.min(n.valueStart + 65, n.end))}
              </span>
              <span className="shrink-0 ml-auto opacity-80">{n.kind}</span>
            </button>
          ))}
        </div>
        {matches.length > 100 && (
          <p>Showing the first 100 matches. Refine your search to narrow the list.</p>
        )}
      </details>
    </>
  )
}
function Csv({ e }: { e: Editor }) {
  const { text, id, other } = e
  const { data, stats, delimiter, bad, cols, errors } = useMemo(() => readGrid(text), [text])
  const sep = id === 'tsv' ? '\t' : ','
  if (!data.length) return null
  const [head, ...rows] = data
  const duplicates = rows.length - new Set(rows.map((r) => JSON.stringify(r))).size
  const formula = rows.flatMap((r, i) => (r.some((s) => /^[\s]*[=+@-]/.test(s)) ? [i + 1] : []))
  const keyFields =
    /^csv-(column|sort|filter|select|dedupe|frequency|aggregate|redact|melt|pivot|rename|math|combine|split-field|geo|explode)$/.test(
      id
    )
  function pick(i: number, j: number) {
    const name = head[j]
    if (!keyFields || !name) {
      e.select(...rowOf(text, i))
      return
    }
    let next = name
    if (id === 'csv-filter') next += '=' + data[i][j]
    if (id === 'csv-rename') next = JSON.stringify({ [name]: name + 'New' })
    if (
      [
        'csv-aggregate',
        'csv-select',
        'csv-redact',
        'csv-math',
        'csv-combine',
        'csv-geo',
        'csv-pivot'
      ].includes(id)
    ) {
      const split = ['csv-aggregate', 'csv-select', 'csv-redact'].includes(id) ? '\n' : ','
      const prev = other
        .split(split)
        .map((s) => s.trim())
        .filter(Boolean)
      next = (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]).join(split)
    }
    e.edit({ other: next })
  }
  return (
    <>
      <p>
        {rows.length}
        {rows.length === 200 ? '+' : ''} records · {cols} columns ·{' '}
        {delimiter === '\t'
          ? 'tab'
          : delimiter === ','
            ? 'comma'
            : delimiter === ';'
              ? 'semicolon'
              : 'pipe'}{' '}
        · {duplicates} repeats in preview
      </p>
      {cols > 1 && (
        <p className={muted}>
          {data.filter((r) => r.length === cols).length} of {data.length} sampled rows contain{' '}
          {cols} fields with this separator. Quoted separators stay inside their cells.
        </p>
      )}
      {bad >= 0 && (
        <Pick onClick={() => e.select(...rowOf(text, bad))}>
          Row {bad + 1} has {data[bad].length} fields. Expected {cols}.
        </Pick>
      )}
      {errors[0] && <p className="text-(--amber-11)">{errors[0].message}</p>}
      {delimiter !== sep && bad < 0 && !errors.length && (
        <Pick
          onClick={() =>
            e.edit({
              text: Papa.unparse(Papa.parse<string[]>(text, { delimiter }).data, { delimiter: sep })
            })
          }
        >
          Convert detected separator to {sep === ',' ? 'commas' : 'tabs'}
        </Pick>
      )}
      {head.length !== new Set(head).size && (
        <p className="text-(--amber-11)">
          Duplicate headers can hide fields. Rename them before converting.
        </p>
      )}
      {id === 'csv-formula' && (
        <Row>
          {formula.length ? 'Review formula-like values' : 'No formula-like values in the preview'}
          {formula.slice(0, 12).map((i) => (
            <Pick key={i} onClick={() => e.select(...rowOf(text, i))}>
              Row {i + 1}
            </Pick>
          ))}
        </Row>
      )}
      {['csv-clean', 'csv-blank-columns'].includes(id) && (
        <p>
          Empty in preview ·{' '}
          {stats
            .filter((s) => s.kind === 'empty')
            .map((s) => s.key)
            .join(', ') || 'None'}
        </p>
      )}
      {id === 'csv-trim' && (
        <Row>
          <Pick active={!e.options.trimFields} onClick={() => e.set('trimFields', '')}>
            All columns
          </Pick>
          {head.slice(0, 32).map((k, i) => {
            const a = e.options.trimFields?.split('\n').filter(Boolean) ?? []
            return (
              <Pick
                key={String(i) + k}
                active={a.includes(k)}
                onClick={() =>
                  e.set(
                    'trimFields',
                    (a.includes(k) ? a.filter((s) => s !== k) : [...a, k]).join('\n')
                  )
                }
              >
                {k}
              </Pick>
            )
          })}
        </Row>
      )}
      {id === 'csv-html' && (
        <label>
          Table caption
          <input
            className={field}
            maxLength={240}
            value={e.options.caption ?? ''}
            onChange={(ev) => e.set('caption', ev.target.value)}
          />
        </label>
      )}
      {id === 'csv-xml' &&
        ['root', 'node'].map((k) => (
          <label key={k}>
            {k === 'root' ? 'Root' : 'Row'} element
            <input
              className={field}
              value={e.options[k] ?? ''}
              placeholder={k === 'root' ? 'rows' : 'row'}
              onChange={(ev) => e.set(k, ev.target.value)}
            />
          </label>
        ))}
      {id === 'csv-slice' && rows.length > 0 && (
        <Row>
          {['From row', 'Through row'].map((label, i) => {
            const pair = other.split(/\s+/)
            return (
              <label key={label}>
                {label}
                <input
                  className={field}
                  type="number"
                  min="1"
                  value={pair[i] ?? ''}
                  onChange={(ev) => {
                    pair[i] = ev.target.value
                    e.edit({ other: pair.join(' ') })
                  }}
                />
              </label>
            )
          })}
        </Row>
      )}
      {['csv-join', 'csv-merge', 'csv-stack', 'csv-diff'].includes(id) && other && (
        <details open>
          <summary className="cursor-pointer">
            Second table · {id === 'csv-join' ? 'first column is the join key' : 'compare headings'}
          </summary>
          <Grid rows={readGrid(other.slice(0, 100000)).data} />
        </details>
      )}
      {keyFields && (
        <Row>
          {stats.map(({ key }, i) => (
            <Pick
              key={key + String(i)}
              active={other.split(/[\n,=]/).includes(key)}
              onClick={() => pick(rows.length ? 1 : 0, i)}
            >
              {key || 'Column ' + (i + 1)}
            </Pick>
          ))}
          <Pick onClick={() => e.edit({ other: '' })}>Reset fields</Pick>
        </Row>
      )}
      {id === 'csv-select' && <Lines e={e} second title="Arrange columns" />}
      {id === 'csv-number' && (
        <Range
          name="Step"
          min={1}
          max={20}
          value={Number(e.options.step) || 1}
          change={(v) => e.set('step', v)}
        />
      )}
      {id === 'csv-redact' && (
        <Range
          name="Visible ending"
          min={0}
          max={8}
          value={Number(e.options.keep) || 0}
          change={(v) => e.set('keep', v)}
        />
      )}
      {id === 'csv-sort' && (
        <Toggle e={e} name="sort" label="Compare" values={['Natural', 'Text']} />
      )}
      <details open={id === 'csv' || id === 'csv-filter' || undefined}>
        <summary className="cursor-pointer mb-2">
          {keyFields ? 'Pick a cell' : 'Table preview'} · first 200 records
        </summary>
        <Grid rows={data} cell={pick} heat={id === 'csv-matrix'} />
      </details>
      <details>
        <summary className="cursor-pointer mb-2">Types & missing values</summary>
        <Grid
          rows={[
            ['Column', 'Type', 'Distinct', 'Blank'],
            ...stats.map((s) => [s.key, s.kind, String(s.distinct), String(s.blank)])
          ]}
        />
      </details>
    </>
  )
}
export function Data({ e }: { e: Editor }) {
  const choice = choices[e.id]
  return (
    <>
      {choice && <Toggle label={choice[1]} name={choice[0]} values={choice.slice(2)} e={e} />}
      <DataInput e={e} />
    </>
  )
}
function DataInput({ e }: { e: Editor }) {
  const { id, text, mode } = e
  if (id === 'json-array-lines' && mode === 'Lines to JSON')
    return <Lines e={e} title="Edit line order" />
  if (!text.trim() && !config[id].file)
    return <p>{config[id].label} · load an example to explore its structure.</p>
  if (text.length > 100000)
    return <p>Run for the full result. Interactive inspection is limited to 100,000 characters.</p>
  if ((id.startsWith('csv') || id === 'tsv') && !mode.startsWith('JSON')) return <Csv e={e} />
  if (
    (id.startsWith('json') && id !== 'jsonb') ||
    ['ndjson-group', 'jq', 'jmespath', 'msgpack', 'cbor', 'geo-csv'].includes(id) ||
    mode.startsWith('JSON')
  )
    return <Tree e={e} />
  if (id.startsWith('xml')) {
    const tags = [
      ...new Set(
        [...text.matchAll(/<([\w:.-]+)|\s([\w:.+-]+)\s*=/g)]
          .map((m) => (id === 'xml-attributes' ? m[2] : m[1]))
          .filter(Boolean)
      )
    ]
    return (
      <Row>
        {id === 'xml-csv' && (
          <Pick active={!e.options.row} onClick={() => e.set('row', '')}>
            All row elements
          </Pick>
        )}
        {tags.slice(0, 24).map((k) => (
          <Pick
            key={k}
            onClick={() =>
              id === 'xml-csv'
                ? e.set('row', k)
                : config[id].other
                  ? e.edit({ other: k })
                  : e.select(text.indexOf(k), text.indexOf(k) + k.length)
            }
          >
            {k}
          </Pick>
        ))}
      </Row>
    )
  }
  if (['postgres', 'duck', 'sqlite'].includes(config[id].engine ?? ''))
    return (
      <>
        <p>
          {e.files.map((f, i) => 't' + (i + 1) + ' = ' + f.name).join(' · ') ||
            'Use the sample data or edit your query.'}
        </p>
        <Row>
          {(config[id].engine === 'duck'
            ? e.files.map((_, i) => 'SELECT * FROM t' + (i + 1) + ' LIMIT 100')
            : []
          ).map((text) => (
            <Pick key={text} onClick={() => e.edit({ text })}>
              {text}
            </Pick>
          ))}
          <Pick onClick={() => e.edit({ text: config[id].example })}>Reset query</Pick>
        </Row>
      </>
    )
  return (
    <>
      {id.startsWith('yaml') && text.split(/^---\s*$/m).filter((s) => s.trim()).length > 1 && (
        <Row>
          {text
            .split(/^---\s*$/m)
            .filter((s) => s.trim())
            .slice(0, 25)
            .map((s, i) => (
              <Pick key={String(i) + s.slice(0, 20)} onClick={() => e.edit({ text: s.trim() })}>
                Use document {i + 1}
              </Pick>
            ))}
        </Row>
      )}
      <Lines e={e} title="Inspect source lines" />
      <p className={muted}>
        {text.split(/^---\s*$/m).length} document(s) ·{' '}
        {text.split('\n').filter((x) => /^\s*[^\s#].*[:=]/.test(x)).length} potential keys
      </p>
    </>
  )
}

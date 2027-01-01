import { useState } from 'react'
import { field } from '../../start/ui'
import { config } from '../config'
import { workerFor } from '../registry'
import { Pick, Range, Row, Toggle, Grid } from './controls'
import type { Editor } from './session'
import { rowOf } from './inspect'

export function guessLanguage(s: string) {
  for (const [lang, re] of [
    ['Python', /^\s*(def\s+\w+\(|from\s+\S+\s+import\s|import\s+\w+\s*$)/m],
    ['Go', /^package\s+\w+|^func\s+\w+\(/m],
    ['Rust', /^(pub )?fn\s+\w+\(/m],
    ['PHP', /<\?php/],
    ['Bash', /^#!.*sh\b/],
    ['C++', /^#include\s*</m],
    ['TypeScript', /\b(interface|type)\s+\w+|:\s*(number|string|boolean)\b/],
    ['CSS', /[.#][-\w]+\s*\{[^{}]*:[^{}]+}/],
    ['JavaScript', /\b(const|function|let|var)\s+\w+/]
  ] as const) {
    const m = re.exec(s)
    if (m) return { lang, reason: m[0].trim().slice(0, 50) }
  }
}
export default function Code({ e }: { e: Editor }) {
  const { id, text, mode, flags } = e,
    rule = config[id],
    source = text.slice(0, 65000),
    worker = workerFor(id)
  const [query, find] = useState('')
  if (id === 'regex')
    return (
      <>
        <Row>
          {[
            ['g', 'Global'],
            ['i', 'Ignore case'],
            ['m', 'Multiline'],
            ['s', 'Dot all'],
            ['u', 'Unicode'],
            ['y', 'Sticky']
          ].map(([f, title]) => (
            <Pick
              key={f}
              active={flags.includes(f)}
              onClick={() =>
                e.edit({ flags: flags.includes(f) ? flags.replaceAll(f, '') : flags + f })
              }
            >
              {title}
            </Pick>
          ))}
        </Row>
        <p>
          Groups appear separately in the result. Tests run in an isolated worker with a two-second
          limit.
        </p>
      </>
    )
  if (id === 'chmod') {
    const v = /^[0-7]{3}$/.test(text) ? parseInt(text, 8) : 0
    return (
      <>
        {['Owner', 'Group', 'Others'].map((name, i) => (
          <Row key={name}>
            <span className="w-16">{name}</span>
            {['Read', 'Write', 'Execute'].map((x, j) => {
              const mask = 1 << (8 - i * 3 - j)
              return (
                <Pick
                  key={x}
                  active={!!(v & mask)}
                  onClick={() => e.edit({ text: (v ^ mask).toString(8).padStart(3, '0') })}
                >
                  {x}
                </Pick>
              )
            })}
          </Row>
        ))}
      </>
    )
  }
  const found = guessLanguage(source)
  const lines = source.split('\n')
  const points = lines
    .map((s, i) => ({ s, i }))
    .filter(({ s }) =>
      query
        ? s.toLowerCase().includes(query.toLowerCase())
        : /^\s*(export\s+|public\s+)?(const|#|class|fn|func|import|from|function|def|type|interface|SELECT|WITH|CREATE|[-+]{3}|<{7}|>{7}|=+|\[|<\w)/i.test(
            s
          )
    )
  const nodes = [...new Set(source.split(/[\s:]+/).filter(Boolean))]
  if ((worker === 'devops' && id.startsWith('env')) || id === 'env') {
    if (id === 'env-export') {
      try {
        const keys = Object.keys(JSON.parse(source))
        return (
          <Row>
            {keys.slice(0, 40).map((k) => (
              <Pick
                key={k}
                onClick={() => {
                  const name = JSON.stringify(k),
                    at = text.indexOf(name)
                  if (at >= 0) e.select(at, at + name.length)
                }}
              >
                {k}
              </Pick>
            ))}
            Values stay out of projects and presets.
          </Row>
        )
      } catch {
        return <p>Enter a flat JSON object with environment variable names.</p>
      }
    }
    const keys = lines.map((s) => s.match(/^\s*(?:export\s+)?(\w+)\s*=/)?.[1] ?? '')
    return (
      <Row>
        {keys.slice(0, 50).map(
          (key, i) =>
            key && (
              <Pick key={key + String(i)} onClick={() => e.select(...rowOf(text, i))}>
                {key}
                {keys.indexOf(key) !== i ? ' · repeated' : ''}
              </Pick>
            )
        )}
        <span>Values stay out of projects and presets.</span>
      </Row>
    )
  }
  if (id.startsWith('semver')) {
    const versions = source
      .split(/\s+/)
      .slice(0, 40)
      .map((v) => /^v?(\d+)\.(\d+)\.(\d+)(?:-([^+]+))?/.exec(v))
      .filter((v) => v !== null)
    return (
      <>
        <Grid
          rows={[
            ['Major', 'Minor', 'Patch', 'Prerelease'],
            ...versions.map((m) => [m[1], m[2], m[3], m[4] || 'stable'])
          ]}
        />
        {id === 'semver-range' && (
          <Row>
            {['^', '~', '>=', '<'].map((x) => (
              <Pick key={x} onClick={() => e.edit({ other: x + (versions[0]?.[0] ?? '1.0.0') })}>
                {x} version
              </Pick>
            ))}
          </Row>
        )}
      </>
    )
  }
  if (id.startsWith('graph-') || ['dependencies', 'traversal'].includes(id)) {
    return (
      <>
        <p>
          {nodes.length} node labels · {lines.filter((l) => l.trim()).length} declarations
        </p>
        <Row>
          {nodes.slice(0, 32).map((n) => (
            <Pick
              key={n}
              onClick={() =>
                rule.other
                  ? e.edit({ other: id === 'graph-path' ? e.other.split(' ').at(-1) + ' ' + n : n })
                  : find(n)
              }
            >
              {n}
            </Pick>
          ))}
        </Row>
        {query && (
          <pre className="max-h-40 overflow-auto">
            {lines.filter((l) => l.split(/[\s:]/).includes(query)).join('\n')}
          </pre>
        )}
      </>
    )
  }
  return (
    <>
      {found && rule.modes?.includes(found.lang) && (
        <Row>
          <span>
            Found <code>{found.reason}</code>
          </span>
          <Pick active={mode === found.lang} onClick={() => e.edit({ mode: found.lang })}>
            {found.lang}
          </Pick>
        </Row>
      )}
      {worker === 'pretty' && (
        <>
          <Range
            name="Print width"
            min={40}
            max={160}
            step={5}
            value={Number(e.options.width) || 80}
            change={(v) => e.set('width', v)}
          />
          {['javascript', 'typescript', 'flow', 'vue', 'angular'].includes(id) && (
            <>
              <Toggle e={e} name="quotes" label="Quotes" values={['Double', 'Single']} />
              <Toggle e={e} name="semi" label="Semicolons" values={['Always', 'As needed']} />
            </>
          )}
          <Toggle e={e} name="lineEnd" label="Line endings" values={['LF', 'CRLF']} />
        </>
      )}
      {id === 'syntax-query' && (
        <Row>
          {['identifier', 'string', 'comment'].map((k) => (
            <Pick key={k} onClick={() => e.edit({ other: '(' + k + ') @' + k })}>
              {k}
            </Pick>
          ))}
        </Row>
      )}
      {id === 'aspect' && (
        <Row>
          {['1920x1080', '1080x1920', '1080x1080', '1200x630'].map((v) => (
            <Pick key={v} onClick={() => e.edit({ text: v })}>
              {v}
            </Pick>
          ))}
        </Row>
      )}
      {id === 'css-units' && (
        <Row>
          {['12', '14', '16', '18', '20'].map((v) => (
            <Pick key={v} onClick={() => e.edit({ other: v })}>
              {v}px root
            </Pick>
          ))}
        </Row>
      )}
      {id === 'sql' && (
        <Row>
          {['SELECT', 'JOIN', 'WHERE', 'GROUP BY', 'ORDER BY'].map((k) => (
            <Pick
              key={k}
              onClick={() => {
                const i = text.toUpperCase().indexOf(k)
                if (i >= 0) e.select(i, i + k.length)
                else e.edit({ text: text + '\n' + k + ' ' })
              }}
            >
              {k}
            </Pick>
          ))}
        </Row>
      )}
      {id.startsWith('package-') && <PackageFields text={text} e={e} />}
      {source && (
        <details>
          <summary className="cursor-pointer">Source navigator · {points.length} matches</summary>
          <input
            type="search"
            placeholder="Find a line or symbol…"
            className={field + ' my-2'}
            value={query}
            onChange={(ev) => find(ev.target.value)}
            aria-label="Find source line"
          />
          <div className="grid gap-1 overflow-auto max-h-40">
            {points.slice(0, 100).map(({ s, i }) => (
              <button
                className="font-mono text-left truncate hover:text-(--mint-11) py-1"
                type="button"
                key={'line' + i}
                onClick={() => e.select(...rowOf(text, i))}
              >
                {i + 1} · {s.trim().slice(0, 100)}
              </button>
            ))}
          </div>
        </details>
      )}
    </>
  )
}
function PackageFields({ e, text }: { e: Editor; text: string }) {
  try {
    const json = JSON.parse(text),
      keys = Object.keys(
        e.id === 'package-scripts'
          ? json.scripts
          : { ...json.dependencies, ...json.devDependencies }
      )
    return (
      <Row>
        {keys.slice(0, 40).map((k) => (
          <Pick
            key={k}
            onClick={() => {
              const i = text.indexOf(JSON.stringify(k))
              e.select(i, i + k.length + 2)
            }}
          >
            {k}
          </Pick>
        ))}
      </Row>
    )
  } catch {
    return <p>Paste a valid package.json to inspect its keys.</p>
  }
}

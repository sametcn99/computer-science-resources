import ip from 'ipaddr.js'
import { field } from '../../start/ui'
import type { Editor } from './session'
import { Pick, Row, Grid, Range } from './controls'
import { privateTool } from './storage'
import { rowOf } from './inspect'

export function changeParam(input: string, idx: number, key: string, value: string, drop = false) {
  const raw = input.startsWith('?')
  const url = new URL(input, 'https://example.invalid')
  const next = new URLSearchParams()
  let i = 0
  for (const [k, v] of url.searchParams) {
    if (i !== idx) next.append(k, v)
    else if (!drop) next.append(key, value)
    i++
  }
  if (idx === i && !drop) next.append(key, value)
  url.search = next.toString()
  return raw ? '?' + url.searchParams.toString() + url.hash : url.href
}
export default function Web({ e }: { e: Editor }) {
  const { id, text } = e
  if (!text || text.length > 50000) return null
  if (id === 'url-resolve') {
    try {
      const url = new URL(text, e.other)
      return (
        <>
          <code>{url.href}</code>
          <Row>
            <Pick onClick={() => e.edit({ text: url.pathname + url.search + url.hash })}>
              Use absolute path
            </Pick>
            <Pick onClick={() => e.edit({ other: url.origin + '/' })}>Use origin as base</Pick>
          </Row>
        </>
      )
    } catch {
      return <p>Enter a base URL and path.</p>
    }
  }
  if (id === 'punycode') {
    try {
      const ascii = new URL('https://' + text).hostname
      return (
        <Row>
          {ascii.split('.').map((part, i) => (
            <Pick
              key={String(i) + part}
              onClick={() => {
                const labels = text.split('.'),
                  at = labels.slice(0, i).join('.').length + (i ? 1 : 0)
                e.select(at, at + (labels[i]?.length ?? 0))
              }}
            >
              {part}
            </Pick>
          ))}
        </Row>
      )
    } catch {
      return <p>Check the domain labels.</p>
    }
  }
  if (id === 'path' || id === 'disposition')
    return (
      <Row>
        {[...text.matchAll(/[^/\\.\s]+/g)].slice(0, 32).map((m) => (
          <Pick key={m.index} onClick={() => e.select(m.index, m.index + m[0].length)}>
            {m[0]}
          </Pick>
        ))}
      </Row>
    )
  if (id === 'accept-language' || id === 'cache-directives')
    return (
      <Row>
        {[...text.matchAll(/[^,]+/g)].slice(0, 32).map((m) => (
          <Pick key={m.index} onClick={() => e.select(m.index, m.index + m[0].length)}>
            {m[0]}
          </Pick>
        ))}
      </Row>
    )
  if (id === 'mailto' || id === 'web-manifest' || id === 'graphql-request' || id === 'form-body') {
    const parts = e.other.split('\n')
    const labels =
      id === 'mailto'
        ? ['Subject', 'Body']
        : id === 'graphql-request'
          ? ['Endpoint', 'Variables']
          : id === 'form-body'
            ? ['Action URL']
            : ['Start URL']
    return (
      <>
        {labels.map((label, i) => (
          <label key={label}>
            {label}
            <input
              className={field}
              value={parts[i] ?? ''}
              autoComplete="off"
              onChange={(ev) => {
                parts[i] = ev.target.value
                e.edit({ other: parts.join('\n') })
              }}
            />
          </label>
        ))}
      </>
    )
  }
  if (id === 'url' && !/^https?:/i.test(text))
    return (
      <Row>
        {[...text.matchAll(/%[\da-f]{2}|[^a-z0-9._~-]/gi)].slice(0, 24).map((m) => (
          <Pick key={m.index} onClick={() => e.select(m.index, m.index + m[0].length)}>
            {JSON.stringify(m[0])}
          </Pick>
        ))}
        <Pick onClick={() => e.edit({ mode: /%[\da-f]{2}/i.test(text) ? 'Decode' : 'Encode' })}>
          {/%[\da-f]{2}/i.test(text) ? 'Decode escapes' : 'Encode component'}
        </Pick>
      </Row>
    )
  if (/^https?:\/\/[^\s]+$/i.test(text) || text.startsWith('?')) {
    try {
      const url = new URL(text, 'https://example.invalid')
      const pairs = [...url.searchParams],
        keys = new Set(pairs.map((p) => p[0]))
      return (
        <>
          {!text.startsWith('?') && (
            <Grid
              rows={[
                ['Part', 'Value'],
                ['Scheme', url.protocol],
                ['Host', url.host],
                ['Path', url.pathname],
                ['Fragment', url.hash]
              ]}
            />
          )}
          {(url.username || url.password) && (
            <p className="text-(--amber-11)">
              This URL contains credentials. Remove them before saving.
            </p>
          )}
          <p>
            {pairs.length} query parameters · {pairs.length - keys.size} duplicate keys ·{' '}
            {pairs.filter((x) => !x[1]).length} empty
          </p>
          {pairs.slice(0, 24).map(([key, value], i) => (
            <div className="flex gap-2 items-center" key={'param-' + String(i)}>
              <input
                aria-label={'Parameter ' + (i + 1)}
                className={field}
                value={key}
                onChange={(ev) => e.edit({ text: changeParam(text, i, ev.target.value, value) })}
              />
              <input
                aria-label={'Value ' + (i + 1)}
                className={field}
                value={value}
                onChange={(ev) => e.edit({ text: changeParam(text, i, key, ev.target.value) })}
              />
              <Pick
                title={'Remove parameter ' + (i + 1)}
                onClick={() => e.edit({ text: changeParam(text, i, key, value, true) })}
              >
                ×
              </Pick>
            </div>
          ))}
          <Row>
            <Pick onClick={() => e.edit({ text: changeParam(text, pairs.length, 'key', '') })}>
              Add parameter
            </Pick>
            {pairs.some(([k]) => /^utm_|^(gclid|fbclid)$/i.test(k)) && (
              <Pick
                onClick={() => {
                  for (const k of keys)
                    if (/^utm_|^(gclid|fbclid)$/i.test(k)) url.searchParams.delete(k)
                  e.edit({ text: text.startsWith('?') ? url.search : url.href })
                }}
              >
                Remove tracking parameters
              </Pick>
            )}
            {url.hash && (
              <Pick onClick={() => e.edit({ text: text.split('#')[0] })}>Remove fragment</Pick>
            )}
          </Row>
        </>
      )
    } catch {
      return <p>Check the URL syntax and port number.</p>
    }
  }
  if (id === 'jwt')
    return (
      <Grid
        rows={[
          ['Segment', 'Characters'],
          ...text
            .split('.')
            .slice(0, 3)
            .map((s, i) => [['Header', 'Payload', 'Signature'][i], String(s.length)])
        ]}
      />
    )
  if (id.startsWith('html-') || id.startsWith('md-')) {
    if (['html-list', 'html-paragraphs', 'md-table'].includes(id)) {
      const rows = text.split('\n')
      return (
        <Grid
          header={false}
          rows={rows
            .slice(0, 200)
            .map((s, i) => [String(i + 1), ...(id === 'md-table' ? s.split('|') : [s])])}
          cell={(i) => e.select(...rowOf(text, i))}
        />
      )
    }
    const re = id.startsWith('html-')
      ? /<([\w:-]+)\b[^<>]*>/g
      : /^(?:#+|-\s+\[[x ]\])[^\n]*|!?\[[^[\]\n]*\]\([^()\n]+\)/gm
    const marks = Array.from(text.matchAll(re)).slice(0, 80)
    return (
      <>
        <p>Source only · no links or scripts are loaded.</p>
        <div className="max-h-36 overflow-auto">
          <Row>
            {marks.map((m) => (
              <Pick key={m.index} onClick={() => e.select(m.index, m.index + m[0].length)}>
                {m[0].slice(0, 42)}
              </Pick>
            ))}
          </Row>
        </div>
      </>
    )
  }
  if (/^(cidr|ipv|ip-|mac-)/.test(id)) {
    if (id === 'ip-mask' && /^\d{1,3}$/.test(text))
      return (
        <Range
          name="Prefix bits"
          min={0}
          max={e.mode === 'IPv6' ? 128 : 32}
          value={+text}
          change={(text) => e.edit({ text })}
        />
      )
    const [addr, mask] = text.split('/')
    let ipv6: string[] = []
    if (addr.length < 100 && ip.IPv6.isValid(addr))
      ipv6 = ip.IPv6.parse(addr).parts.map((n) => n.toString(16).padStart(4, '0'))
    const bytes = addr.split('.'),
      v6 = addr.includes(':'),
      size = v6 ? 128 : 32
    return (
      <>
        {!id.startsWith('mac-') && (
          <p>
            {v6 ? 'IPv6' : 'IPv4'} · {size} bits{' '}
            {mask && Number(mask) <= size ? ' · ' + (size - Number(mask)) + ' host bits' : ''}
          </p>
        )}
        {ipv6.length > 0 && (
          <>
            <div className="grid grid-cols-4 gap-2">
              {ipv6.map((s, i) => (
                <label key={'group' + String(i)}>
                  Word {i + 1}
                  <input
                    className={field}
                    value={s}
                    maxLength={4}
                    onChange={(ev) => {
                      if (/^[\da-f]{1,4}$/i.test(ev.target.value)) {
                        ipv6[i] = ev.target.value
                        e.edit({ text: ipv6.join(':') + (mask ? '/' + mask : '') })
                      }
                    }}
                  />
                </label>
              ))}
            </div>
            <Pick
              onClick={() =>
                e.edit({ text: ip.IPv6.parse(addr).toString() + (mask ? '/' + mask : '') })
              }
            >
              Compress IPv6 zeros
            </Pick>
          </>
        )}
        {mask && (
          <Range
            name="Network prefix"
            min={0}
            max={size}
            value={+mask || 0}
            change={(n) => e.edit({ text: addr + '/' + n })}
          />
        )}
        {bytes.length === 4 && bytes.every((v) => /^\d+$/.test(v)) && (
          <div className="grid grid-cols-2 gap-2">
            {bytes.map((x, i) => (
              <label key={'octet-' + String(i)}>
                Octet {i + 1} · {+x > 255 ? 'outside 0–255' : (+x).toString(2).padStart(8, '0')}
                <input
                  className={field}
                  value={x}
                  type="number"
                  min="0"
                  max="255"
                  onChange={(ev) =>
                    e.edit({
                      text:
                        bytes.map((v, k) => (k === i ? ev.target.value : v)).join('.') +
                        (mask ? '/' + mask : '')
                    })
                  }
                />
              </label>
            ))}
          </div>
        )}
        {id.startsWith('mac-') && (
          <Row>
            {[':', '-'].map((c) => (
              <Pick key={c} onClick={() => e.edit({ text: text.replace(/[:-]/g, c) })}>
                Use {c}
              </Pick>
            ))}
          </Row>
        )}
      </>
    )
  }
  if (id === 'http-status')
    return (
      <Row>
        {['200', '201', '301', '304', '400', '401', '403', '404', '429', '500', '503'].map((n) => (
          <Pick key={n} active={text === n} onClick={() => e.edit({ text: n })}>
            {n}
          </Pick>
        ))}
      </Row>
    )
  const rows = text.split('\n')
  if (privateTool(id) || /^(curl|http-|headers|cookies)/.test(id))
    return (
      <>
        <p>Local parsing only. No request will be sent.</p>
        <Row>
          {rows.slice(0, 30).map((s, i) => (
            <Pick key={String(i) + s.slice(0, 24)} onClick={() => e.select(...rowOf(text, i))}>
              Line {i + 1}
              {/authorization|cookie|token|api.key/i.test(s) ? ' · sensitive' : ''}
            </Pick>
          ))}
        </Row>
      </>
    )
  return (
    <>
      {text.startsWith('%') && id === 'url' && (
        <Pick onClick={() => e.edit({ mode: 'Decode' })}>Percent escapes detected · decode</Pick>
      )}
      <p>
        {rows.length} lines · {new Set(rows).size} unique ·{' '}
        {rows.filter((s) => /^https:/.test(s)).length} HTTPS addresses
      </p>
      {rows.length > 1 && (
        <Pick onClick={() => e.edit({ text: [...new Set(rows)].join('\n') })}>
          Remove repeated entries
        </Pick>
      )}
    </>
  )
}

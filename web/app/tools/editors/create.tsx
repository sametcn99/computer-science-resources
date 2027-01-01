import { field } from '../../start/ui'
import type { Editor } from './session'
import { config } from '../config'
import { Range, Row, Pick, Toggle, Lines } from './controls'
import { light } from '../../../kit/design'
function Contacts({ e }: { e: Editor }) {
  return (
    <div className="grid gap-2">
      {['Email', 'Phone'].map((label, i) => {
        const values = e.other.split('\n')
        return (
          <label key={label}>
            {label}
            <input
              className={field}
              value={values[i] ?? ''}
              autoComplete="off"
              onChange={(ev) => {
                values[i] = ev.target.value
                e.edit({ other: values.join('\n') })
              }}
            />
          </label>
        )
      })}
    </div>
  )
}
export default function Create({ e }: { e: Editor }) {
  const { id, text, other, options } = e,
    rule = config[id]
  const bytes = new TextEncoder().encode(text).length
  const lines = text.trim() ? text.trim().split(/\r?\n/) : []
  if (id === 'qr') {
    const f = options.foreground ?? '#000000',
      b = options.background ?? '#ffffff'
    return (
      <>
        <Toggle e={e} name="format" label="File" values={['GIF', 'SVG']} />
        <Range
          name="Module size"
          min={2}
          max={12}
          value={Number(options.scale ?? 6)}
          change={(v) => e.set('scale', v)}
          unit=" px"
        />
        <Range
          name="Quiet zone"
          min={0}
          max={12}
          value={Number(options.margin ?? 4)}
          change={(v) => e.set('margin', v)}
          unit=" modules"
        />
        {Number(options.margin) < 4 && (
          <p className="text-(--amber-11)">
            Leave at least four clear modules on each side for easier scanning.
          </p>
        )}
        {options.format === 'SVG' && (
          <Row>
            <label>
              Ink{' '}
              <input
                type="color"
                value={f}
                onChange={(ev) => e.set('foreground', ev.target.value)}
              />
            </label>
            <label>
              Paper{' '}
              <input
                type="color"
                value={b}
                onChange={(ev) => e.set('background', ev.target.value)}
              />
            </label>
            {/^#[\da-f]{6}$/i.test(f) &&
              /^#[\da-f]{6}$/i.test(b) &&
              (light(b) + 0.05) / (light(f) + 0.05) < 4.5 && (
                <p className="text-(--amber-11)">
                  Try darker ink and lighter paper before printing.
                </p>
              )}
          </Row>
        )}
        <p>{bytes} / 1,000 UTF-8 bytes</p>
      </>
    )
  }
  if (rule.engine === 'barcode')
    return (
      <>
        <Range
          name="Barcode scale"
          min={2}
          max={6}
          value={Number(e.options.scale ?? 4)}
          change={(v) => e.set('scale', v)}
        />
        {id === 'qr-batch' ? (
          <>
            <p>{lines.length} codes · 40 maximum</p>
            <Lines e={e} title="Arrange codes" />
          </>
        ) : (
          <p>
            {bytes} bytes · {text.length} of 800 characters
          </p>
        )}
        {id === 'retail-code' && (
          <p>
            {e.mode} · {e.mode === 'EAN8' ? 8 : e.mode === 'UPCA' ? 12 : 13} digits including check
            digit
          </p>
        )}
        {id === 'barcode-create' && e.mode === 'ITF' && text.length % 2 === 1 && (
          <p>ITF requires pairs of digits. Check the odd final digit.</p>
        )}
        {id === 'qr-contact' && <Contacts e={e} />}
        {id === 'qr-wifi' && (
          <p>
            {e.mode === 'Open'
              ? 'No passphrase is included.'
              : 'The generated image contains the passphrase. Keep it private.'}
          </p>
        )}
      </>
    )
  if (id === 'vcard') return <Contacts e={e} />
  if (id === 'email-plus')
    return (
      <>
        <Lines e={e} second title="Arrange address tags" />
        <p>{other.split('\n').filter(Boolean).length} tagged addresses</p>
      </>
    )
  if (id === 'readme' || id === 'git-branch' || id === 'git-commit')
    return (
      <>
        <p>
          {text.length} characters ·{' '}
          {text
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')}
        </p>
        {id === 'git-commit' ? (
          <Row>
            {['ui', 'api', 'docs', 'tools'].map((other) => (
              <Pick key={other} onClick={() => e.edit({ other })}>
                {other}
              </Pick>
            ))}
          </Row>
        ) : (
          <Row>
            <Pick onClick={() => e.edit({ text: text.trim().replace(/\s+/g, '-').toLowerCase() })}>
              Hyphenate title
            </Pick>
            <Pick onClick={() => e.edit({ text: text.replace(/[-_]/g, ' ') })}>Use spaces</Pick>
          </Row>
        )}
      </>
    )
  if (id === 'changelog')
    return (
      <>
        <Lines e={e} title="Arrange commits" />
        <Row>
          {[...new Set(lines.map((l) => l.split(/[:(]/)[0]))].slice(0, 12).map((k) => (
            <Pick
              key={k}
              onClick={() => e.edit({ text: lines.filter((l) => l.startsWith(k)).join('\n') })}
            >
              {k}
            </Pick>
          ))}
        </Row>
      </>
    )
  if (id === 'gitignore')
    return (
      <Row>
        {[
          'node',
          'python',
          'rust',
          'go',
          'java',
          'dotnet',
          'macos',
          'windows',
          'vscode',
          'idea'
        ].map((k) => {
          const names = text.split(/[,\s]+/).filter(Boolean)
          return (
            <Pick
              key={k}
              active={names.includes(k)}
              onClick={() =>
                e.edit({
                  text: (names.includes(k) ? names.filter((n) => n !== k) : [...names, k]).join(' ')
                })
              }
            >
              {k}
            </Pick>
          )
        })}
      </Row>
    )
  if (id === 'dice') {
    const m = text.match(/^(\d+)d(\d+)$/)
    return (
      <>
        <Row>
          {[4, 6, 8, 10, 12, 20, 100].map((n) => (
            <Pick key={n} onClick={() => e.edit({ text: (m?.[1] ?? 1) + 'd' + n })}>
              d{n}
            </Pick>
          ))}
        </Row>
        {m && (
          <p>
            Possible total · {m[1]} to {+m[1] * +m[2]}
          </p>
        )}
      </>
    )
  }
  if (['teams', 'random-pick', 'qr-batch', 'uuid5'].includes(id))
    return (
      <>
        <p>
          {lines.length} entries · {new Set(lines).size} distinct
        </p>
        <Lines e={e} title="Arrange entries" />
        {id === 'uuid5' && (
          <Row>
            {rule.modes?.map((mode) => (
              <Pick key={mode} active={mode === e.mode} onClick={() => e.edit({ mode })}>
                Namespace · {mode}
              </Pick>
            ))}
          </Row>
        )}
        {id === 'teams' && +other >= 1 && +other <= 100 && Number.isInteger(+other) && (
          <p>
            Group sizes ·{' '}
            {Array.from(
              { length: +other },
              (_, i) => Math.floor(lines.length / +other) + (i < lines.length % +other ? 1 : 0)
            ).join(', ')}
          </p>
        )}
        {new Set(lines).size < lines.length && (
          <Pick onClick={() => e.edit({ text: [...new Set(lines)].join('\n') })}>
            Remove duplicates
          </Pick>
        )}
      </>
    )
  if (id === 'sample-matrix')
    return (
      <>
        {['Rows', 'Columns'].map((k, i) => {
          const parts = (text || rule.example).split(' ')
          return (
            <Range
              name={k}
              key={k}
              min={1}
              max={100}
              value={+parts[i] || 1}
              change={(val) => {
                parts[i] = val
                e.edit({ text: parts.join(' ') })
              }}
            />
          )
        })}
      </>
    )
  if (['uuid-time', 'uuid-info', 'ulid-time', 'objectid-date'].includes(id))
    return (
      <>
        <p>{text.replace(/[{}-]/g, '').length} characters without separators</p>
        <Row>
          <Pick
            onClick={() =>
              e.select(
                0,
                id === 'objectid-date' ? 8 : id === 'ulid-time' ? 10 : id === 'uuid-info' ? 8 : 13
              )
            }
          >
            {id === 'uuid-info' ? 'Select first 32 bits' : 'Select timestamp prefix'}
          </Pick>
          <Pick
            onClick={() =>
              e.edit({ text: id === 'ulid-time' ? text.toUpperCase() : text.toLowerCase() })
            }
          >
            Normalize casing
          </Pick>
        </Row>
        <Row>
          {text.split('-').map((s, i) => (
            <code key={s + String(i)} className="bg-(--mint-3) p-1 rounded">
              {s}
            </code>
          ))}
        </Row>
        {/[{}]/.test(text) && (
          <Pick onClick={() => e.edit({ text: text.replace(/[{}]/g, '') })}>Remove braces</Pick>
        )}
      </>
    )
  if (id === 'hmac')
    return (
      <>
        <Pick
          onClick={() => e.edit({ text: text.endsWith('\n') ? text.slice(0, -1) : text + '\n' })}
        >
          {text.endsWith('\n') ? 'Remove final newline' : 'Append final newline'}
        </Pick>
        <p>
          {bytes} message bytes · {text.endsWith('\n') ? 'ends with a newline' : 'no final newline'}{' '}
          · key excluded from presets
        </p>
      </>
    )
  return (
    <>
      {/^(Count|Rows$|How many|Length|Paragraphs|Records|Byte length)/.test(rule.label) && (
        <Range
          name={rule.label}
          min={id === 'password' ? 12 : 1}
          max={
            id === 'password' ? 256 : id === 'custom-id' ? 128 : id === 'random-bytes' ? 4096 : 100
          }
          value={Number(text || rule.example) || 1}
          change={(text) => e.edit({ text })}
        />
      )}
      {id === 'uuid' && (
        <Toggle e={e} name="format" label="Style" values={['Canonical', 'Compact', 'Uppercase']} />
      )}
      {id === 'ulid' && <Toggle e={e} name="sort" label="Order" values={['Random', 'Ascending']} />}
      {id === 'random-bytes' && (
        <p>
          {2 * Number(text || 0)} hex digits · {4 * Math.ceil(+text / 3)} Base64 characters
        </p>
      )}
      {id === 'custom-id' && new Set(other).size !== [...other].length && (
        <Pick onClick={() => e.edit({ other: [...new Set(other)].join('') })}>
          Remove duplicate alphabet characters
        </Pick>
      )}
      {id === 'ids' && Number(text) > 0 && +text < 100 && Number.isInteger(+text) && (
        <p>
          {String(BigInt(e.mode === 'Digits' ? 10 : e.mode === 'Hex' ? 16 : 64) ** BigInt(text))}{' '}
          possible combinations
        </p>
      )}
      {['gtin', 'luhn'].includes(id) && (
        <Row>
          {text
            .slice(0, 48)
            .split('')
            .map((c, i) => (
              <Pick
                key={String(i) + c}
                title={'Select digit ' + (i + 1)}
                onClick={() => e.select(i)}
              >
                {c}
              </Pick>
            ))}
          {/\D/.test(text) && (
            <Pick onClick={() => e.edit({ text: text.replace(/\D/g, '') })}>Keep digits only</Pick>
          )}
        </Row>
      )}
      {id === 'gtin' && (
        <p>
          {({ 7: 'EAN-8', 11: 'UPC-A', 12: 'EAN-13', 13: 'GTIN-14' } as Record<number, string>)[
            text.length
          ] ?? 'Enter 7, 11, 12 or 13 digits'}
        </p>
      )}
      {id === 'barcode-create' && e.mode === 'ITF' && text.length % 2 === 1 && (
        <p>ITF requires pairs of digits. Check the odd final digit.</p>
      )}
      {text && (
        <p>
          {lines.length} lines · {bytes} input bytes
        </p>
      )}
    </>
  )
}

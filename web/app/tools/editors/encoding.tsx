import { useState } from 'react'
import type { Editor } from './session'
import { Grid, Pick, Row } from './controls'
const hex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase()
const alphabet: Record<string, RegExp> = {
  base64: /[^A-Za-z0-9+/=\s]/,
  base64url: /[^A-Za-z0-9_\-=\s]/,
  hex: /[^a-fA-F0-9\s]/,
  binary: /[^01\s]/,
  octal: /[^0-7\s]/,
  base32: /[^A-Z2-7=\s]/i,
  base32hex: /[^A-V0-9=\s]/i,
  base58: /[0OIl]/,
  decimal: /[^\d,\s]/,
  base36: /[^a-z0-9]/i
}
export default function Encoding({ e }: { e: Editor }) {
  const { id, text, mode } = e
  const [radix, base] = useState(16)
  if (!text || text.length > 50000)
    return <p>Enter up to 50,000 characters for a live byte breakdown.</p>
  const data = new TextEncoder().encode(text)
  const chars = Array.from(text)
  const bad = mode === 'Decode' && alphabet[id] ? text.search(alphabet[id]) : -1
  const invalid = text.match(/%(?![\da-f]{2})/i)
  const input = text.replace(/\s+/g, '')
  const size = ({ hex: 2, binary: 8, octal: 3, utf16: 4, utf32: 8 } as Record<string, number>)[id]
  const padding = (4 - (input.length % 4)) % 4
  const pairs = [...text.matchAll(/(?:0x)?[\da-f]{2}/gi)]
  let bytes: Uint8Array | undefined
  if (id === 'base64' && mode === 'Decode' && bad < 0)
    try {
      bytes = Uint8Array.from(atob(input), (s) => s.charCodeAt(0))
    } catch {}
  const offset: number[] = []
  let pos = 0
  const rows = chars.slice(0, 300).map((c) => {
    offset.push(pos)
    pos += c.length
    const point = c.codePointAt(0)!
    return [
      JSON.stringify(c),
      'U+' + hex(point).padStart(4, '0'),
      Array.from(new TextEncoder().encode(c), (x) =>
        radix === 16 ? hex(x) : x.toString(radix).padStart(radix === 2 ? 8 : 1, '0')
      ).join(' '),
      c
        .split('')
        .map((x) => hex(x.charCodeAt(0)).padStart(4, '0'))
        .join(' ')
    ]
  })
  return (
    <>
      <p>
        {chars.length} code points · {data.length} UTF-8 bytes · {text.length} UTF-16 units ·{' '}
        {4 * Math.ceil(data.length / 3)} Base64 characters
      </p>
      {bad !== -1 && (
        <Pick onClick={() => e.select(bad)}>Invalid digit at character {bad + 1}</Pick>
      )}
      {id === 'decimal' &&
        mode === 'Decode' &&
        [...text.matchAll(/\d+/g)]
          .filter((m) => +m[0] > 255)
          .slice(0, 10)
          .map((m) => (
            <Pick key={m.index} onClick={() => e.select(m.index, m.index + m[0].length)}>
              Outside 0–255 at {m.index + 1}
            </Pick>
          ))}
      {['percent-bytes', 'uri'].includes(id) && invalid && (
        <Pick onClick={() => e.select(invalid.index ?? 0)}>
          Incomplete escape · {(invalid.index ?? 0) + 1}
        </Pick>
      )}
      {mode === 'Decode' && size && !!(input.length % size) && (
        <p className="text-(--amber-11)">
          Last group needs {size - (input.length % size)} more digits.
        </p>
      )}
      {id === 'hex' && pairs.length > 0 && /^\s*(?:(?:0x)?[0-9a-f]{2}[\s,:-]*)+$/i.test(text) && (
        <Pick
          onClick={() =>
            e.edit({ mode: 'Decode', text: pairs.map((m) => m[0].slice(-2)).join(' ') })
          }
        >
          Normalize byte pairs
        </Pick>
      )}
      {id.startsWith('base64') && padding > 0 && padding <= 2 && /^[\w+/-]+$/.test(input) && (
        <Pick onClick={() => e.edit({ text: input + '='.repeat(padding) })}>
          Add {padding} padding characters
        </Pick>
      )}
      {bytes && (
        <p className="font-mono">
          Decoded · {bytes.length} B · {Array.from(bytes.slice(0, 48), hex).join(' ')}
        </p>
      )}
      {id === 'z85' && mode === 'Encode' && data.length % 4 !== 0 && (
        <p>Need {4 - (data.length % 4)} more bytes for a complete Z85 block.</p>
      )}
      {id === 'netstring' && mode === 'Encode' && <code>{data.length}:… ,</code>}
      <Row>
        {[2, 10, 16].map((n) => (
          <Pick key={n} active={n === radix} onClick={() => base(n)}>
            Base {n}
          </Pick>
        ))}
      </Row>
      <details open={chars.length <= 14 || undefined}>
        <summary className="cursor-pointer mb-2">Character map · first 300</summary>
        <Grid
          rows={[['Text', 'Point', 'Bytes', 'UTF-16'], ...rows]}
          cell={(i) => e.select(offset[i - 1], offset[i - 1] + chars[i - 1].length)}
        />
      </details>
    </>
  )
}

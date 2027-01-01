import { field } from '../../start/ui'
import { config } from '../config'
import type { Editor } from './session'
import { Pick, Range, Row } from './controls'
const fields: Record<string, string> = {
  quadratic: 'a,b,c',
  range: 'First,End,Step',
  confusion: 'True positive,False positive,True negative,False negative',
  complex: 'Real A,Imaginary A,Real B,Imaginary B',
  coordinate: 'X or radius,Y or angle',
  triangle: 'Side a,Side b,Side c',
  sequence: 'First,Step or ratio,Terms',
  'audio-size': 'Seconds,Hz,Bits,Channels',
  'video-size-estimate': 'Seconds,Mbps',
  'cache-size': 'Address bits,Bytes,Block size,Ways',
  partition: 'Address bits,Page bytes,Entry bytes',
  'voltage-divider': 'Input V,Upper Ω,Lower Ω',
  'rc-time': 'Ω,µF',
  'byte-align': 'Bytes,Alignment',
  combinations: 'n,k',
  'little-law': 'Requests/s,Latency ms',
  'pixel-size': 'Width,Height',
  bits: 'First integer,Second integer',
  ratio: 'First,Second',
  random: 'Minimum,Maximum',
  'cache-math': 'Hit time,Miss penalty',
  logic: 'A,B',
  interpolation: 'From start,From end,To start,To end'
}
const formulas: Record<string, string> = {
  quadratic: 'Δ = b² − 4ac',
  ohm: 'I = V / R · P = V × I',
  'rc-time': 'τ = R × C',
  'little-law': 'L = λ × W',
  availability: 'Downtime = period × (1 − availability)',
  'voltage-divider': 'Vout = Vin × R₂ / (R₁ + R₂)',
  'frame-time': 'Frame time in ms = 1000 / FPS',
  amdahl: 'S = 1 / ((1 − p) + p / N)',
  'audio-size': 'Raw bytes = seconds × Hz × bits × channels / 8',
  'transfer-time': 'Seconds = MB × 8 / Mbps',
  'weighted-mean': 'Σ(x × w) / Σw',
  'pixel-size': 'Raw bytes = width × height × bits / 8',
  'resistor-parallel': '1 / R = Σ(1 / Rᵢ)',
  rms: '√(Σx² / n)',
  entropy: 'H = −Σ p log₂ p',
  combinations: 'n! / (k! × (n − k)!)'
}
export default function Numbers({ e }: { e: Editor }) {
  const { id, text, other } = e
  const keys = fields[id]?.split(',')
  const parts = text
    .trim()
    .split(/[\s,:]+/)
    .filter(Boolean)
  const nums = parts.map(Number)
  const series = nums.length > 1 && nums.length <= 5000 && nums.every(Number.isFinite)
  const max = series ? Math.max(...nums.map(Math.abs)) : 0
  const pref = text.trim().match(/^([+-]?)0([box])([\da-f]+)$/i)
  const precision = Math.min(15, Math.max(1, Number(e.options.precision) || 8))
  if (id === 'postfix')
    return (
      <Row>
        {['+', '-', '*', '/'].map((op) => (
          <Pick key={op} onClick={() => e.edit({ text: (text + ' ' + op).trim() })}>
            Append {op}
          </Pick>
        ))}
        <Pick onClick={() => e.edit({ text: parts.slice(0, -1).join(' ') })}>
          Remove last token
        </Pick>
      </Row>
    )
  if (id === 'base-bytes')
    return (
      <Row>
        {parts.slice(0, 32).map((p, i) => (
          <Pick
            key={String(i) + p}
            onClick={() => {
              const m = [...text.matchAll(/[^\s,:]+/g)][i]
              if (m) e.select(m.index, m.index + p.length)
            }}
          >
            {p} · {p.length / 2} B
          </Pick>
        ))}
      </Row>
    )
  if (id === 'fraction')
    return (
      <div className="grid grid-cols-2 gap-2">
        {(['text', 'other'] as const).map((key) => (
          <div key={key}>
            {['Numerator', 'Denominator'].map((label, i) => {
              const pair = e[key].split('/')
              return (
                <label key={label}>
                  {key === 'text' ? 'A' : 'B'} · {label}
                  <input
                    className={field}
                    value={pair[i] ?? ''}
                    inputMode="numeric"
                    onChange={(ev) => {
                      pair[i] = ev.target.value
                      e.edit({ [key]: pair.join('/') })
                    }}
                  />
                  {i === 1 && pair[i] === '0' && 'Denominator cannot be zero.'}
                </label>
              )
            })}
          </div>
        ))}
      </div>
    )
  if (id === 'rle')
    return (
      <Row>
        {[...text.slice(0, 500).matchAll(/(.)\1*/gu)].slice(0, 32).map((m) => (
          <Pick key={m.index} onClick={() => e.select(m.index, m.index + m[0].length)}>
            {Array.from(m[0])[0]} × {Array.from(m[0]).length}
          </Pick>
        ))}
      </Row>
    )
  if (id === 'base')
    return (
      <>
        <Row>
          {['2', '8', '10', '16', '36'].map((mode) => (
            <Pick key={mode} active={e.mode === mode} onClick={() => e.edit({ mode })}>
              Base {mode}
            </Pick>
          ))}
        </Row>
        {pref && (
          <Pick
            onClick={() =>
              e.edit({
                mode:
                  pref[2].toLowerCase() === 'x' ? '16' : pref[2].toLowerCase() === 'b' ? '2' : '8',
                text: pref[1] + pref[3]
              })
            }
          >
            Use detected 0{pref[2]} prefix
          </Pick>
        )}
        {text &&
          !pref &&
          [...text.slice(0, 4096)].some(
            (v) => /[a-z\d]/i.test(v) && parseInt(v, 36) >= +e.mode
          ) && <p>A digit is outside base {e.mode}. Select the base used in the source.</p>}
      </>
    )
  if (id === 'stack' || id === 'fifo')
    return (
      <Row>
        {(id === 'stack' ? ['push A', 'pop', 'peek'] : ['enqueue A', 'dequeue', 'peek']).map(
          (x) => (
            <Pick key={x} onClick={() => e.edit({ text: [text, x].filter(Boolean).join('\n') })}>
              {x}
            </Pick>
          )
        )}
      </Row>
    )
  const paired = [
    'vectors',
    'correlation',
    'cosine',
    'vector-distance',
    'cross-product',
    'dot-product',
    'weighted-mean',
    'prediction-error'
  ].includes(id)
  return (
    <>
      {formulas[id] && <code>{formulas[id]}</code>}
      {keys && (
        <div className="grid grid-cols-2 gap-2">
          {keys.map((k, i) => (
            <label key={k}>
              {k}
              <input
                className={field}
                inputMode="decimal"
                value={parts[i] ?? ''}
                placeholder={config[id].example.split(/[\s,:]+/)[i]}
                onChange={(a) => {
                  const next =
                    parts.length === keys.length ? parts : config[id].example.split(/[\s,:]+/)
                  next[i] = a.target.value
                  e.edit({ text: next.join(id === 'ratio' ? ':' : ' ') })
                }}
              />
            </label>
          ))}
        </div>
      )}
      {series && !keys && (
        <>
          <p>
            {nums.length} values · min {Math.min(...nums)} · max {Math.max(...nums)} ·{' '}
            {new Set(parts).size} distinct
          </p>
          <div className="flex gap-1 h-20 items-end">
            {nums.slice(0, 60).map((v, i) => (
              <button
                key={String(i) + ':' + v}
                type="button"
                className={
                  'grow min-w-0 rounded-t hover:opacity-80 ' +
                  (v < 0 ? 'bg-(--amber-9)' : 'bg-(--mint-9)')
                }
                style={{ height: Math.max(4, (Math.abs(v) / (max || 1)) * 100) + '%' }}
                title={String(v)}
                aria-label={'Select value ' + (i + 1)}
                onClick={() => {
                  const m = [...text.matchAll(/[^\s,:]+/g)][i]
                  if (m) e.select(m.index, m.index + m[0].length)
                }}
              />
            ))}
          </div>
          {paired && parts.length !== other.trim().split(/[\s,]+/).length && (
            <p className="text-(--amber-11)">Provide {parts.length} values in the second series.</p>
          )}
          {id === 'binary-search' && nums.some((v, i) => i && v < nums[i - 1]) && (
            <Pick
              onClick={() =>
                e.edit({
                  text: parts
                    .slice()
                    .sort((a, b) => +a - +b)
                    .join(' ')
                })
              }
            >
              Sort ascending before search
            </Pick>
          )}
        </>
      )}
      {!keys && /^[+-]?(\d+\.?\d*|\.\d+)$/.test(text.trim()) && Number.isFinite(+text) && (
        <>
          <Range
            name="Display precision"
            min={1}
            max={15}
            value={precision}
            change={(v) => e.set('precision', v)}
          />
          <p>
            Approximation · {Number(text).toPrecision(precision)} ·{' '}
            {Number(text).toExponential(precision - 1)}
          </p>
        </>
      )}
    </>
  )
}

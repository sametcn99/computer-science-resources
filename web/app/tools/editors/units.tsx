import { useState } from 'react'
import { measurements } from '../../../kit/units'
import { field } from '../../start/ui'
import { config } from '../config'
import { Pick, Row, Range, Toggle } from './controls'
import type { Editor } from './session'
export function inputScale(text: string, units: string[]) {
  const match = text.trim().match(/^([+-]?(?:\d+[.,]?\d*|[.,]\d+)(?:e[+-]?\d+)?)\s*(.*)$/i)
  if (!match) return
  const token = match[2].replace(/^u/, 'µ').replace(/ohm/i, 'Ω').replace(/^μ/, 'µ')
  const unit = units.find((u) => u === token)
  if (token && !unit) return
  return { unit, value: match[1].replace(',', '.'), ambiguous: /^\d{1,3},\d{3}$/.test(match[1]) }
}
export default function Units({ e }: { e: Editor }) {
  const [query, find] = useState('')
  const { id, text, mode } = e
  const units = config[id].modes ?? []
  const parsed = inputScale(text, units)
  const digits = Math.min(15, Math.max(1, Math.floor(Number(e.options.precision) || 12)))
  const scientific = e.options.notation === 'Scientific'
  let rows: ReturnType<typeof measurements> = []
  let error = ''
  if (text.trim())
    try {
      rows = measurements(id, text, mode)
    } catch (err) {
      error = err instanceof Error ? err.message : 'Invalid measurement.'
    }
  const convenient = rows.find((r) => Math.abs(r.value) >= 1 && Math.abs(r.value) < 1000)
  return (
    <>
      {parsed && (parsed.unit || text.includes(',')) ? (
        <Row>
          <span>Detected</span>
          <Pick onClick={() => e.edit({ mode: parsed.unit || mode, text: parsed.value })}>
            {parsed.value} {parsed.unit || mode}
          </Pick>
          {parsed.ambiguous && (
            <Pick
              onClick={() =>
                e.edit({ mode: parsed.unit || mode, text: parsed.value.replace('.', '') })
              }
            >
              {parsed.value.replace('.', '')} {parsed.unit || mode}
            </Pick>
          )}
        </Row>
      ) : (
        error && <p className="text-(--amber-11)">{error}</p>
      )}
      <Range
        name="Significant digits"
        min={1}
        max={15}
        value={digits}
        change={(v) => e.set('precision', v)}
      />
      <Toggle name="notation" e={e} label="Notation" values={['Decimal', 'Scientific']} />
      {id === 'temperature' && (
        <Row>
          {['-273.15', '0', '37', '100'].map((text) => (
            <Pick key={text} onClick={() => e.edit({ mode: '°C', text })}>
              {text} °C
            </Pick>
          ))}
        </Row>
      )}
      {id === 'temperature-step' && <p>Temperature difference. No offset is added.</p>}
      {id === 'frequency-hz' && !!rows[0]?.value && <p>Period · {1 / rows[0].value} s</p>}
      {id === 'angle' && rows.length > 0 && (
        <div className="w-20 h-20 rounded-full border-2 border-(--slate-6) grid items-center">
          <div
            className="ml-1/2 w-1/2 h-1 bg-(--mint-9) origin-left"
            style={{ transform: 'rotate(' + (-rows[0].value % 360) + 'deg)' }}
          />
        </div>
      )}
      {rows.length > 0 && (
        <>
          {rows.length > 6 && (
            <input
              className={field}
              aria-label="Find target unit"
              type="search"
              value={query}
              onChange={(ev) => find(ev.target.value)}
              placeholder="Find unit…"
            />
          )}
          <p>Choose a result as the new input. The calculation keeps its full numeric value.</p>
          <div className="grid gap-1 max-h-64 overflow-auto">
            {rows
              .filter((r) => r.unit.toLowerCase().includes(query.toLowerCase()))
              .map(({ unit, value }) => (
                <button
                  type="button"
                  className="flex items-center gap-1 text-left p-2 bg-(--slate-3) rounded-lg hover:text-(--mint-11)"
                  key={unit}
                  onClick={() => e.edit({ mode: unit, text: String(value) })}
                >
                  <span>{unit}</span>
                  {unit === convenient?.unit && (
                    <span className="text-xs ml-1 text-(--mint-11)">1–999</span>
                  )}
                  <span className="font-mono tabular-nums ml-auto">
                    {scientific
                      ? value.toExponential(digits - 1)
                      : String(Number(value.toPrecision(digits)))}
                  </span>
                </button>
              ))}
          </div>
        </>
      )}
    </>
  )
}

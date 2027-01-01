import { useState } from 'react'
import { config } from '../config'
import { field } from '../../start/ui'
import { Row, Pick, Grid } from './controls'
import type { Editor } from './session'

export function interpretations(text: string) {
  if (!/^-?\d+(\.\d{1,3})?$/.test(text.trim())) return []
  return ['Seconds', 'Milliseconds'].flatMap((mode) => {
    const ms = +text * (mode === 'Seconds' ? 1000 : 1)
    return Number.isSafeInteger(ms) && Math.abs(ms) <= 8640000000000000
      ? [{ mode, iso: new Date(ms).toISOString() }]
      : []
  })
}
const zones = ['UTC', 'Europe/Istanbul', 'Europe/London', 'America/New_York', 'Asia/Tokyo']
export function localInstants(wall: string, zone: string) {
  const pivot = Date.parse(wall + 'Z')
  if (!Number.isFinite(pivot)) return []
  const fmt = new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
  const times: string[] = []
  for (let q = -56; q <= 56; q++) {
    const d = new Date(pivot + q * 900000)
    if (fmt.format(d).replace(' ', 'T') === wall) times.push(d.toISOString())
  }
  return times
}
function Zone({ e }: { e: Editor }) {
  const [zone, select] = useState(zones[1]),
    [local, set] = useState('')
  const values = localInstants(local, zone)
  return (
    <>
      <Row>
        {zones.map((z) => (
          <Pick key={z} active={zone === z} onClick={() => select(z)}>
            {z}
          </Pick>
        ))}
      </Row>
      <label>
        Local time in {zone}
        <input
          className={field}
          type="datetime-local"
          value={local}
          onChange={(a) => set(a.target.value)}
        />
      </label>
      {local && !values.length && <p>No matching instant. Check the local clock change.</p>}
      {values.length > 1 && <p>This local time occurs twice. Choose a UTC instant.</p>}
      <Row>
        {values.map((text) => (
          <Pick key={text} onClick={() => e.edit({ text })}>
            {text}
          </Pick>
        ))}
        <Pick
          onClick={() =>
            e.edit({
              other: [...new Set([...e.other.trim().split(/\s+/).filter(Boolean), zone])].join('\n')
            })
          }
        >
          Add selected zone
        </Pick>
      </Row>
    </>
  )
}
export default function Time({ e }: { e: Editor }) {
  const { id, text, other } = e,
    rule = config[id]
  if (id === 'timestamp')
    return (
      <>
        {interpretations(text).map((m) => (
          <Pick key={m.mode} active={e.mode === m.mode} onClick={() => e.edit({ mode: m.mode })}>
            {m.mode} · {m.iso}
          </Pick>
        ))}
        {text.includes('-') && Number.isFinite(Date.parse(text)) && (
          <Pick onClick={() => e.edit({ mode: 'ISO date' })}>Use ISO date</Pick>
        )}
      </>
    )
  if (id === 'zone' || id === 'world-clock') return <Zone e={e} />
  if (id === 'cron' || id === 'cron-human') {
    const parts = (text.trim() || rule.example).split(/\s+/)
    return (
      <>
        <Row>
          {[
            ['Hourly', '0 * * * *'],
            ['Weekdays', '0 9 * * 1-5'],
            ['Monthly', '0 0 1 * *']
          ].map(([k, text]) => (
            <Pick key={k} onClick={() => e.edit({ text })}>
              {k}
            </Pick>
          ))}
        </Row>
        <div className="grid grid-cols-2 gap-2">
          {['Minute', 'Hour', 'Day', 'Month', 'Weekday'].map((k, i) => (
            <label key={k}>
              {k}
              <input
                className={field}
                value={parts[i] ?? ''}
                onChange={(ev) => {
                  parts[i] = ev.target.value
                  e.edit({ text: parts.join(' ') })
                }}
              />
            </label>
          ))}
        </div>
        {id === 'cron' && (
          <label>
            Start after (UTC, optional)
            <input
              className={field}
              type="datetime-local"
              value={e.options.after ?? ''}
              onChange={(ev) => e.set('after', ev.target.value)}
            />
          </label>
        )}
        {parts.length !== 5 && <p>Use exactly five fields.</p>}
      </>
    )
  }
  if (id === 'epoch-list')
    return (
      <Grid
        rows={[
          ['Value', 'Seconds', 'Milliseconds'],
          ...text
            .split('\n')
            .slice(0, 80)
            .map((v) => [v, ...interpretations(v).map((x) => x.iso)])
        ]}
      />
    )
  if (id === 'epoch-snowflake')
    return (
      <Row>
        {/^\d{1,20}$/.test(text) && <code>Time bits · {String(BigInt(text) >> 22n)}</code>}
        <Pick onClick={() => e.select(0, text.length)}>Select decimal ID</Pick>
      </Row>
    )
  if (id === 'ordinal-date' || id === 'week-date') {
    const ordinal = id === 'ordinal-date'
    const parts = text.split(/-W?/)
    return (
      <div className="grid grid-cols-2 gap-2">
        {(ordinal ? ['Year', 'Day of year'] : ['Week year', 'Week', 'Weekday']).map((k, i) => (
          <label key={k}>
            {k}
            <input
              className={field}
              inputMode="numeric"
              value={parts[i] ?? ''}
              onChange={(ev) => {
                parts[i] = ev.target.value
                e.edit({ text: parts[0] + '-' + (ordinal ? '' : 'W') + parts.slice(1).join('-') })
              }}
            />
          </label>
        ))}
      </div>
    )
  }
  if (id === 'excel-date')
    return (
      <Row>
        {['1', '59', '60', '61', '25569'].map((text) => (
          <Pick key={text} onClick={() => e.edit({ text, mode: 'To date' })}>
            Serial {text}
          </Pick>
        ))}
        {text === '60' && <p>Serial 60 is a fictional leap day.</p>}
      </Row>
    )
  if (id === 'epoch-precision')
    return (
      <>
        <p>
          Keep {text.replace(/[^0-9]/g, '').length} digits · integer arithmetic without rounding
        </p>
        <Row>
          {rule.modes?.map((mode) => (
            <Pick key={mode} active={mode === e.mode} onClick={() => e.edit({ mode })}>
              {mode}
            </Pick>
          ))}
        </Row>
      </>
    )
  if (id === 'calendar-ics')
    return (
      <>
        {['Start UTC', 'End UTC'].map((label, i) => {
          const pair = (other || rule.second!).split(' ')
          return (
            <label key={label}>
              {label}
              <input
                className={field}
                type="datetime-local"
                value={pair[i]?.slice(0, 16) ?? ''}
                onChange={(ev) => {
                  pair[i] = ev.target.value + 'Z'
                  e.edit({ other: pair.join(' ') })
                }}
              />
            </label>
          )
        })}
      </>
    )
  const iso = /^\d{4}-\d\d-\d\d/.test(rule.example)
  const instant = rule.example.includes('T')
  const a = Date.parse(text),
    b = Date.parse(other)
  const ambiguous = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  const clock = /^\d\d:\d\d/.test(rule.example)
  return (
    <>
      {iso && ambiguous && (
        <Row>
          {['Day first', 'Month first'].map((label, i) => {
            const day = ambiguous[i ? 2 : 1],
              month = ambiguous[i ? 1 : 2]
            const date = ambiguous[3] + '-' + month.padStart(2, '0') + '-' + day.padStart(2, '0')
            const t = new Date(date + 'T00:00:00Z')
            return Number.isFinite(+t) && t.toISOString().startsWith(date) ? (
              <Pick
                key={label}
                onClick={() => e.edit({ text: date + (instant ? 'T00:00:00Z' : '') })}
              >
                {label} ·{' '}
                {t.toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'UTC'
                })}
              </Pick>
            ) : null
          })}
        </Row>
      )}
      {iso && (
        <label>
          {instant ? 'UTC date and time' : 'Choose date'}
          <input
            type={instant ? 'datetime-local' : 'date'}
            className={field}
            value={text.slice(0, instant ? 16 : 10)}
            onChange={(a) => e.edit({ text: a.target.value + (instant ? 'Z' : '') })}
          />
        </label>
      )}
      {iso && (
        <Row>
          {[-1, 0, 1].map((n) => (
            <Pick
              key={n}
              onClick={() => {
                const ms = n && Number.isFinite(a) ? a : Date.now()
                const d = new Date(ms + n * 86400000)
                if (Number.isFinite(+d))
                  e.edit({ text: d.toISOString().slice(0, instant ? 24 : 10) })
              }}
            >
              {n < 0 ? 'Previous day' : n === 0 ? 'Today UTC' : 'Next day'}
            </Pick>
          ))}
        </Row>
      )}
      {iso && /^\d{4}-\d\d-\d\d/.test(rule.second ?? '') && (
        <>
          <label>
            End date
            <input
              className={field}
              type="date"
              value={other.slice(0, 10)}
              onChange={(ev) => e.edit({ other: ev.target.value + other.slice(10) })}
            />
          </label>
          {Number.isFinite(a) && Number.isFinite(b) && <p>{(b - a) / 86400000} elapsed days</p>}
        </>
      )}
      {clock && (
        <Row>
          {['00:00', '09:00', '12:00', '17:30', '23:59'].map((t) => (
            <Pick key={t} onClick={() => e.edit({ text: t + rule.example.slice(5) })}>
              {t}
            </Pick>
          ))}
        </Row>
      )}
      {id === 'leap-year' && (
        <Row>
          {['1900', '2000', '2024', '2100'].map((text) => (
            <Pick key={text} onClick={() => e.edit({ text })}>
              {text}
            </Pick>
          ))}
        </Row>
      )}

      {id === 'time-offset' && (
        <Row>
          {['-05:00', '+00:00', '+03:00', '+05:45'].map((other) => (
            <Pick key={other} onClick={() => e.edit({ other })}>
              {other}
            </Pick>
          ))}
        </Row>
      )}
    </>
  )
}

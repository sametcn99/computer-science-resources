import { StylePreview } from './style-preview'
import { useState } from 'react'
import { hex, light, parse } from '../../../kit/design'
import { config } from '../config'
import { Row, Range, Pick } from './controls'
import type { Editor } from './session'
const valid = (s: string) => /^#([\da-f]{3}|[\da-f]{6})$/i.test(s)
export function readableColor(fg: string, bg: string, threshold: number) {
  const base = light(bg) + 0.05
  const ratio = (x: string) => Math.max(base / (light(x) + 0.05), (light(x) + 0.05) / base)
  const rgb = parse(fg)
  if (ratio(fg) >= threshold) return fg
  for (let n = 1; n <= 255; n++)
    for (const target of [0, 255]) {
      const trial = hex(rgb.map((c) => c + ((target - c) * n) / 255))
      if (ratio(trial) >= threshold) return trial
    }
}
export default function Design({ e }: { e: Editor }) {
  const { text, other, id } = e
  const [width, set] = useState(560)
  const samples = Array.from(
    text.slice(0, 30000).matchAll(/#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3})\b/gi)
  ).slice(0, 32)
  const color = valid(text) ? text : '#59d5ae',
    bg = valid(other) ? other : '#121824'
  const threshold = e.options.contrast === 'Large' ? 3 : 4.5
  const suggestion = id === 'contrast' ? readableColor(color, bg, threshold) : undefined
  const grid = id === 'css-grid',
    size = Math.max(1, Math.min(2000, Number(text) || 240)),
    gap = Math.max(0, Math.min(200, Number(other) || 0))
  const columns = Math.max(1, Math.floor((width + gap) / (size + gap)))
  const isCss =
    id.startsWith('css-') ||
    ['border', 'shadow', 'fluid-type', 'type-scale', 'svg-placeholder'].includes(id)
  return (
    <>
      {id === 'color-random' && (
        <Range
          name="Swatch count"
          min={1}
          max={64}
          value={Number(text) || 1}
          change={(text) => e.edit({ text })}
        />
      )}
      {samples.length > 0 && (
        <Row>
          {samples.map((m, i) => (
            <label key={m.index} className="inline-flex gap-1 items-center font-mono">
              <input
                type="color"
                aria-label={'Color ' + (i + 1)}
                value={hex(parse(m[0].slice(0, 7)))}
                className="rounded size-9"
                onChange={(a) =>
                  e.edit({
                    text:
                      text.slice(0, m.index) +
                      a.target.value +
                      m[0].slice(7) +
                      text.slice(m.index + m[0].length)
                  })
                }
              />
              {m[0]}
            </label>
          ))}
        </Row>
      )}
      {valid(other) && (
        <label>
          {config[id].other}{' '}
          <input
            type="color"
            value={hex(parse(other))}
            onChange={(ev) => e.edit({ other: ev.target.value })}
          />
        </label>
      )}
      {id === 'color' && samples[0] && valid(text.slice(0, 7)) && (
        <Range
          name="Opacity"
          min={0}
          max={255}
          value={text.length === 9 ? parseInt(text.slice(7), 16) : 255}
          change={(v) =>
            e.edit({ text: hex(parse(text.slice(0, 7))) + (+v).toString(16).padStart(2, '0') })
          }
        />
      )}
      {id === 'contrast' && (
        <>
          <Row>
            {['Normal', 'Large'].map((k) => (
              <Pick
                key={k}
                active={threshold === (k === 'Normal' ? 4.5 : 3)}
                onClick={() => e.set('contrast', k)}
              >
                {k} text
              </Pick>
            ))}
          </Row>
          <div
            className="p-4 rounded-lg"
            style={{ backgroundColor: bg, color, fontSize: threshold === 3 ? 26 : 16 }}
          >
            The quick brown fox
          </div>
          <p>
            {(
              (Math.max(light(color), light(bg)) + 0.05) /
              (Math.min(light(color), light(bg)) + 0.05)
            ).toFixed(2)}
            :1 · target {threshold}:1
          </p>
          {suggestion && color !== suggestion && (
            <Pick onClick={() => e.edit({ text: suggestion })}>
              Use passing foreground {suggestion}
            </Pick>
          )}
        </>
      )}
      {id === 'mix' && (
        <Range
          name="Second color share"
          min={0}
          max={100}
          value={Number(e.options.share ?? parseInt(e.mode, 10))}
          unit="%"
          change={(v) => e.set('share', v)}
        />
      )}
      {id === 'gradient' && e.mode !== 'Radial' && samples.length >= 2 && (
        <Range
          name="Angle"
          min={0}
          max={360}
          value={Number(
            e.options.angle ?? (e.mode === 'To bottom' ? 180 : e.mode === 'Diagonal' ? 135 : 90)
          )}
          unit="°"
          change={(v) => e.set('angle', v)}
        />
      )}
      {id === 'border' &&
        ['Top left', 'Top right', 'Bottom right', 'Bottom left'].map((name, i) => {
          const r = text.trim().split(/\s+/)
          return (
            <Range
              key={name}
              name={name}
              value={parseInt(r[i], 10) || 0}
              min={0}
              max={100}
              change={(v) => {
                const next = [r[0] || '0', r[1] || '0', r[2] || '0', r[3] || '0']
                next[i] = v + 'px'
                e.edit({ text: next.join(' ') })
              }}
            />
          )
        })}
      {isCss && (
        <Range
          name="Preview width"
          min={240}
          max={1440}
          value={width}
          unit=" px"
          change={(v) => set(+v)}
        />
      )}
      {grid && (
        <p>
          {columns} columns at {width}px · next column at {size * (columns + 1) + gap * columns}px
        </p>
      )}
      {id === 'css-bezier' &&
        ['X1', 'Y1', 'X2', 'Y2'].map((name, i) => {
          const p = (text || config[id].example).split(' ')
          return (
            <Range
              key={name}
              name={name}
              value={+p[i] || 0}
              min={i % 2 ? -2 : 0}
              max={i % 2 ? 2 : 1}
              step={0.01}
              change={(v) => {
                p[i] = v
                e.edit({ text: p.join(' ') })
              }}
            />
          )
        })}
      <StylePreview e={e} width={width} />
    </>
  )
}

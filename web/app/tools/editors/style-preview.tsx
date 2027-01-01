import { run as styles } from '../../../kit/styles'
import { run as design } from '../../../kit/design'
import { workerFor } from '../registry'
import type { Editor } from './session'
import { Row, Pick } from './controls'

export function generatedStyle(
  e: Pick<Editor, 'id' | 'text' | 'other' | 'flags' | 'options' | 'mode'>
) {
  const { id, text, other, flags, mode, options } = e
  if (text.length + other.length > 8000 || id === 'color-random' || !text.trim()) return {}
  const worker = workerFor(id)
  const compute = worker === 'styles' ? styles : worker === 'design' ? design : null
  if (!compute) return {}
  try {
    const value = compute({ id, text, other, flags, mode, options })
    return typeof value === 'string' ? { value } : {}
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Check values.' }
  }
}
// Consume declarations produced by our own bounded generators only. Raw CSS,
// HTML and user-provided URLs never reach a style or HTML attribute.
export function StylePreview({ e, width }: { e: Editor; width: number }) {
  const { id, text, other, mode } = e
  const { value = '', error } = generatedStyle(e)
  if (error) return <p className="text-(--amber-11)">{error}</p>
  if (!value) return null
  const get = (key: string) => value.match(new RegExp('(?:^|\\n)\\s*' + key + ': ([^;]+);'))?.[1]
  const numbers = text
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  const [a, b, x, y] = numbers
  const nums = other
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  const [c, d] = nums
  const colors = Array.from(new Set(value.match(/#(?:[\da-f]{8}|[\da-f]{6})\b/gi) ?? []))
  const box = 'bg-(--mint-4) p-4 text-(--mint-11) text-center'
  const items = [1, 2, 3, 4, 5, 6].map((cell) => (
    <div key={cell} className="rounded-lg bg-(--mint-4) p-3 text-center text-(--mint-11)">
      {cell}
    </div>
  ))
  function render() {
    switch (id) {
      case 'css-grid':
        return (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: get('grid-template-columns'),
              gap: get('gap')
            }}
          >
            {items}
          </div>
        )
      case 'css-flex':
        return (
          <div
            style={{
              display: 'flex',
              gap: get('gap'),
              flexFlow: get('flex-flow'),
              alignItems: 'center',
              justifyContent: get('justify-content')
            }}
          >
            {items}
          </div>
        )
      case 'css-columns':
        return (
          <p style={{ columnCount: a, columnGap: c, columnRule: get('column-rule') }}>
            {'A flexible layout lets the reader compare text at different widths. Choose a column count and change the gap to see where lines wrap. '.repeat(
              4
            )}
          </p>
        )
      case 'css-triangle':
        return (
          <div
            className="size-0"
            style={{
              border: get('border'),
              borderTopColor: get('border-top-color'),
              borderBottomColor: get('border-bottom-color'),
              borderLeftColor: get('border-left-color'),
              borderRightColor: get('border-right-color')
            }}
          />
        )
      case 'css-polygon':
        return <div className="size-28 bg-(--mint-9)" style={{ clipPath: get('clip-path') }} />
      case 'css-stripes':
      case 'gradient':
        return <div className="h-24 rounded-lg" style={{ backgroundImage: value }} />
      case 'css-text-shadow':
        return (
          <p className="text-3xl font-bold" style={{ textShadow: get('text-shadow') }}>
            Typography
          </p>
        )
      case 'css-spinner':
        return (
          <div
            className="rounded-full aspect-square motion-safe:animate-spin"
            style={{ width: get('width'), border: get('border'), borderTopColor: 'transparent' }}
          />
        )
      case 'css-focus':
        return (
          <button
            type="button"
            className="rounded-lg m-5 p-3"
            style={{ outline: get('outline'), outlineOffset: get('outline-offset') }}
          >
            Keyboard focus
          </button>
        )
      case 'css-button':
        return (
          <button
            type="button"
            className="hover:brightness-110"
            style={{
              backgroundColor: get('background'),
              borderRadius: get('border-radius'),
              padding: get('padding'),
              border: 'none',
              color: get('color')
            }}
          >
            Sample button
          </button>
        )
      case 'css-media':
        return (
          <Row>
            {[...new Set(numbers)]
              .sort((l, r) => l - r)
              .map((n) => (
                <Pick
                  key={n}
                  active={mode === 'Minimum' ? width >= n : width <= n}
                  onClick={() =>
                    e.select(text.indexOf(String(n)), text.indexOf(String(n)) + String(n).length)
                  }
                >
                  {n}px · {(mode === 'Minimum' ? width >= n : width <= n) ? 'active' : 'inactive'}
                </Pick>
              ))}
          </Row>
        )
      case 'css-sprite':
        return (
          <div>
            <p>
              Row {Math.floor(d / c) + 1} · column {(d % c) + 1} · {get('background-position')}
            </p>
            <div
              className="grid gap-1 my-2"
              style={{ gridTemplateColumns: 'repeat(' + Math.min(20, c) + ', minmax(32px, 1fr))' }}
            >
              {Array.from({ length: Math.min(80, 4 * c) }, (_, i) => {
                const cell = Math.max(0, Math.floor(d / c) - 1) * c + i
                return (
                  <Pick
                    key={cell}
                    active={cell === d}
                    onClick={() => e.edit({ other: c + ' ' + cell })}
                  >
                    {cell}
                  </Pick>
                )
              })}
            </div>
          </div>
        )
      case 'css-bezier':
        return (
          <svg viewBox="0 -55 120 210" className="h-48" role="img" aria-label={value}>
            <rect width="100" height="100" fill="var(--slate-4)" />
            <path
              d={
                'M0 100L' +
                a * 100 +
                ' ' +
                (100 - b * 100) +
                'M100 0L' +
                x * 100 +
                ' ' +
                (100 - y * 100)
              }
              fill="none"
              stroke="currentColor"
              strokeDasharray="3 2"
            />
            <path
              d={
                'M0 100C' +
                a * 100 +
                ' ' +
                (100 - b * 100) +
                ' ' +
                x * 100 +
                ' ' +
                (100 - y * 100) +
                ' 100 0'
              }
              stroke="var(--mint-10)"
              fill="none"
              strokeWidth="2"
            />
            <circle cx={a * 100} cy={100 - b * 100} r="3" fill="currentColor" />
            <circle cx={x * 100} cy={100 - y * 100} r="3" fill="currentColor" />
          </svg>
        )
      case 'fluid-type': {
        const size = Math.min(b, Math.max(a, a + ((b - a) * (width - c)) / (d - c)))
        return (
          <>
            <p>
              {size.toFixed(2)} px at {width} px
            </p>
            <div style={{ fontSize: Math.min(200, size) }}>Responsive text</div>
          </>
        )
      }
      case 'type-scale':
        return (
          <div>
            {Array.from(value.matchAll(/--size-([\w-]+): ([\d.]+)px/g), ([, key, size]) => (
              <div key={key} style={{ fontSize: Math.min(160, +size) }}>
                {key} · {size}px
              </div>
            ))}
          </div>
        )
      case 'svg-placeholder':
        return (
          <div
            className="grid place-items-center"
            style={{
              width: Math.min(width, a),
              aspectRatio: a + '/' + b,
              backgroundColor: colors[0],
              color: colors[1]
            }}
          >
            {a} × {b}
          </div>
        )
      case 'shadow':
      case 'border':
        return (
          <div className="p-10">
            <div
              className={box}
              style={{ boxShadow: get('box-shadow'), borderRadius: get('border-radius') }}
            >
              Card preview
            </div>
          </div>
        )
      case 'contrast':
        return null
      default:
        return colors.length ? (
          <div className="flex h-20">
            {colors.map((v) => (
              <span key={v} className="flex-1" title={v} style={{ backgroundColor: v }} />
            ))}
          </div>
        ) : (
          <code>{value.slice(0, 300)}</code>
        )
    }
  }
  const preview = render()
  return (
    preview && (
      <div className="min-w-0 overflow-auto max-h-80 rounded-xl bg-(--slate-3)">
        <div
          style={{
            width:
              id.startsWith('css-') ||
              id === 'fluid-type' ||
              id === 'svg-placeholder' ||
              id === 'type-scale'
                ? width
                : undefined
          }}
        >
          {preview}
        </div>
      </div>
    )
  )
}

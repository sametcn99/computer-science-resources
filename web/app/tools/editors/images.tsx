import { workerURL } from '../worker-url'
import { ZipButton } from './variants'
import { useEffect, useRef, useState } from 'react'
import { config } from '../config'
import { checkSize } from '../../../kit/pictures'
import { field } from '../../start/ui'
import { type Editor, saveBlob } from './session'
import { Pick, Range, Row, Toggle } from './controls'

function Original({ file, e }: { file: File; e: Editor }) {
  const [url, show] = useState(''),
    [meta, info] = useState(''),
    [alpha, transparent] = useState(false)
  useEffect(() => {
    let alive = true,
      link = ''
    async function load() {
      checkSize(await file.arrayBuffer())
      if (!alive) return
      const bitmap = await createImageBitmap(file)
      if (!alive) {
        bitmap.close()
        return
      }
      const { width, height } = bitmap,
        canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = Math.min(128, height)
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      let hasAlpha = false
      if (ctx) {
        for (let y = 0; y < height && !hasAlpha; y += 128) {
          const lines = Math.min(128, height - y)
          ctx.clearRect(0, 0, width, lines)
          ctx.drawImage(bitmap, 0, y, width, lines, 0, 0, width, lines)
          const rgba = ctx.getImageData(0, 0, width, lines).data
          for (let k = 3; k < rgba.length; k += 4)
            if (rgba[k] !== 255) {
              hasAlpha = true
              break
            }
        }
      }
      bitmap.close()
      transparent(hasAlpha)
      info(
        width +
          ' × ' +
          height +
          ' px · ' +
          (file.size / 1000).toFixed(1) +
          ' kB' +
          (hasAlpha ? ' · transparency' : '')
      )
      link = URL.createObjectURL(file)
      show(link)
    }
    load().catch(() => {
      if (alive) info('Preview unavailable. Check the file type and dimensions.')
    })
    return () => {
      alive = false
      if (link) URL.revokeObjectURL(link)
    }
  }, [file])
  return (
    <div className="grid gap-2">
      {url && (
        <div
          style={{
            backgroundColor: e.mode === 'JPEG' ? e.options.background || '#ffffff' : '#88959b'
          }}
          className="rounded-lg overflow-hidden"
        >
          {/* biome-ignore lint/performance/noImgElement: Original is a bounded, user-provided local file. */}
          <img
            alt="Original artwork"
            className="mx-auto object-contain max-h-48 w-full"
            src={url}
          />
        </div>
      )}
      <p>{meta}</p>
      {alpha && e.mode === 'JPEG' && (
        <p className="text-(--amber-11)">
          JPEG replaces transparent pixels with your background color. Use PNG or WebP to keep
          transparency.
        </p>
      )}
    </div>
  )
}
function Versions({ e }: { e: Editor }) {
  const [formats, select] = useState<string[]>([e.mode]),
    [busy, wait] = useState(false),
    [status, tell] = useState('')
  const [items, display] = useState<{ name: string; url: string; size: number; blob: Blob }[]>([])
  const ref = useRef<Worker | null>(null)
  const timer = useRef(0)
  const options = e.options
  useEffect(
    () => () => {
      ref.current?.terminate()
      clearTimeout(timer.current)
    },
    []
  )
  function stop() {
    clearTimeout(timer.current)
    ref.current?.terminate()
    ref.current = null
    wait(false)
  }
  function run() {
    stop()
    display([])
    wait(true)
    tell('')
    const modes = formats.slice()
    const next = () => {
      const mode = modes.shift()
      if (!mode) {
        stop()
        return
      }
      const w = new Worker(workerURL('pictures'))
      ref.current = w
      timer.current = window.setTimeout(() => {
        stop()
        tell('Encoding timed out. Try a smaller image.')
      }, 30000)
      w.onerror = () => {
        stop()
        tell('This encoder is unavailable.')
      }
      w.onmessage = ({ data }) => {
        if (w !== ref.current || data.ready) return
        clearTimeout(timer.current)
        w.terminate()
        if (data.error) tell(data.error)
        else {
          const url = data.value as string
          display((items) => [
            ...items,
            {
              url,
              size: Math.floor(url.split(',')[1].replace(/=+$/, '').length * 0.75),
              name: 'image.' + mode.toLowerCase(),
              blob: new Blob([Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))], {
                type: 'image/' + mode.toLowerCase()
              })
            }
          ])
        }
        next()
      }
      w.postMessage({ id: e.id, text: e.text, mode, file: e.files[0], other: e.other, options })
    }
    next()
  }
  return (
    <>
      <Row>
        {config[e.id].modes?.map((m) => (
          <Pick
            key={m}
            active={formats.includes(m)}
            onClick={() =>
              select(formats.includes(m) ? formats.filter((x) => x !== m) : [...formats, m])
            }
          >
            {m}
          </Pick>
        ))}
      </Row>
      <Row>
        {busy ? (
          <Pick onClick={stop}>Stop comparison</Pick>
        ) : (
          formats.length > 0 && <Pick onClick={run}>Compare selected formats</Pick>
        )}
      </Row>
      {items.map((item) => (
        <div className="grid gap-2" key={item.name}>
          {/* biome-ignore lint/performance/noImgElement: Worker-generated data URL. */}
          <img src={item.url} className="max-w-full max-h-40 object-contain" alt={item.name} />
          <Pick onClick={() => saveBlob(item.name, item.blob)}>
            Save {item.name} · {(item.size / 1000).toFixed(1)} kB
          </Pick>
        </div>
      ))}
      {!busy && items.length > 1 && <ZipButton name="image-variants" items={items} />}
      {status && <p role="alert">{status}</p>}
    </>
  )
}
export default function Images({ e }: { e: Editor }) {
  const { id, mode, text, other } = e
  const args = config[id]
  const limits: Record<string, [number, number, number?]> = {
    'image-blur': [1, 30],
    'image-dither': [1, 7],
    'image-shift': [1, 20],
    'image-posterize': [2, 255],
    'image-contrast': [-100, 100],
    'image-saturation': [-100, 100],
    'image-brightness': [-100, 100],
    'image-lightness': [-100, 100],
    'image-hue': [0, 360],
    'image-shear': [-1, 1, 0.05],
    'image-seams': [1, 60],
    'image-oil': [1, 5],
    'image-stripes': [1, 100],
    'image-diff': [0, 255],
    avif: [1, 100],
    jxl: [1, 100],
    'png-optimize': [1, 4],
    'image-compare': [1, 100]
  }
  const l = limits[id]
  const jpeg = id === 'image-compress' || id === 'image-convert'
  return (
    <>
      {((args.engine === 'photon' && args.label === 'Output name') ||
        [
          'image-invert',
          'image-grayscale',
          'image-sepia',
          'image-tint',
          'image-threshold'
        ].includes(id)) && (
        <Range
          name="Effect strength"
          min={0}
          max={100}
          unit="%"
          value={Number(e.options.strength ?? 100)}
          change={(s) => e.set('strength', s)}
        />
      )}
      {id === 'image-data' && (
        <Toggle e={e} name="format" label="Report format" values={['Text', 'JSON']} />
      )}
      {id === 'image-histogram' && (
        <Toggle
          e={e}
          name="channel"
          label="Channel"
          values={['Luminance', 'Red', 'Green', 'Blue']}
        />
      )}
      {id === 'image-colors' && (
        <Range
          name="Swatches"
          min={1}
          max={32}
          value={Number(e.options.swatches ?? 8)}
          change={(s) => e.set('swatches', s)}
        />
      )}
      {['image-crop', 'image-avatar'].includes(id) &&
        ['X', 'Y'].map((axis) => (
          <Range
            key={axis}
            name={'Crop focus ' + axis}
            min={0}
            max={100}
            unit="%"
            value={Number(e.options['focus' + axis] ?? 50)}
            change={(s) => e.set('focus' + axis, s)}
          />
        ))}
      {['image-tint', 'image-border', 'image-duotone'].includes(id) && (
        <Row>
          {['Shadows', 'Highlights'].map((label, i) => {
            const target = id === 'image-duotone' ? 'text' : 'other'
            const parts = (e[target] || (target === 'text' ? args.example : (args.second ?? '')))
              .trim()
              .split(/\s+/)
            if (id === 'image-border' && !i)
              return (
                <Range
                  key={label}
                  name="Border width"
                  min={1}
                  max={128}
                  value={Number(parts[0]) || 1}
                  change={(v) => e.edit({ other: v + ' ' + (parts[1] || '#000000') })}
                />
              )
            return (
              <label key={label}>
                {id === 'image-border' ? 'Border' : label}{' '}
                <input
                  type="color"
                  value={/^#[\da-f]{6}$/i.test(parts[i]) ? parts[i] : '#000000'}
                  onChange={(ev) => {
                    parts[i] = ev.target.value
                    e.edit({ [target]: parts.join(' ') })
                  }}
                />
              </label>
            )
          })}
        </Row>
      )}
      {args.engine === 'barcode' && (
        <Toggle e={e} label="Scan effort" name="effort" values={['Thorough', 'Fast']} />
      )}
      {id === 'image-watermark' && (
        <Toggle e={e} label="Position" name="position" values={['Bottom', 'Middle', 'Top']} />
      )}
      {id === 'ocr-region' && (
        <div className="grid grid-cols-2 gap-2">
          {['Left', 'Top', 'Width', 'Height'].map((label, i) => {
            const rect = (text || args.example).trim().split(/[\s,]+/)
            return (
              <label key={label}>
                {label} px
                <input
                  className={field}
                  type="number"
                  min={i > 1 ? 1 : 0}
                  value={rect[i] ?? ''}
                  onChange={(ev) => {
                    rect[i] = ev.target.value
                    e.edit({ text: rect.join(' ') })
                  }}
                />
              </label>
            )
          })}
        </div>
      )}
      {id === 'ocr' && (
        <Row>
          {['English', 'Turkish'].map((mode) => (
            <Pick key={mode} active={mode === e.mode} onClick={() => e.edit({ mode })}>
              {mode} alphabet
            </Pick>
          ))}
        </Row>
      )}
      {['image-rotate', 'image-flip', 'image-favicon', 'image-strip', 'image-exif'].includes(
        id
      ) && (
        <Row>
          {args.modes?.map((mode) => (
            <Pick key={mode} active={mode === e.mode} onClick={() => e.edit({ mode })}>
              {id === 'image-favicon' ? mode + ' × ' + mode : mode}
            </Pick>
          ))}
        </Row>
      )}
      {['qoi', 'image-strip', 'image-exif'].includes(id) && (
        <Pick
          onClick={() =>
            e.edit({ text: e.files[0]?.name.replace(/\.[^.]+$/, '') || 'asset-' + id })
          }
        >
          Use source name
        </Pick>
      )}
      {e.files.map((file, i) => (
        <Original key={String(i) + file.name + file.size + file.lastModified} file={file} e={e} />
      ))}
      {l && (
        <Range
          name={args.label}
          value={Number(text || args.example)}
          min={l[0]}
          max={l[1]}
          step={l[2]}
          change={(text) => e.edit({ text })}
        />
      )}
      {['image-channels', 'image-gamma'].includes(id) &&
        ['Red', 'Green', 'Blue'].map((c, i) => {
          const parts = (text || args.example).split(/\s+/),
            gamma = id === 'image-gamma'
          return (
            <Range
              key={c}
              name={c}
              min={gamma ? 0.1 : -255}
              max={gamma ? 5 : 255}
              step={gamma ? 0.1 : 1}
              value={+parts[i] || 0}
              change={(v) => {
                parts[i] = v
                e.edit({ text: parts.join(' ') })
              }}
            />
          )
        })}
      {['image-opacity', 'image-pixelate', 'image-ascii'].includes(id) && (
        <Row>
          {(id === 'image-opacity'
            ? [0, 25, 50, 75, 100]
            : id === 'image-ascii'
              ? [40, 80, 100, 120]
              : [4, 8, 16, 32, 64]
          ).map((n) => (
            <Pick key={n} active={Number(other) === n} onClick={() => e.edit({ other: String(n) })}>
              {n}
              {id === 'image-opacity' ? '%' : id === 'image-ascii' ? ' columns' : 'px blocks'}
            </Pick>
          ))}
        </Row>
      )}
      {id === 'image-resize' && (
        <Row>
          {[320, 640, 1024, 1920].map((n) => (
            <Pick key={n} active={+other === n} onClick={() => e.edit({ other: String(n) })}>
              {n}px
            </Pick>
          ))}
        </Row>
      )}
      {id === 'image-compress' && (
        <label>
          Maximum kB · leave blank for manual quality
          <input
            className={field}
            min="1"
            max="8000"
            type="number"
            placeholder="200"
            value={e.options.goal ?? ''}
            onChange={(ev) => e.set('goal', ev.target.value)}
          />
        </label>
      )}
      {jpeg && (
        <>
          <label className="flex items-center justify-between">
            JPEG background
            <input
              type="color"
              value={e.options.background || '#ffffff'}
              onChange={(ev) => e.set('background', ev.target.value)}
            />
          </label>
          {text && (
            <Versions
              key={[
                id,
                mode,
                other,
                text,
                e.files[0]?.lastModified,
                e.options.background,
                e.options.goal
              ].join('/')}
              e={e}
            />
          )}
        </>
      )}
      {id === 'image-background' && (
        <input
          type="color"
          aria-label="Pick background"
          value={other || '#ffffff'}
          onChange={(ev) => e.edit({ other: ev.target.value })}
        />
      )}
      {id.startsWith('svg-') && (
        <p>
          <Pick
            onClick={() => {
              const m = text.match(/viewBox="[^"]+"/)
              if (m) e.select(m.index ?? 0, (m.index ?? 0) + m[0].length)
              else e.select(0, text.indexOf('>') + 1)
            }}
          >
            Inspect SVG dimensions
          </Pick>{' '}
          View box · {text.match(/viewBox="([^"]+)"/)?.[1] ?? 'missing'} ·{' '}
          {text.match(/<(path|circle|rect|line|ellipse)\b/g)?.length ?? 0} shapes
        </p>
      )}
    </>
  )
}

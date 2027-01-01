import { Check, FlaskConical, FolderOpen, PackageOpen, Palette, Trash2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { box, chip, field, heading, muted, small } from '../start/ui'
import { initial, initials, marks, themes, type Art, type Picture } from './favicon-art'
import {
  firstLetters,
  extraSizes,
  presets,
  appleIcons,
  appIcons,
  browserIcons,
  extras,
  ico,
  svg,
  manifest,
  type PackageOptions,
  type Preset,
  type Plan
} from './favicon-package'

const control = field + ' mt-1.5'
const label = 'block text-sm text-(--soft) min-w-0'
const section = 'grid gap-4 min-w-0 border-0 border-t border-solid border-(--line) pt-4'
function Color({
  value,
  text,
  update
}: {
  value: string
  text: string
  update: (s: string) => void
}) {
  const [draft, set] = useState<string>()
  return (
    <div className={label}>
      {text}
      <div className={control + ' flex! items-center gap-2 px-2! py-1!'}>
        <input
          aria-label={text + ' picker'}
          className="shrink-0 cursor-pointer size-7 rounded-md overflow-hidden [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-0"
          type="color"
          value={value}
          onChange={(e) => {
            set(undefined)
            update(e.target.value)
          }}
        />
        <input
          spellCheck={false}
          maxLength={7}
          autoComplete="off"
          aria-label={text + ' HEX'}
          className="font-mono! text-sm! w-full min-w-0"
          value={draft ?? value}
          onBlur={() => set(undefined)}
          onChange={(e) => {
            const v = e.target.value
            set(v)
            if (/^#?[\da-f]{6}$/i.test(v)) update('#' + v.replace('#', ''))
          }}
        />
      </div>
    </div>
  )
}
export function Designer({
  art,
  edit,
  name,
  rename,
  picture,
  load,
  reset,
  error,
  reading
}: {
  art: Art
  edit: (patch: Partial<Art>) => void
  name: string
  rename: (s: string) => void
  picture?: Picture
  load: (file?: File) => void
  reset: (example: boolean) => void
  error: string
  reading: boolean
}) {
  const picker = useRef<HTMLInputElement>(null)
  return (
    <section id="icon-art" className={box + ' grid gap-5 content-start'}>
      <div className="flex flex-wrap gap-2 items-center">
        <h2 className={heading + ' mr-auto'}>
          <Palette className="text-(--mint-11)" />
          Artwork
        </h2>
        <button type="button" className={chip} onClick={() => reset(true)}>
          <FlaskConical />
          Use example
        </button>
        <button
          type="button"
          aria-label="Clear"
          title="Clear"
          className={small}
          onClick={() => reset(false)}
        >
          <Trash2 />
          <span className="max-sm:hidden">Clear</span>
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <span className="text-sm font-medium">Quick designs</span>
        <div className="flex gap-2.5 flex-wrap">
          {(['Bolt', 'Bloom', 'Peaks', 'Heart', 'Terminal', 'Stack'] as const).map((mark, i) => {
            const [palette, from, to, ink] = themes[i]
            const title = palette + ' ' + mark
            return (
              <button
                key={mark}
                type="button"
                title={title}
                aria-label={title + ' design'}
                className="size-11 rounded-[24%] hover:scale-105"
                style={{
                  background: 'linear-gradient(135deg,' + from + ',' + to + ')',
                  color: ink
                }}
                onClick={() => edit({ ...initial, source: 'Symbol', mark, from, to, ink })}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7!" fill="currentColor">
                  <path d={marks[mark]} />
                </svg>
              </button>
            )
          })}
        </div>
      </div>
      <label className={label}>
        Application name
        <input
          className={control}
          autoComplete="off"
          name="application"
          maxLength={100}
          value={name}
          onChange={(e) => rename(e.target.value)}
          placeholder="Your app"
        />
      </label>
      <div className="grid gap-3">
        <div className="grid grid-cols-3 gap-2">
          {(['Text', 'Symbol', 'Image'] as const).map((source) => (
            <button
              key={source}
              type="button"
              className={chip + ' min-h-10'}
              aria-pressed={art.source === source}
              onClick={() => edit({ source })}
            >
              {source}
            </button>
          ))}
        </div>
        {art.source === 'Text' && (
          <div className="grid grid-cols-2 gap-3">
            <label className={label}>
              Text or emoji
              <input
                className={control}
                autoComplete="off"
                maxLength={40}
                placeholder={initials(name) || 'Up to 3'}
                value={art.text}
                onChange={(e) => edit({ text: firstLetters(e.target.value, 3) })}
              />
            </label>
            <label className={label}>
              Typeface
              <select
                className={control}
                value={art.font}
                onChange={(e) => edit({ font: e.target.value as Art['font'] })}
              >
                <option value="sans-serif">Sans serif</option>
                <option value="serif">Serif</option>
                <option value="monospace">Mono</option>
              </select>
            </label>
            <p className={muted + ' col-span-full'}>
              Use up to three characters. Leave blank for automatic initials.
            </p>
          </div>
        )}
        {art.source === 'Symbol' && (
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {(Object.keys(marks) as Art['mark'][]).map((mark) => (
              <button
                key={mark}
                title={mark}
                type="button"
                className={chip + ' h-11 px-1!'}
                aria-label={mark + ' symbol'}
                aria-pressed={art.mark === mark}
                onClick={() => edit({ mark })}
              >
                <svg aria-hidden="true" className="size-6!" viewBox="0 0 24 24" fill="currentColor">
                  <path d={marks[mark]} />
                </svg>
              </button>
            ))}
          </div>
        )}
        {art.source === 'Image' && (
          <>
            <input
              ref={picker}
              className="hidden"
              type="file"
              aria-label="Choose local image"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={(e) => {
                if (e.target.files?.length) load(e.target.files[0])
                e.target.value = ''
              }}
            />
            <button
              type="button"
              className="flex gap-3 rounded-xl border border-dashed border-(--mint-7) bg-(--mint-2) p-4 text-left! justify-start! text-(--mint-11)"
              onClick={() => picker.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (e.dataTransfer.files.length) load(e.dataTransfer.files[0])
              }}
            >
              <FolderOpen className="shrink-0" />
              <span className="min-w-0 wrap-anywhere">
                {reading ? 'Reading image…' : (picture?.name ?? 'Choose an image or drop it here')}
                <span className={muted + ' block mt-1'}>
                  {picture
                    ? picture.width + ' × ' + picture.height + ' px · Click to replace'
                    : 'PNG, JPEG, WebP up to 8 MB or simple SVG up to 256 kB'}
                </span>
              </span>
            </button>
            {error && (
              <p role="alert" className="text-(--amber-11) text-sm">
                {error}
              </p>
            )}
            <div className="flex gap-2 items-center flex-wrap">
              {(['Contain', 'Cover'] as const).map((fit) => (
                <button
                  key={fit}
                  type="button"
                  className={chip}
                  aria-pressed={art.fit === fit}
                  onClick={() => edit({ fit })}
                >
                  {fit}
                </button>
              ))}
              {picture && (
                <button type="button" className={small + ' ml-auto'} onClick={() => load()}>
                  <X />
                  Remove image
                </button>
              )}
            </div>
            <p className={muted}>
              Uploaded artwork is converted to pixels, including inside the SVG export.
            </p>
          </>
        )}
      </div>
      <div className={section}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-sm font-medium">Color presets</span>
          <div className="flex flex-wrap gap-2">
            {themes.map(([title, from, to, ink]) => (
              <button
                key={title}
                type="button"
                aria-label={title + ' colors'}
                title={title}
                aria-pressed={
                  art.fill === 'Gradient' && art.from === from && art.to === to && art.ink === ink
                }
                className="size-9 rounded-full border border-transparent aria-pressed:outline-2 aria-pressed:outline-(--mint-9) outline-offset-2 hover:scale-105"
                style={{ background: 'linear-gradient(135deg,' + from + ',' + to + ')' }}
                onClick={() => edit({ from, to, ink, fill: 'Gradient' })}
              >
                {art.fill === 'Gradient' &&
                  art.from === from &&
                  art.to === to &&
                  art.ink === ink && <Check style={{ color: ink }} />}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {(['Solid', 'Gradient', 'Transparent'] as const).map((fill) => (
            <button
              type="button"
              className={chip + ' flex-1'}
              key={fill}
              aria-pressed={art.fill === fill}
              onClick={() => edit({ fill })}
            >
              {fill}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,126px),1fr))] gap-3">
          <Color
            text={art.fill === 'Transparent' ? 'App background' : 'Background'}
            value={art.from}
            update={(from) => edit({ from })}
          />
          {art.fill === 'Gradient' && (
            <Color text="Gradient end" value={art.to} update={(to) => edit({ to })} />
          )}
          {art.source !== 'Image' && (
            <Color text="Foreground" value={art.ink} update={(ink) => edit({ ink })} />
          )}
        </div>
        {art.fill === 'Transparent' && (
          <p className={muted}>
            Browser icons keep transparency. Apple and Android icons use the app background.
          </p>
        )}
      </div>
      <div className={section + ' sm:grid-cols-2 gap-x-7'}>
        {(['padding', 'radius'] as const).map((key) => (
          <label key={key} className={label}>
            <span className="flex gap-2 justify-between">
              {key === 'padding' ? 'Padding' : 'Browser corners'}
              <span className="font-mono text-(--mint-11)">{art[key]}%</span>
            </span>
            <input
              type="range"
              aria-label={key === 'padding' ? 'Padding' : 'Browser corners'}
              className="w-full h-8 m-0 accent-(--mint-9) cursor-pointer"
              min="0"
              max={key === 'padding' ? 40 : 50}
              value={art[key]}
              onChange={(e) => edit({ [key]: Number(e.target.value) })}
            />
          </label>
        ))}
      </div>
    </section>
  )
}

export function Outputs({
  o,
  edit,
  pack
}: {
  o: PackageOptions
  edit: (patch: Partial<PackageOptions>) => void
  pack?: Plan
}) {
  function check(file: string, title: string) {
    const checked = o.selected.includes(file)
    const extra = extraSizes(o.custom)
    const same = browserIcons.find(
      (i) => i.file === file && extra.some((v) => Number(v) === i.size)
    )
    return (
      <label
        key={file}
        title={file}
        className={
          chip +
          ' cursor-pointer px-2.5! gap-2! has-checked:border-(--mint-7) has-checked:bg-(--mint-2) has-checked:text-(--mint-11)'
        }
      >
        <input
          className="size-4 cursor-pointer m-0 accent-(--mint-9)"
          type="checkbox"
          aria-label={file}
          checked={checked || !!same}
          onChange={(e) =>
            edit({
              selected: e.target.checked
                ? [...o.selected, file]
                : o.selected.filter((f) => f !== file),
              ...(same ? { custom: extra.filter((v) => Number(v) !== same.size).join(', ') } : {})
            })
          }
        />
        {title}
      </label>
    )
  }
  return (
    <section id="icon-files" className={box + ' grid gap-4 content-start'}>
      <div className="flex gap-2 items-center justify-between">
        <h2 className={heading}>
          <PackageOpen className="text-(--mint-11)" />
          Output files
        </h2>
        <span className={muted + ' tabular-nums'} aria-live="polite">
          {pack ? pack.count + ' selected' : 'Customize'}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(presets) as Preset[]).map((p) => (
          <button
            type="button"
            key={p}
            className={chip}
            aria-pressed={
              !o.custom &&
              o.selected.length === presets[p].length &&
              presets[p].every((f) => o.selected.includes(f))
            }
            onClick={() => edit({ selected: presets[p], custom: '' })}
          >
            {p}
          </button>
        ))}
      </div>
      <div className={section}>
        <div className="grid gap-2 min-w-0">
          <h3 className="text-sm font-medium">Browser</h3>
          <div className="flex flex-wrap gap-2">
            {check(ico, 'ICO · 16, 32, 48')}
            {check(svg, 'SVG')}
          </div>
          <div className="flex flex-wrap gap-2">
            {browserIcons.map((i) => check(i.file, i.size + ' px'))}
          </div>
          <label className={label + ' flex gap-2.5 items-center flex-wrap mt-1'}>
            Extra PNG sizes
            <input
              aria-label="Extra PNG sizes"
              autoComplete="off"
              className={field + ' min-w-32! flex-1 text-sm!'}
              maxLength={60}
              placeholder="72, 144, 384"
              value={o.custom}
              onChange={(e) => edit({ custom: e.target.value })}
            />
            <span className="text-xs">8–1024 px</span>
          </label>
        </div>
        {(['Apple touch', 'Android / PWA', 'Maskable'] as const).map((group, index) => (
          <div className="flex flex-wrap items-center gap-2" key={group}>
            <h3 className="text-sm font-medium sm:min-w-32 max-sm:basis-full">{group}</h3>
            {(index === 0
              ? appleIcons
              : appIcons.filter((i) => i.face === (index === 1 ? 'app' : 'mask'))
            ).map((i) => check(i.file, i.size + ' px'))}
          </div>
        ))}
      </div>
      <div className={section + ' gap-2!'}>
        <h3 className="text-sm font-medium">Installation files</h3>
        <div className="flex flex-wrap gap-2">{extras.map((f) => check(f, f))}</div>
      </div>
      <details className="min-w-0 rounded-lg border border-solid border-(--line) bg-(--slate-1) px-3.5 py-1">
        <summary className="cursor-pointer py-2.5 text-sm font-medium">
          Paths, theme and manifest settings
        </summary>
        <div className="grid gap-3 py-3 sm:grid-cols-2">
          <label className={label}>
            Icon folder
            <input
              autoComplete="off"
              className={control}
              value={o.path}
              maxLength={200}
              onChange={(e) => edit({ path: e.target.value })}
              placeholder="/icons/"
            />
          </label>
          <Color text="Theme color" value={o.theme} update={(theme) => edit({ theme })} />
          {o.selected.includes(manifest) && (
            <>
              <label className={label}>
                Start URL
                <input
                  autoComplete="off"
                  className={control}
                  value={o.start}
                  maxLength={200}
                  onChange={(e) => edit({ start: e.target.value })}
                />
              </label>
              <label className={label}>
                Short name
                <input
                  autoComplete="off"
                  className={control}
                  value={o.short}
                  maxLength={32}
                  placeholder="Automatic"
                  onChange={(e) => edit({ short: e.target.value })}
                />
              </label>
              <label className={label}>
                Display mode
                <select
                  className={control}
                  value={o.display}
                  onChange={(e) => edit({ display: e.target.value })}
                >
                  {['standalone', 'minimal-ui', 'fullscreen', 'browser'].map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>
      </details>
    </section>
  )
}

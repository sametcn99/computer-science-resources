import { lazy, Suspense, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { muted } from '../../start/ui'
import { tools, workerFor, type Category } from '../registry'
import { config } from '../config'
import { Lines, Pick, Range, Row } from './controls'
import { Toolbar, type Editor } from './session'
import { privateTool } from './storage'

import { Live } from './live'
const categories = {
  Data: lazy(() => import('./data').then((m) => ({ default: m.Data }))),
  Code: lazy(() => import('./code')),
  Files: lazy(() => import('./files')),
  Text: lazy(() => import('./text')),
  Numbers: lazy(() => import('./numbers')),
  Web: lazy(() => import('./web')),
  Images: lazy(() => import('./images')),
  Units: lazy(() => import('./units')),
  Create: lazy(() => import('./create')),
  Design: lazy(() => import('./design')),
  Encoding: lazy(() => import('./encoding')),
  Time: lazy(() => import('./time'))
} satisfies Partial<Record<Category, React.ComponentType<{ e: Editor }>>>
export function Panel({ e }: { e: Editor }) {
  const { id, text, other } = e
  const [, name, description, category] = tools.find((t) => t[0] === id)!
  const Specific = (categories as Partial<Record<Category, React.ComponentType<{ e: Editor }>>>)[
    category
  ]
  const args = config[id],
    worker = workerFor(id)
  const [collapsed, collapse] = useState(false)
  const binary = worker === 'pictures' || (worker === 'files' && id !== 'file-recover')
  const isSimple = !binary && !args.file && !privateTool(id)
  const check = other || args.second || ''
  const number =
    args.other &&
    !privateTool(id) &&
    args.second &&
    /^-?\d+(\.\d+)?$/.test(args.second) &&
    /^-?\d+(\.\d+)?$/.test(check)
  const [low, high] = (
    args.other?.match(/(\d+(?:\.\d+)?)\s*(?:–|to|-)\s*(\d+(?:\.\d+)?)/)?.slice(1) ?? []
  ).map(Number)
  const canSlide =
    number &&
    id !== 'json-chunks' &&
    args.engine !== 'video' &&
    Number.isFinite(+check) &&
    Math.abs(+check) < 1000000
  const max = high > low ? high : Math.max(10, Math.abs(Number(args.second) || 50) * 2, +check)
  const min = high > low ? low : Math.min(0, +check)
  return (
    <div className="grid gap-3 min-w-0">
      <Toolbar e={e} />
      <section className="min-w-0 rounded-xl border border-(--slate-6) bg-(--slate-1)">
        <button
          type="button"
          className="flex items-center gap-2 text-left w-full py-3 px-3 text-sm font-medium text-(--mint-11)"
          aria-expanded={!collapsed}
          onClick={() => collapse(!collapsed)}
        >
          <SlidersHorizontal size={16} />
          {name}
          <span className="ml-auto text-xs text-(--soft)">{collapsed ? 'Show' : 'Hide'}</span>
        </button>
        <fieldset
          data-editor={id}
          disabled={e.busy}
          className={
            collapsed
              ? 'hidden'
              : 'min-w-0 border-0 m-0 pt-0 px-3 pb-3 gap-3 grid grid-cols-1 [&>*]:min-w-0 text-[13px] text-(--soft) wrap-anywhere'
          }
        >
          {!text && !e.files.length && <p>{description}</p>}
          {canSlide && (
            <Range
              name={args.other! + ' adjustment'}
              value={Number(check)}
              min={min}
              max={max}
              step={check.includes('.') || args.second?.includes('.') ? 0.01 : 1}
              change={(other) => e.edit({ other })}
            />
          )}
          {Specific && (
            <Suspense fallback={<p className={muted}>Preparing controls…</p>}>
              <Specific key={e.revision} e={e} />
            </Suspense>
          )}
          {isSimple &&
            !!text &&
            text.length <= 100000 &&
            category !== 'Data' &&
            category !== 'Units' && (
              <details>
                <summary className="cursor-pointer">
                  Inspect input · {new TextEncoder().encode(text).length} bytes
                </summary>
                <div className="grid gap-2 mt-2">
                  <Row>
                    {text !== text.trim() && (
                      <Pick onClick={() => e.edit({ text: text.trim() })}>Trim edges</Pick>
                    )}
                    {text !== text.normalize('NFC') && (
                      <Pick onClick={() => e.edit({ text: text.normalize('NFC') })}>
                        Normalize Unicode
                      </Pick>
                    )}
                    <Pick onClick={() => e.select(0, text.length)}>Select source</Pick>
                    {args.other && other && (
                      <Pick onClick={() => e.edit({ text: other, other: text })}>Swap fields</Pick>
                    )}
                  </Row>
                  <Lines e={e} />
                </div>
              </details>
            )}
          {!collapsed && <Live e={e} />}
        </fieldset>
      </section>
    </div>
  )
}

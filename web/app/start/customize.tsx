import * as Dialog from '@radix-ui/react-dialog'
import { Orbit, X } from 'lucide-react'
import { useState, lazy, Suspense } from 'react'
import { countAction } from '../discovery/device'
import { notify } from '../notice'
import { presets, layout, widgets, available } from './widget-registry'
import { action, chip, field, muted, small } from './ui'
import { defaults, toggleChoice, updateStart, useStart, readStart } from './preferences'
import { forget } from './activity'
import { Sortable } from './reorder'
import { Interests } from './interests'
import LinkEditor from './link-editor'

const Transfer = lazy(() => import('./portability'))
export type Drawer = 'Layout' | 'Shortcuts' | 'Interests' | 'Activity' | 'Transfer'
export default function Customize({
  tab,
  close,
  focus
}: {
  tab: Drawer
  close: () => void
  focus: HTMLElement | null
}) {
  const { value: prefs, invalid, temporary } = useStart()
  const [panel, set] = useState<Drawer>(tab)
  const [draft, edit] = useState(prefs.layout)
  const [reset, confirm] = useState(false)
  const [message, say] = useState('')
  const [base] = useState(prefs.layout)
  function apply() {
    const old = readStart().value.layout
    if (JSON.stringify(old) !== JSON.stringify(base)) {
      say('Layout changed in another tab. Reopen Customize to continue.')
      return
    }
    if (JSON.stringify(old) === JSON.stringify(draft)) {
      close()
      return
    }
    if (!updateStart({ layout: draft })) {
      say('Could not apply this layout.')
      return
    }
    countAction('start_widget_customized')
    close()
    notify('Start layout updated', () => updateStart({ layout: old }), 'start-layout')
  }
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-40" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            focus?.focus()
          }}
          className="fixed top-0 right-0 z-50 w-[min(460px,100%)] h-dvh flex flex-col bg-(--slate-2) shadow-2xl border-l border-solid border-(--line) text-sm"
        >
          <div className="px-5 pt-4 pb-3 border-b border-solid border-(--line)">
            <div className="flex items-center justify-between mb-2">
              <Dialog.Title className="text-xl font-semibold tracking-tight">
                Customize Start
              </Dialog.Title>
              <Dialog.Close aria-label="Close customization" className={small}>
                <X />
              </Dialog.Close>
            </div>
            <div className="flex flex-wrap gap-1">
              {(['Layout', 'Shortcuts', 'Interests', 'Activity', 'Transfer'] as const).map((t) => (
                <button
                  type="button"
                  key={t}
                  aria-pressed={panel === t}
                  className={chip + ' px-2!'}
                  onClick={() => set(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          {temporary && (
            <p role="status" className="p-4 text-(--amber-11)">
              Changes may only last for this page.
            </p>
          )}
          <div className="flex-1 min-h-0 p-5 overflow-y-auto overscroll-contain" key={panel}>
            {invalid ? (
              <>
                <p role="alert">
                  Start settings could not be read. Changes are blocked to preserve your data. Reset
                  only if you want to discard these settings.
                </p>
                <button
                  type="button"
                  className={chip}
                  onClick={() => {
                    if (!reset) confirm(true)
                    else if (updateStart(defaults, true, true)) close()
                  }}
                >
                  {reset ? 'Confirm reset' : 'Reset damaged settings'}
                </button>
              </>
            ) : panel === 'Layout' ? (
              <>
                <fieldset className="min-w-0 border-0 p-0 mb-5">
                  <legend className="font-semibold mb-2">Background</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Glow', 'Dusk', 'Plain'] as const).map((background) => (
                      <label
                        key={background}
                        className="cursor-pointer overflow-hidden rounded-xl border border-solid border-(--slate-6) hover:border-(--mint-8) has-checked:border-(--mint-9) has-checked:bg-(--mint-3) has-checked:text-(--mint-11) focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--mint-9)"
                      >
                        {background === 'Glow' ? (
                          <span
                            aria-hidden="true"
                            className="flex items-center justify-center h-12 bg-[radial-gradient(ellipse_at_bottom,#237264,#101919_85%)] text-(--mint-9)"
                          >
                            <Orbit className="size-7!" />
                          </span>
                        ) : background === 'Dusk' ? (
                          <span
                            aria-hidden="true"
                            className="block h-12 bg-[url('/editorial/start-lake.webp')] bg-cover bg-center saturate-65 -hue-rotate-33"
                          />
                        ) : (
                          <span aria-hidden="true" className="block h-12 bg-(--slate-1)" />
                        )}
                        <span className="flex items-center justify-center gap-1.5 py-2 text-[13px]">
                          <input
                            type="radio"
                            name="start-background"
                            className="accent-(--mint-9)"
                            checked={draft.background === background}
                            onChange={() => edit({ ...draft, background })}
                          />
                          {background}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <h3 className="font-semibold mb-2">Preview a preset</h3>
                <div className="flex gap-2 flex-wrap">
                  {Object.keys(presets).map((name) => (
                    <button
                      key={name}
                      className={chip}
                      type="button"
                      aria-pressed={JSON.stringify(draft.visible) === JSON.stringify(presets[name])}
                      onClick={() => edit({ ...layout(name), background: draft.background })}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <fieldset
                  className="my-4 grid grid-cols-2 gap-1 text-xs border-0 p-0"
                  aria-label="Layout preview"
                >
                  {draft.order
                    .filter((w) => draft.visible.includes(w) && available(w, true))
                    .map((w) => (
                      <div
                        key={w}
                        className={
                          'p-2 text-center rounded-md bg-(--mint-3) text-(--mint-11) ' +
                          (widgets[w][1] === 'wide' ? 'col-span-2' : '')
                        }
                      >
                        {widgets[w][0]}
                      </div>
                    ))}
                </fieldset>
                <div className="grid grid-cols-2 mb-4">
                  {(['clock', 'date', 'greeting', 'compact'] as const).map((k) => (
                    <label key={k} className="flex gap-2 items-center capitalize min-h-10">
                      <input
                        type="checkbox"
                        checked={draft[k]}
                        onChange={() => edit({ ...draft, [k]: !draft[k] })}
                      />
                      {k}
                    </label>
                  ))}
                </div>
                <h3 className="mt-6 font-semibold">Widgets</h3>
                <p className={muted}>Drag the handles or use the arrows to move a section.</p>
                <Sortable
                  items={draft.order}
                  label={(id) => widgets[id][0]}
                  update={(order) => edit({ ...draft, order })}
                >
                  {(id) => (
                    <label className="flex gap-2 items-center flex-1 min-w-0 min-h-10">
                      <input
                        type="checkbox"
                        disabled={!available(id, true)}
                        checked={draft.visible.includes(id)}
                        onChange={() =>
                          edit({ ...draft, visible: toggleChoice(draft.visible, id) })
                        }
                      />
                      {widgets[id][0]}
                    </label>
                  )}
                </Sortable>
              </>
            ) : panel === 'Shortcuts' ? (
              <LinkEditor prefs={prefs} />
            ) : panel === 'Transfer' ? (
              <Suspense fallback="Opening settings…">
                <Transfer prefs={prefs} />
              </Suspense>
            ) : panel === 'Interests' ? (
              <Interests selected={prefs.interests} done={close} />
            ) : (
              <>
                <p className={muted}>
                  Optional activity stays on this device. Pausing stops collection. Clear each list
                  separately. Library history and visit times have their own controls.
                </p>
                {(['history', 'searches', 'insights'] as const).map((k) => (
                  <div className="flex flex-wrap gap-2 my-4" key={k}>
                    <label className="flex-1 min-w-0 flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={prefs[k]}
                        onChange={() => updateStart({ [k]: !prefs[k] })}
                      />
                      {
                        {
                          history: 'Remember recent links and topics',
                          searches: 'Remember submitted searches',
                          insights: 'Collect local reading insights'
                        }[k]
                      }
                    </label>
                    <button
                      type="button"
                      className={small}
                      onClick={() => {
                        forget(k)
                        say('Cleared ' + k + '.')
                      }}
                    >
                      Clear {k}
                    </button>
                  </div>
                ))}
                <label>
                  Weekly reading goal (0 turns it off)
                  <input
                    className={field}
                    type="number"
                    min={0}
                    max={999}
                    value={prefs.goal || ''}
                    placeholder="0"
                    onChange={(e) => updateStart({ goal: Number(e.target.value) })}
                  />
                </label>
                <p className={muted + ' mt-3'}>
                  Continue keeps the last 30 items. Your week uses up to 28 days. Show it in Layout
                  to see progress.
                </p>
                <a className={small} href="/profile">
                  Manage library history →
                </a>
              </>
            )}
            <p role="status">{message}</p>
          </div>
          {panel === 'Layout' && !invalid && (
            <div className="flex flex-wrap gap-2 justify-end p-4 border-t border-solid border-(--line)">
              <button type="button" className={small + ' mr-auto'} onClick={() => edit(layout())}>
                Reset layout
              </button>
              <Dialog.Close className={chip}>Cancel</Dialog.Close>
              <button type="button" className={action} onClick={apply}>
                Apply layout
              </button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

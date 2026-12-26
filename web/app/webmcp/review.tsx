import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ComparisonTable } from '../profile/comparison-table'
import { change, useProfile } from '../profile/state'
import { download } from '../profile/local'
import { notify } from '../notice'
import type { Proposal } from './catalog-tools'

export default function Review({ proposal, close }: { proposal: Proposal; close: () => void }) {
  const { kind, name, items, tasks } = proposal
  const [title, setTitle] = useState(name)
  const compare = kind === 'comparison'
  const existing = useProfile((s) => s.prefs.compared.length)
  const duplicate = useProfile((s) => s.prefs.collections.some((c) => c.name === title.trim()))
  const ready = useProfile((s) => s.ready && !s.failed)
  function save() {
    const { prefs } = useProfile.getState()
    if (!compare && (!title.trim() || prefs.collections.some((c) => c.name === title.trim())))
      return
    if (
      compare &&
      prefs.compared.length &&
      !window.confirm('Replace the current comparison with this selection?')
    )
      return
    if (
      !change(
        compare
          ? { ...prefs, compared: items }
          : {
              ...prefs,
              collections: [
                ...prefs.collections,
                { name: title.trim(), urls: items.map((r) => r.url) }
              ],
              items: { ...prefs.items, ...Object.fromEntries(items.map((r) => [r.url, r])) }
            }
      )
    )
      return
    close()
    notify(compare ? 'Comparison saved' : 'Collection saved', 'success')
  }
  function exportPlan() {
    download(
      [
        title,
        ...items.map((r, i) => i + 1 + '. ' + r.name + '\n' + r.url + '\n' + tasks?.[i])
      ].join('\n\n'),
      'study-plan.txt'
    )
  }
  return (
    <Dialog.Root
      open
      onOpenChange={(value) => {
        if (!value) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 bg-black/65 backdrop-blur-[3px]" />
        <Dialog.Content className="@container fixed top-1/2 left-1/2 z-31 max-h-[88dvh] w-[min(860px,94vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-solid border-(--slate-7) bg-(--slate-2) p-5 shadow-xl wrap-anywhere">
          <div className="mb-2 text-xs font-semibold tracking-widest uppercase text-(--violet-11)">
            Agent preview · Unsaved
          </div>
          <Dialog.Title className="text-xl font-semibold">
            {compare ? 'Compare resources' : kind === 'plan' ? 'Study plan' : 'Collection'}
          </Dialog.Title>
          <Dialog.Description className="mt-2! text-(--soft)">
            {compare
              ? 'Check the selection before saving. Unknown fields have no recorded evidence.'
              : tasks
                ? 'Download the complete plan as text. Saving a collection keeps the resources in order without the tasks.'
                : 'Review these resources before saving them to your local profile.'}
          </Dialog.Description>
          {compare ? (
            <ComparisonTable items={items} />
          ) : (
            <>
              <label className="mt-4 grid gap-2">
                Collection name
                <input
                  maxLength={60}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="min-w-0 rounded-lg border border-solid border-(--slate-7) p-3"
                />
              </label>
              {duplicate && (
                <p role="alert" className="text-(--amber-11)">
                  Choose an unused collection name.
                </p>
              )}
              <ol className="grid list-none gap-2 p-0">
                {items.map((item, i) => (
                  <li key={item.url} className="rounded-xl bg-(--slate-3) p-4">
                    <span className="text-xs text-(--soft)">
                      {tasks ? 'Session' : 'Resource'} {i + 1} · {item.price}
                    </span>
                    <a
                      href={'/resource/' + item.slug}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="my-1 w-fit font-semibold text-(--accent) hover:underline"
                    >
                      {item.name} ↗
                    </a>
                    {tasks && <p>{tasks[i]}</p>}
                  </li>
                ))}
              </ol>
            </>
          )}
          {!ready && <p role="status">Local profile unavailable. Check browser storage.</p>}
          <div className="mt-5 flex flex-wrap justify-end gap-2 [&_button]:min-h-10 [&_button]:rounded-lg [&_button]:px-4 [&_button]:font-semibold">
            <Dialog.Close className="hover:bg-(--slate-4)">Discard</Dialog.Close>
            {tasks && (
              <button type="button" onClick={exportPlan} className="bg-(--slate-4)">
                Download plan
              </button>
            )}
            <button
              type="button"
              disabled={!ready || (!compare && (!title.trim() || duplicate))}
              className="bg-(--accent) text-(--mint-1) disabled:opacity-50"
              onClick={save}
            >
              {compare ? (existing ? 'Replace comparison' : 'Save comparison') : 'Save collection'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

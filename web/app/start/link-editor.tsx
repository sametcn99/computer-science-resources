import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { type Preferences, type Shortcut, shortcut, updateStart } from './preferences'
import { action, chip, field, muted, small } from './ui'
import { Sortable } from './reorder'
import { mergeLinks, packs, suggest } from './shortcuts'
export default function LinkEditor({ prefs }: { prefs: Preferences }) {
  const { links } = prefs
  const [editing, edit] = useState<string>()
  const [draft, set] = useState<Shortcut>({ name: '', url: '', icon: '' })
  const [undo, keep] = useState<Shortcut[]>()
  const [message, say] = useState('')
  const [pack, choose] = useState(suggest(prefs.interests))
  const next = mergeLinks(links, packs[pack])
  function change(rows: Shortcut[]) {
    if (rows.length > 50 || !updateStart({ links: rows })) {
      say('Use up to 50 distinct URLs.')
      return
    }
    keep(links)
    say('Quick links updated.')
    edit(undefined)
    set({ name: '', url: '', icon: '' })
  }
  return (
    <div>
      <p className={muted}>
        Changes here apply immediately. Use a short label or emoji for the icon. No icon requests
        are sent to these sites.
      </p>
      <form
        className="grid gap-3 mt-4"
        onSubmit={(e) => {
          e.preventDefault()
          const result = shortcut.safeParse({ ...draft, url: draft.url.trim() })
          if (!result.success) {
            say('Enter a name and a complete HTTP or HTTPS URL without credentials.')
            return
          }
          const row = { ...result.data, url: new URL(result.data.url).href }
          if (links.some((r) => r.url !== editing && new URL(r.url).href === row.url)) {
            say('This URL already has a shortcut.')
            return
          }
          change(editing ? links.map((l) => (l.url === editing ? row : l)) : [...links, row])
        }}
      >
        <div className="flex gap-2">
          <label className="flex-1 min-w-0">
            Name
            <input
              className={field}
              required
              maxLength={60}
              value={draft.name}
              onChange={(e) => set({ ...draft, name: e.target.value })}
            />
          </label>
          <label className="w-20">
            Icon
            <input
              className={field}
              maxLength={8}
              value={draft.icon ?? ''}
              onChange={(e) => set({ ...draft, icon: e.target.value })}
            />
          </label>
        </div>
        <label>
          URL
          <input
            className={field}
            placeholder="https://"
            required
            type="url"
            maxLength={4096}
            value={draft.url}
            onChange={(e) => set({ ...draft, url: e.target.value })}
          />
        </label>
        <button className={action} type="submit">
          {editing ? 'Save shortcut' : 'Add shortcut'}
        </button>
        {editing && (
          <button
            type="button"
            className={chip}
            onClick={() => {
              edit(undefined)
              set({ name: '', url: '', icon: '' })
            }}
          >
            Cancel edit
          </button>
        )}
      </form>
      <div className="flex items-center min-h-10 gap-2">
        <span role="status" className={muted}>
          {message}
        </span>
        {undo && (
          <button
            type="button"
            className={small}
            onClick={() => {
              updateStart({ links: undo })
              keep(undefined)
              say('Change undone.')
            }}
          >
            Undo
          </button>
        )}
      </div>
      <Sortable items={links} update={change} label={(i) => i.name}>
        {(row) => (
          <>
            <span className="truncate flex-1" title={row.url}>
              {row.name}
            </span>
            <button
              type="button"
              className={small}
              aria-label={'Edit ' + row.name}
              onClick={(e) => {
                set(row)
                edit(row.url)
                e.currentTarget.closest('[role=dialog]')?.querySelector('input')?.focus()
              }}
            >
              <Pencil />
            </button>
            <button
              type="button"
              className={small}
              aria-label={'Remove ' + row.name}
              onClick={() => change(links.filter((l) => l !== row))}
            >
              <Trash2 />
            </button>
          </>
        )}
      </Sortable>
      <label className="block mt-6">
        Shortcut packs
        <select value={pack} className={field} onChange={(e) => choose(e.target.value)}>
          {Object.keys(packs).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <p className={muted + ' my-3'}>
        {packs[pack]
          .map((r) => r.name + (links.some((l) => l.url === r.url) ? ' (already added)' : ''))
          .join(' · ')}
      </p>
      <button
        type="button"
        disabled={next.length === links.length || next.length > 50}
        className={chip}
        onClick={() => change(next)}
      >
        Add {next.length - links.length} new shortcuts
      </button>
    </div>
  )
}

import { Plus, Ellipsis } from 'lucide-react'
import { useState } from 'react'
import { countAction } from '../../discovery/device'
import { type Shortcut, updateStart } from '../preferences'
import { move } from '../widget-registry'
import { small } from '../ui'
import { Mark } from '../../mark'
export function Links({ links, edit }: { links: Shortcut[]; edit?: () => void }) {
  const [expanded, expand] = useState(false)
  const [drag, setDrag] = useState(-1)
  return (
    <nav
      aria-label="Quick links"
      className="flex flex-wrap justify-center gap-1.5 sm:gap-2 min-h-10"
    >
      {(expanded ? links : links.slice(0, 6)).map(({ url, name, icon }, i) => (
        <a
          key={url}
          draggable={!!edit}
          onDragStart={() => setDrag(i)}
          onDragEnd={() => setDrag(-1)}
          onDragOver={(e) => {
            if (drag >= 0) e.preventDefault()
          }}
          onDrop={(e) => {
            e.preventDefault()
            if (edit && drag >= 0) updateStart({ links: move(links, drag, i) })
            setDrag(-1)
          }}
          href={url}
          rel="noreferrer"
          className="gap-2 rounded-full pl-1.5 pr-3 py-1 text-[13px] font-medium text-(--slate-12) bg-(--slate-3) hover:bg-(--slate-5) border border-solid border-(--slate-5) max-w-[152px] min-w-0"
          onClick={() => countAction('start_quick_link_opened')}
          onAuxClick={(e) => {
            if (e.button === 1) countAction('start_quick_link_opened')
          }}
        >
          <span
            className="grid place-items-center text-xs font-bold font-mono rounded-full bg-(--slate-1) text-(--mint-11) size-6 shrink-0 overflow-hidden [&_.brand]:size-[17px]! [&_.initial]:size-6! [&_.initial]:text-[13px]!"
            aria-hidden
          >
            {icon || <Mark row={{ name, url }} local />}
          </span>
          <span className="truncate">{name}</span>
        </a>
      ))}
      {links.length > 6 && (
        <button
          type="button"
          className={small}
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          <Ellipsis />
          {expanded ? 'Less' : links.length - 6 + ' more'}
        </button>
      )}
      {edit && (
        <button
          type="button"
          aria-label="Edit quick links"
          className={small + ' rounded-full! bg-(--slate-3)'}
          onClick={edit}
        >
          <Plus /> {links.length === 0 ? 'Add shortcut' : null}
        </button>
      )}
    </nav>
  )
}

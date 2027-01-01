import { Plus, Ellipsis } from 'lucide-react'
import { useState } from 'react'
import { countAction } from '../../discovery/device'
import { type Shortcut, updateStart } from '../preferences'
import { move } from '../widget-registry'
import { small } from '../ui'
import { Mark } from '../../mark'
function Brand({ url, name }: Shortcut) {
  const host = new URL(url).hostname
  if (host === 'developer.mozilla.org')
    return (
      <b className="start-mdn">
        M<span>_</span>
      </b>
    )
  if (host === 'www.npmjs.com') return <b className="start-npm">n</b>
  if (host === 'stackoverflow.com')
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" strokeWidth="2.35" stroke="#ff994f">
        <path d="M3 15v6h17v-6" stroke="#aeb3c4" />
        <path d="M6 17h11M6 13l11 1.5M7 9l11 3M9 5l10 5M12 1l8 7" />
      </svg>
    )
  if (host === 'hub.docker.com')
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="#54b6ff" stroke="none">
        <path d="M1 12h17c.7 0 1.4-.2 1.9-.6C18 9 19 7 19 7s2 1 2 3c1.9-.5 3 .1 3 .1s-.6 2.4-4 2.7C17 23 1 23 1 12ZM3 8h3v3H3zm4 0h3v3H7zm4 0h3v3h-3zm4 0h3v3h-3zM7 4h3v3H7zm4 0h3v3h-3zm0-4h3v3h-3z" />
      </svg>
    )
  return <Mark row={{ name, url }} local />
}
export function Links({ links, edit }: { links: Shortcut[]; edit?: () => void }) {
  const [expanded, expand] = useState(false)
  const [drag, setDrag] = useState(-1)
  return (
    <nav
      aria-label="Quick links"
      className="start-links flex flex-wrap justify-center gap-1.5 sm:gap-2 min-h-10"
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
            className="grid place-items-center text-xs font-bold font-mono rounded-full bg-(--slate-1) text-(--mint-11) size-6 shrink-0 overflow-hidden"
            aria-hidden
          >
            {icon || <Brand name={name} url={url} />}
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
          <Plus /> <span>Edit</span>
        </button>
      )}
    </nav>
  )
}

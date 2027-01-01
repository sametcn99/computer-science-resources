import { ArrowUp, ArrowDown, GripVertical } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { move } from './widget-registry'
import { small } from './ui'
export function Sortable<T>({
  items,
  label,
  update,
  children
}: {
  items: T[]
  label: (x: T) => string
  update: (rows: T[]) => void
  children: (x: T, i: number) => ReactNode
}) {
  const [drag, setDrag] = useState(-1)
  const [message, say] = useState('')
  function change(from: number, to: number) {
    if (from < 0 || from === to || to < 0 || to >= items.length) return
    update(move(items, from, to))
    say(label(items[from]) + ' moved to position ' + (to + 1))
  }
  return (
    <>
      <p className="sr-only" aria-live="polite">
        {message}
      </p>
      <ol className="m-0 p-0 list-none mt-3">
        {items.map((item, i) => (
          <li
            key={typeof item === 'string' ? item : (item as { url: string }).url}
            className="flex gap-1 items-center py-1 border-b border-solid border-(--slate-5) text-sm"
            onDragOver={(e) => {
              if (drag >= 0) e.preventDefault()
            }}
            onDrop={(e) => {
              e.preventDefault()
              change(drag, i)
              setDrag(-1)
            }}
          >
            {/* biome-ignore lint/a11y/noStaticElementInteractions: Drag is a pointer shortcut for the adjacent move buttons. */}
            <span
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', 'move')
                setDrag(i)
              }}
              onDragEnd={() => setDrag(-1)}
              className="cursor-grab text-(--soft) p-1"
            >
              <GripVertical aria-hidden />
            </span>
            {children(item, i)}
            {[-1, 1].map((dir) => (
              <button
                type="button"
                key={dir}
                className={small}
                aria-disabled={i + dir < 0 || i + dir >= items.length}
                aria-label={'Move ' + label(item) + (dir === 1 ? ' down' : ' up')}
                onClick={() => change(i, i + dir)}
              >
                {dir === 1 ? <ArrowDown /> : <ArrowUp />}
              </button>
            ))}
          </li>
        ))}
      </ol>
    </>
  )
}

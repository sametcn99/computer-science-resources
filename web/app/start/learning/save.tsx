import { toggleChoice, readStart, updateStart } from '../preferences'
import type { Board } from '../use-dashboard'
import { chip } from '../ui'
export function Save({ kind, id, board }: { kind: 'topics' | 'papers'; id: string; board: Board }) {
  if (!board.privateView) return null
  const saved = board.settings.progress[kind].includes(id)
  const name = kind === 'topics' ? 'topic' : 'paper'
  return (
    <button
      type="button"
      className={chip}
      aria-pressed={saved}
      onClick={() => {
        const data = readStart().value.progress
        updateStart({ progress: { ...data, [kind]: toggleChoice(data[kind], id) } })
      }}
    >
      {saved ? 'Unsave ' + name : 'Save ' + name}
    </button>
  )
}

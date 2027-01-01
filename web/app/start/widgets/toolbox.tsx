import { SquareTerminal } from 'lucide-react'
import { tools } from '../../tools/registry'
import { SuggestTool } from '../../tools/suggest'
import type { Board } from '../use-dashboard'
import { heading, small, chip } from '../ui'
export function Toolbox({ board }: { board: Board }) {
  return (
    <>
      <h2 className={heading}>
        <SquareTerminal className="text-[#81bffa]" />
        Developer toolbox
      </h2>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {tools
          .filter(([id]) => board.settings.tools.includes(id))
          .map(([id, name]) => (
            <a className={chip + ' min-h-12! text-center'} href={'/tools/' + id} key={id}>
              {name}
            </a>
          ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3">
        <a className={small} href="/tools">
          Browse all tools →
        </a>
        <SuggestTool />
      </div>
    </>
  )
}

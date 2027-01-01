import { ArrowUpRight, Plus } from 'lucide-react'
import { reportLinks } from '../issue-links'
import { tools, type Tool } from './registry'

// Build prefills exclusively from the public registry. Never copy a search,
// editor contents, file names or the current location into a public issue.
export function toolSuggestion(category?: string, related?: string) {
  const match = related && tools.find(([id]) => id === related)
  const group = match ? match[3] : tools.find((row) => row[3] === category)?.[3]
  if (!group) return reportLinks.tool
  const url = new URL(reportLinks.tool)
  url.searchParams.set('category', group)
  if (match) url.searchParams.set('related', 'https://csbuddy.dev/tools/' + match[0])
  return url.href
}

export function SuggestTool({ category, related }: { category?: string; related?: Tool }) {
  return (
    <a
      href={toolSuggestion(category, related)}
      target="_blank"
      rel="noopener noreferrer"
      title="Suggest a tool on GitHub (opens in a new tab)"
      className="inline-flex w-fit shrink-0 min-h-[44px] items-center gap-2 rounded-lg px-2 text-[13px] font-semibold text-(--mint-11) hover:bg-(--mint-3) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mint-9)"
    >
      <span className="grid size-[24px] place-items-center rounded-md bg-(--mint-9) text-[#07271f]">
        <Plus aria-hidden="true" className="size-4!" />
      </span>
      Suggest a tool
      <ArrowUpRight aria-hidden="true" className="size-4!" />
      <span className="sr-only"> on GitHub (opens in a new tab)</span>
    </a>
  )
}

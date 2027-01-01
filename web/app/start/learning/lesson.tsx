import { ArrowUpRight, ChevronRight } from 'lucide-react'
import { Diagram } from './diagram'
import { ReadingLink } from '../../profile/queue'
import { paperById, resource } from './content'
import type { Topic } from './topics'
import type { Board } from '../use-dashboard'
import { small } from '../ui'
export function Resource({ id, label }: { id: string; label: string }) {
  const r = resource(id)
  if (!r) return null
  return (
    <a
      className="flex-col! items-start! justify-center gap-1 min-w-0 p-3 bg-(--slate-3) hover:bg-(--slate-4) rounded-xl text-sm"
      href={'/resource/' + r.slug}
    >
      <span className="text-xs text-(--mint-11) inline-flex items-center gap-1">
        {label}
        <ChevronRight className="size-3!" />
      </span>
      <span className="line-clamp-2 wrap-anywhere">{r.name}</span>
    </a>
  )
}

export default function Lesson({ topic, board }: { topic: Topic; board: Board }) {
  const paper = paperById.get(topic.paper ?? '')
  const eligible = board.eligible.find(
    (p) =>
      p.title.toLowerCase().includes(topic.title.toLowerCase()) &&
      !board.today.some((t) => t.item.url === p.url) &&
      !board.picks.some(
        (item) => item.post?.url === p.url || item.card.url === (p.publisherUrl ?? p.url)
      )
  )
  return (
    <div className="space-y-4 mt-5 leading-relaxed">
      <p className="max-w-[72ch]">{topic.intro}</p>
      <Diagram id={topic.id} />
      <div className="grid gap-2 grid-cols-3 max-620:grid-cols-1">
        {topic.resources.map((id, i) => (
          <Resource key={id} id={id} label={['Start here', 'Deep dive', 'Practice'][i]} />
        ))}
      </div>
      <p className="max-w-[72ch]">
        <strong className="text-(--mint-11)">Try it　</strong>
        {topic.exercise}
      </p>
      {paper && (
        <a className={small + ' wrap-anywhere'} href={paper.url} target="_blank" rel="noreferrer">
          Research · {paper.title}
          <ArrowUpRight />
        </a>
      )}
      {eligible && (
        <ReadingLink className={small} item={eligible}>
          Related article · {eligible.title}
          <ArrowUpRight />
        </ReadingLink>
      )}
    </div>
  )
}

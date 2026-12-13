import { ArrowUpRight, Hash, ExternalLink } from 'lucide-react'
import { brandSpritePath, siteLogoPath } from './shared'

export function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} width="17" height="17" fill="currentColor">
      <use href={brandSpritePath + '#discord'} />
    </svg>
  )
}
export function Invite({
  url,
  label = 'Add to Discord',
  className = 'gap-2 hover:text-(--accent)'
}: {
  url?: string
  label?: string
  className?: string
}) {
  if (!url) return null
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label + ' · Add CSBuddy to your Discord server'}
      className={className}
    >
      <DiscordIcon />
      {label} <ArrowUpRight aria-hidden="true" />
    </a>
  )
}

export const channels = ['#backend', '#frontend', '#ai-news', '#weekly']
const samples = [
  [
    'Database notes',
    'How PostgreSQL picks an index',
    'See how table statistics and query costs shape the execution plan.',
    'Databases',
    'postgresql'
  ],
  [
    'Web development',
    'Rendering a long list in React',
    'Render just the visible rows and keep scrolling smooth as the list grows.',
    'Web Development',
    'react'
  ],
  [
    'Machine learning',
    'Inside a transformer',
    'Trace a token through attention, layer normalization and the feed-forward network.',
    'AI & Machine Learning',
    'transformer'
  ],
  [
    'Weekly Most Read',
    'This week in engineering',
    '1. How PostgreSQL picks an index\n2. Rendering a long list in React\n3. Inside a transformer',
    'Last 7 days',
    ''
  ]
]
export function DiscordPreview({ selected }: { selected: number }) {
  const [source, title, body, topic, query] = samples[selected]
  return (
    <div className="text-(--slate-12) w-full min-w-0">
      <div className="flex items-center gap-1.5 text-sm font-semibold pb-3 border-0 border-b border-solid border-(--line)">
        <Hash aria-hidden="true" />
        {channels[selected].slice(1)}
        <span className="ml-auto text-[10px] tracking-wider uppercase text-(--soft)">
          Sample feed
        </span>
      </div>
      <div className="flex gap-3 pt-4">
        <span
          aria-hidden="true"
          className="size-9 shrink-0 rounded-full bg-[#172a28] grid place-items-center @max-[450px]:hidden"
        >
          <svg viewBox="0 0 48 48" className="size-6!">
            <title>CSBuddy</title>
            <image className="motion-safe:hidden" href={siteLogoPath} width="48" height="48" />
            <image
              className="motion-reduce:hidden"
              href="/discord-books.gif"
              width="48"
              height="48"
            />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex gap-2 items-center font-semibold text-sm">
            CSBuddy <span className="rounded-sm bg-[#4752c4] text-[10px] px-1 text-white">APP</span>
            <span className="text-(--soft) font-normal text-xs">Today</span>
          </div>
          <div
            className={
              'mt-2 rounded-md bg-[#202128] p-3.5 border-l-4 border-0 border-solid text-sm leading-relaxed ' +
              (query ? 'border-[#91f4d9]' : 'border-[#fbbf24]')
            }
          >
            <div className="text-xs font-semibold text-[#d8dbe7]">{source}</div>
            <p className="my-1.5! font-semibold text-[#9bc9ff]">{title}</p>
            <p className="whitespace-pre-line text-[#dcdee7] text-[13px]">{body}</p>
            <div className="mt-3 text-xs text-[#bfc3ce]">{topic}</div>
          </div>
          <a
            className="w-fit mt-2 rounded bg-[#373943] px-3 py-2 gap-2 text-xs! font-semibold text-white! hover:bg-[#494c58]"
            href={query ? '/rss?q=' + query : '/rss?view=most-read&window=7d'}
          >
            {query ? 'Explore in RSS' : 'Most Read'}
            <ExternalLink aria-hidden="true" />
          </a>
        </div>
      </div>
      <div className="mt-4 rounded-md bg-[#262832] px-3 py-2 font-mono text-xs text-[#c7caff]">
        /csbuddy subscribe
      </div>
    </div>
  )
}

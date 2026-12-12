import { useState } from 'react'
import { preset as payloadPreset } from '../../../shared/payloads'
import { telegramDefaults } from '../../../shared/telegram'
import {
  Bell,
  Blocks,
  Hash,
  MessagesSquare,
  Radio,
  Workflow,
  Zap,
  BrainCircuit,
  ChevronRight,
  Code2,
  Newspaper,
  Rocket,
  Send,
  TrendingUp,
  ShieldCheck
} from 'lucide-react'
import { templateFor, initial, render, sampleFor, type Config } from '../../../shared/connections'
import { connectionSelection, presets } from './filters'

export const recipes = [
  {
    preset: 'technical-articles',
    title: 'Telegram Tech Digest',
    icon: Send,
    description: 'Technical articles in your Telegram chat or channel every morning.',
    schedule: 'Daily',
    provider: 'Telegram' as const
  },
  {
    preset: 'most-read-day',
    title: 'Most Read Daily',
    icon: TrendingUp,
    description: 'The top 5 articles by CSBuddy opens in the last 24 hours.',
    schedule: 'Daily',
    limit: 5
  },
  {
    preset: 'most-read-week',
    title: 'Most Read Weekly',
    icon: TrendingUp,
    description: 'The top 10 articles by CSBuddy opens over the last 7 days.',
    schedule: 'Weekly'
  },
  {
    preset: 'most-read-day',
    title: 'Telegram Most Read',
    icon: Send,
    description: 'Send the top 5 articles from the last 24 hours to Telegram every morning.',
    schedule: 'Daily',
    provider: 'Telegram' as const,
    limit: 5
  },
  {
    preset: 'most-read-week',
    title: 'Slack Most Read in Engineering',
    icon: Hash,
    description: 'Share the top 10 engineering articles by opens over the last 7 days on Mondays.',
    schedule: 'Weekly',
    topics: ['Engineering Publications'],
    provider: 'Slack' as const
  },
  {
    preset: 'hacker-news-today',
    title: 'Hacker News Daily',
    icon: Newspaper,
    description: 'Hacker News posts every morning.',
    schedule: 'Daily'
  },
  {
    preset: 'research',
    title: 'AI Research Radar',
    icon: BrainCircuit,
    description: 'New AI and machine learning papers as they appear.',
    schedule: 'Instant',
    include: 'AI, machine learning, artificial intelligence, LLM, deep learning'
  },
  {
    preset: 'engineering',
    title: 'Engineering Weekly',
    icon: Code2,
    description: 'A Monday digest from engineering publications.',
    schedule: 'Weekly'
  },
  {
    preset: 'show-hn',
    title: 'Show HN Projects',
    icon: Rocket,
    description: 'New project launches from Show HN.',
    schedule: 'Instant'
  },
  {
    preset: 'security',
    title: 'Security Briefing',
    icon: ShieldCheck,
    description: 'Articles matching “security” every morning.',
    schedule: 'Daily'
  },
  {
    preset: 'show-hn',
    title: 'Discord Project Watch',
    icon: MessagesSquare,
    description: 'Post Show HN launches to a Discord channel.',
    schedule: 'Instant',
    provider: 'Discord' as const
  },
  {
    preset: 'engineering',
    title: 'Slack Engineering Digest',
    icon: Hash,
    description: 'Share engineering articles with your team on Mondays.',
    schedule: 'Weekly',
    provider: 'Slack' as const
  },
  {
    preset: 'research',
    title: 'n8n Research Pipeline',
    icon: Workflow,
    description: 'Trigger a workflow for each new research paper.',
    schedule: 'Instant',
    provider: 'n8n' as const
  },
  {
    preset: 'technical-articles',
    title: 'Make Article Roundup',
    icon: Blocks,
    description: 'Send an hourly batch to a Make scenario.',
    schedule: 'Hourly',
    provider: 'Make' as const
  },
  {
    preset: 'hacker-news-today',
    title: 'Zapier Hacker News',
    icon: Zap,
    description: 'Trigger a Zap for each Hacker News post.',
    schedule: 'Instant',
    provider: 'Zapier' as const
  },
  {
    preset: 'security',
    title: 'Gotify Security Alerts',
    icon: Bell,
    description: 'Push new security articles to your Gotify server.',
    schedule: 'Instant',
    provider: 'Gotify' as const
  },
  {
    preset: 'machine-learning',
    title: 'ntfy Machine Learning',
    icon: Radio,
    description: 'Publish a daily machine learning digest to your topic.',
    schedule: 'Daily',
    provider: 'ntfy' as const
  }
]
export function recipeConfig({
  preset,
  title,
  schedule,
  include,
  limit,
  topics,
  provider
}: (typeof recipes)[number]): Config {
  const { filters } = presets.find((view) => view.id === preset)!
  return {
    ...initial,
    name: title,
    provider: provider ?? initial.provider,
    payload: payloadPreset(provider ?? initial.provider),
    telegram: provider === 'Telegram' ? telegramDefaults : undefined,
    template: provider === 'ntfy' ? '{{message}}' : templateFor(provider ?? initial.provider),
    format: provider === 'ntfy' ? 'Text' : 'JSON',
    ...connectionSelection(filters),
    topics: topics ?? filters.topics,
    limit: limit ?? initial.limit,
    include: include ?? '',
    schedule,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
  }
}

export function Recipes({ choose }: { choose: (config: Config) => void }) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const groups = ['All', 'Messaging', 'Automation', 'Notifications', 'RSS']
  const group = (provider?: string) =>
    !provider
      ? 'RSS'
      : ['Discord', 'Telegram', 'Slack'].includes(provider)
        ? 'Messaging'
        : ['Gotify', 'ntfy'].includes(provider)
          ? 'Notifications'
          : 'Automation'
  const visible = recipes.filter(
    (r) =>
      (category === 'All' || group(r.provider) === category) &&
      [r.title, r.description, r.provider, r.schedule]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase())
  )
  return (
    <div className="grid min-w-0 gap-3">
      <input
        type="search"
        aria-label="Search recipes"
        placeholder="Search recipes or apps"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="flex flex-wrap gap-1">
        {groups.map((g) => (
          <button
            type="button"
            key={g}
            className="px-2! text-xs min-h-8!"
            aria-pressed={g === category}
            onClick={() => setCategory(g)}
          >
            {g}
          </button>
        ))}
      </div>
      <small>
        {visible.length
          ? visible.length + ' recipes · Choose one to customize'
          : 'No matching recipes. Try another app or category.'}
      </small>
      {visible.map((recipe) => {
        const { title, icon: Icon, description, provider } = recipe
        const config = recipeConfig(recipe)
        const sample = sampleFor(config)
        const output = render(config, [sample], 'example', 'rss.test', sample.discoveredAt)
        return (
          <div
            key={title}
            className="grid min-w-0 bg-(--slate-1) rounded-xl border border-(--slate-6) overflow-hidden"
          >
            <button
              type="button"
              className="text-left justify-start! gap-3! py-3! border-0! bg-transparent! hover:bg-(--slate-4)!"
              onClick={() => choose(config)}
            >
              <span className="grid place-items-center size-9 shrink-0 rounded-lg bg-(--mint-3) text-(--mint-11)">
                <Icon size={18} />
              </span>
              <span className="grid gap-0.5">
                {title}
                <small className="font-normal">{description}</small>
              </span>
              <ChevronRight size={15} className="ml-auto text-(--soft)" />
            </button>
            <div className="flex items-center flex-wrap px-3 pb-2 gap-2">
              <details className="flex-1 min-w-0 p-2! border-0!">
                <summary className="text-xs text-(--soft)">Sample payload</summary>
                <pre className="max-h-44 text-xs overflow-auto whitespace-pre-wrap wrap-anywhere">
                  {config.format === 'JSON' ? JSON.stringify(JSON.parse(output), null, 2) : output}
                </pre>
              </details>
              {!provider && (
                <button
                  type="button"
                  className="text-xs"
                  onClick={() => choose({ ...config, feedOnly: true })}
                >
                  Use as RSS
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

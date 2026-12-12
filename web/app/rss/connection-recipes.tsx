import type { Recipe } from '../../../data/rss-schemas'
import recipeData from '../../../data/rss/recipes.json'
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

const icons = {
  Bell,
  Blocks,
  Hash,
  MessagesSquare,
  Radio,
  Workflow,
  Zap,
  BrainCircuit,
  Code2,
  Newspaper,
  Rocket,
  Send,
  TrendingUp,
  ShieldCheck
}
export const recipes = (recipeData.recipes as Recipe[]).map((recipe) => ({
  ...recipe,
  icon: icons[recipe.icon]
}))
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

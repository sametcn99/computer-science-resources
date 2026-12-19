'use client'

import { Invite, channels, DiscordPreview } from './discord-preview'
import { MostRead } from './rss/most-read'
import { agentGuides, connectionPrompts, type connectionGuide } from './agent-guidance'
import type { ToolName } from './webmcp/schema'
import { CopyButton } from './copy-button'
import { brandText } from './wordmark'
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Clock3,
  Check,
  ChevronDown,
  Database,
  FileText,
  GitBranch,
  Hash,
  MessagesSquare,
  Rss,
  Search,
  Send,
  Terminal,
  Webhook
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { SiteLink } from './navigation'

type Example = { topic: string; resources: { name: string; slug: string }[] }
const recipes = [
  {
    app: 'Telegram',
    icon: Send,
    title: 'Telegram Tech Digest',
    source: 'Technical articles',
    time: 'Daily at 09:00'
  },
  {
    app: 'Discord',
    icon: MessagesSquare,
    title: 'Discord Project Watch',
    source: 'Show HN',
    time: 'Instant'
  },
  {
    app: 'Slack',
    icon: Hash,
    title: 'Slack Engineering Digest',
    source: 'Engineering publications',
    time: 'Monday at 09:00'
  }
]
const posts = [
  { source: 'Engineering', title: 'How a database index works', saved: false, unread: true },
  { source: 'Research', title: 'A closer look at vector search', saved: true, unread: true },
  { source: 'Hacker News', title: 'Building a tiny SQL engine', saved: true, unread: false }
]
const reveal = 'motion-safe:group-data-[seen=true]/tour:animate-tour-in'
const row =
  'flex items-center gap-3 rounded-xl px-3 py-3 border border-solid border-white/8 bg-[#1a1c20] min-w-0'
const panel =
  'relative w-full max-w-[412px] rounded-2xl border border-solid border-white/13 bg-[#101114] shadow-[0_18px_45px_#0005] p-[clamp(10px,1.5cqw,18px)]'

const agentTasks = [
  {
    name: 'Study plan',
    question: 'How can I practice Docker in three evenings?',
    tools: ['browse_collection', 'get_resource_details'],
    answer: 'Start with a container, build your own image, then connect two services with Compose.',
    prompt: agentGuides.archive.prompts[1].text
  },
  {
    name: 'Compare courses',
    question: 'Where can I practice SQL for free?',
    tools: ['browse_collection', 'get_resource_details_batch'],
    answer: 'Try SQLBolt for guided lessons, SQLZoo for quizzes, or SQL Practice for more queries.',
    prompt: agentGuides.archive.prompts[0].text
  },
  {
    name: 'RSS brief',
    question: 'What did The New Stack publish this week?',
    tools: ['list_rss_sources', 'search_rss_posts'],
    answer:
      'Get up to five articles from the last seven days, each with a takeaway and a link to the original.',
    prompt: agentGuides.rss.prompts[0].text
  },
  {
    name: 'Telegram digest',
    question: 'Draft a morning Telegram digest for me.',
    tools: ['list_rss_connection_recipes', 'preview_rss_connection', 'draft_rss_connection'],
    answer:
      'Technical articles, daily at 09:00 Istanbul time. Review the draft in Connections before saving.',
    prompt: connectionPrompts[0].text
  }
] satisfies {
  name: string
  question: string
  tools: (ToolName | keyof typeof connectionGuide)[]
  answer: string
  prompt: string
}[]

function AgentPreview({ task }: { task: (typeof agentTasks)[number] }) {
  return (
    <>
      <div className="flex items-center gap-2.5 mb-4">
        <svg
          viewBox="0 0 38 34"
          aria-hidden="true"
          className="w-[38px]! h-[34px]!"
          fill="currentColor"
        >
          <path d="M18 4h2v7h-2zM3 16h32v9H3z" />
          <circle cx="19" cy="4" r="3" fill="#91f4d9" />
          <rect x="6" y="9" width="26" height="22" rx="6" />
          <rect x="9" y="13" width="20" height="13" rx="4" fill="#162636" />
          <path d="M14 17v5m10-5v5" stroke="#91f4d9" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
        <strong className="text-[15px]">Agent preview</strong>
        <span className="ml-auto font-mono text-[11px] tracking-wide text-(--soft)">WebMCP</span>
      </div>
      <div
        className={
          'ml-auto w-fit max-w-[90%] rounded-[16px_16px_3px_16px] bg-[#233b50] text-[#d8edff] px-4 py-3 font-medium ' +
          reveal
        }
        style={{ animationDelay: '120ms' }}
      >
        {task.question}
      </div>
      <ol
        aria-label="Example tool calls"
        className="my-4! pl-2 grid gap-2.5 list-none font-mono text-[clamp(11px,1.15cqw,13px)]"
      >
        {task.tools.map((tool, i) => (
          <li
            key={tool}
            className={'flex items-center gap-2 min-w-0 ' + reveal}
            style={{ animationDelay: 370 + 260 * i + 'ms' }}
          >
            <Check aria-hidden="true" className="size-4! text-[#91f4d9]" />
            <span className="wrap-anywhere">{tool}</span>
          </li>
        ))}
      </ol>
      <div
        className={
          'rounded-[3px_16px_16px_16px] bg-white/6 px-4 py-3 text-(--slate-12) leading-relaxed ' +
          reveal
        }
        style={{ animationDelay: 390 + 260 * task.tools.length + 'ms' }}
      >
        {task.answer}
      </div>
      <details className="group/prompt mt-2">
        <summary className="cursor-pointer list-none flex items-center gap-1 min-h-10 text-[13px] text-(--soft) hover:text-(--slate-12) [&::-webkit-details-marker]:hidden">
          <ChevronDown className="size-4! group-open/prompt:rotate-180" /> Full prompt
        </summary>
        <p className="mb-3! text-[13px] leading-relaxed text-(--soft) wrap-anywhere">
          {brandText(task.prompt)}
        </p>
      </details>
      <div className="[&_textarea]:w-full [&_textarea]:mt-2 [&_button]:bg-[#21374b]! [&_button]:text-[#b9dfff]! [&_button]:border-[#365570]! [&_button:hover]:bg-[#29475f]!">
        <CopyButton value={task.prompt} label="Copy prompt" />
      </div>
    </>
  )
}

function TourSection({
  id,
  label,
  heading,
  description,
  choices,
  selected,
  choose,
  href,
  action,
  invite,
  secondaryAction,
  reverse = false,
  color,
  children
}: {
  id?: string
  label: string
  heading: string
  description: string
  choices: string[]
  selected: number
  choose: (index: number) => void
  href: string
  action: string
  invite?: string
  secondaryAction?: ReactNode
  reverse?: boolean
  color: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const preview = ref.current
    if (!preview || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.intersectionRatio >= 0.28)) return
        preview.dataset.seen = 'true'
        observer.disconnect()
      },
      { threshold: 0.28 }
    )
    observer.observe(preview)
    return () => observer.disconnect()
  }, [])
  return (
    <section
      id={id}
      aria-label={label}
      className={
        'grid items-center gap-[clamp(28px,5cqw,74px)] @min-[790px]:grid-cols-2 py-[clamp(40px,5.8cqw,82px)] border-0 border-t border-solid border-(--line) ' +
        color
      }
    >
      <div className={reverse ? '@min-[790px]:order-last' : ''}>
        <h2 className="mt-0! text-[clamp(29px,3.6cqw,48px)]! font-[640]! leading-[1.09]! tracking-[-.05em]! text-(--slate-12) text-balance">
          {brandText(heading)}
        </h2>
        <p className="mt-4! max-w-[54ch] text-[clamp(15px,1.5cqw,18px)] leading-[1.65] text-(--soft)">
          {brandText(description)}
        </p>
        <fieldset
          aria-label={label + ' preview'}
          className={
            'gap-2 mt-6 border-0 p-0 min-w-0 mx-0 ' +
            (choices.length === 4
              ? 'grid grid-cols-2 @min-[1050px]:flex @min-[1050px]:flex-wrap'
              : 'flex flex-wrap')
          }
        >
          {choices.map((name, i) => (
            <button
              type="button"
              key={name}
              aria-pressed={selected === i}
              onClick={() => choose(i)}
              className="rounded-full px-3.5 py-2 min-h-10 text-[13px] font-semibold border border-solid border-(--line) text-(--soft) hover:text-current! aria-pressed:text-inherit! aria-pressed:border-current! aria-pressed:bg-[color-mix(in_srgb,currentColor_10%,transparent)]! motion-safe:transition-colors"
            >
              {name}
            </button>
          ))}
        </fieldset>
        {id === 'discord-bot' && (
          <div className="mt-6">
            <Invite
              url={invite}
              className="w-fit px-4 py-3 rounded-[10px] font-semibold bg-[#4752c4] hover:bg-[#5865f2] text-white! gap-2"
            />
          </div>
        )}
        <SiteLink
          href={href}
          className="mt-6 gap-2 text-inherit! font-semibold hover:underline underline-offset-4"
        >
          {action} <ArrowRight />
        </SiteLink>
        {secondaryAction}
      </div>
      <div
        ref={ref}
        className="group/tour isolate relative grid place-items-center overflow-hidden rounded-[22px] bg-[color-mix(in_srgb,currentColor_5%,#111215)] border border-solid border-[color-mix(in_srgb,currentColor_19%,transparent)] min-h-[330px] @min-[950px]:min-h-[390px] p-[clamp(12px,3cqw,44px)]"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-1 opacity-25 [background-image:radial-gradient(currentColor_0.8px,transparent_1px)] [background-size:16px_16px]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-1 bg-[radial-gradient(ellipse_at_center,currentColor,transparent_73%)] opacity-25"
        />
        <div
          aria-live="polite"
          aria-atomic="true"
          className="grid w-full min-w-0 justify-items-center"
        >
          <div className={panel + ' ' + reveal} key={selected}>
            {children}
          </div>
        </div>
      </div>
    </section>
  )
}

export function FeatureTour({
  examples,
  telegram,
  discord
}: {
  discord?: string
  examples: Example[]
  telegram?: string
}) {
  const [topic, setTopic] = useState(0)
  const [view, setView] = useState(0)
  const [task, setTask] = useState(0)
  const [channel, setChannel] = useState(0)
  const [app, setApp] = useState(0)
  const example = examples[topic]
  const TopicIcon = [Database, Terminal, GitBranch][topic]
  const recipe = recipes[app]
  const views = ['All', 'Unread', 'Saved']
  return (
    <div className="mt-12">
      <TourSection
        label="Resource library"
        color="text-[#85ebd4]"
        heading="Start with a skill you want to learn."
        description="Pick a topic to try three free resources. Open a guide to see what it covers, then bookmark the ones you want to revisit in this browser."
        choices={examples.map((e) => e.topic)}
        selected={topic}
        choose={setTopic}
        href={'/resources?q=' + example.topic + '&price=free'}
        action={'Explore free ' + example.topic + ' resources'}
        secondaryAction={
          example.topic === 'SQL' && (
            <div>
              <SiteLink
                className="mt-3 inline-flex min-h-10 items-center text-(--accent) hover:underline"
                href="/resources/interactive/sql-practice/free"
              >
                Start with free SQL exercises
              </SiteLink>
            </div>
          )
        }
      >
        <div className="flex items-center gap-3 p-2 mb-3 font-mono text-sm">
          <Search />
          {example.topic}
          <span className="ml-auto text-[12px] border border-solid border-current rounded-md px-2 py-1">
            Free
          </span>
        </div>
        <div className="grid gap-2">
          {example.resources.map(({ slug, name }, i) => (
            <SiteLink
              href={'/resource/' + slug}
              key={slug}
              style={{ animationDelay: 140 + i * 110 + 'ms' }}
              className={row + ' ' + reveal + ' text-inherit! hover:border-current!'}
            >
              <TopicIcon />
              <span className="truncate text-(--slate-12) font-semibold">{name}</span>
              <ArrowUpRight className="ml-auto" />
            </SiteLink>
          ))}
        </div>
      </TourSection>
      <TourSection
        reverse
        label="RSS reader"
        color="text-[#ffad70]"
        heading="Catch up at your own pace."
        description="Switch between unread stories and saved articles in this sample feed. In the reader, filter by source or keyword and save the view for your next visit."
        choices={views}
        selected={view}
        choose={setView}
        href="/rss"
        action="Open RSS Feed"
        secondaryAction={
          (telegram || discord) && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
              {telegram && (
                <a
                  href={'https://t.me/' + telegram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gap-2 text-inherit! font-semibold hover:underline underline-offset-4"
                >
                  <Send aria-hidden="true" /> Follow on Telegram <ArrowUpRight aria-hidden="true" />
                </a>
              )}
              <Invite
                url={discord}
                className="gap-2 font-semibold text-[#b7bdff]! hover:underline underline-offset-4"
              />
            </div>
          )
        }
      >
        <div className="flex items-center gap-2 p-2 mb-3">
          <Rss />
          <strong>{views[view]}</strong>
          <span className="ml-auto font-mono text-[11px] uppercase tracking-wider text-(--soft)">
            Sample feed
          </span>
        </div>
        <div className="grid gap-2 min-h-[204px] content-start">
          {posts
            .filter((post) => view === 0 || (view === 1 ? post.unread : post.saved))
            .map((post, i) => (
              <div
                key={post.title}
                className={row + ' ' + reveal}
                style={{ animationDelay: 140 + i * 110 + 'ms' }}
              >
                <div className="min-w-0">
                  <div className="flex gap-2 items-center text-xs">
                    {post.unread && (
                      <span
                        className="size-1.5 rounded-full bg-current"
                        aria-label="Unread"
                        role="img"
                      />
                    )}
                    {post.source}
                  </div>
                  <div className="text-(--slate-12) font-medium text-[14px] truncate">
                    {post.title}
                  </div>
                </div>
                <Bookmark
                  aria-label={post.saved ? 'Saved' : 'Unsaved'}
                  className={post.saved ? 'ml-auto fill-current' : 'ml-auto text-(--soft)'}
                />
              </div>
            ))}
        </div>
      </TourSection>
      <MostRead />
      {discord && (
        <TourSection
          id="discord-bot"
          invite={discord}
          label="Discord bot"
          color="text-[#adb6ff]"
          heading="Bring CSBuddy to your Discord server."
          description="Send database articles to your backend channel and research to your AI channel. Choose topics, publishers and keywords for each channel, then add daily or weekly Most Read reports."
          choices={channels}
          selected={channel}
          choose={setChannel}
          action="Read the setup guide"
          href="/docs/discord"
        >
          <DiscordPreview selected={channel} />
        </TourSection>
      )}
      <TourSection
        label="Connections"
        color="text-[#c1a5ff]"
        heading="Send the right stories to your chat."
        description="Preview a recipe, then open Connections in the RSS reader to customize the filters and schedule. You can also create a private feed for your favorite reader. No CSBuddy account required."
        choices={recipes.map((r) => r.app)}
        selected={app}
        choose={setApp}
        href="/docs/rss-connections"
        action="Read the setup guide"
      >
        <div className="flex items-center gap-2 p-2 mb-5">
          <Webhook />
          <strong>{recipe.title}</strong>
        </div>
        <div className="flex items-center justify-between px-2" aria-hidden="true">
          {(
            [
              [Rss, 'rss'],
              [Webhook, 'webhook'],
              [recipe.icon, recipe.app]
            ] as const
          ).map(([Icon, step], i) => (
            <div key={step} className="flex items-center flex-1 last:flex-none">
              <span className="grid place-items-center size-[clamp(40px,5cqw,60px)] rounded-2xl border border-solid border-current bg-[#282037] [&_svg]:size-6!">
                <Icon />
              </span>
              {i !== 2 && (
                <span className="relative flex-1 h-px bg-[#68538b]">
                  <span
                    style={{ animationDelay: 300 + i * 660 + 'ms' }}
                    className="absolute -top-[3px] size-[7px] rounded-full bg-current opacity-0 shadow-[0_0_10px_currentColor] motion-safe:group-data-[seen=true]/tour:animate-tour-packet"
                  />
                </span>
              )}
            </div>
          ))}
        </div>
        <div className="grid gap-3 mt-6 p-3 text-[13px] bg-white/5 rounded-xl [&>div]:flex [&>div]:items-center [&>div]:gap-2 [&_span]:text-(--slate-12)">
          <div>
            <FileText />
            <span>{recipe.source}</span>
          </div>
          <div>
            <Clock3 />
            <span>{recipe.time}</span>
          </div>
          <div>
            <recipe.icon />
            <span>{recipe.app}</span>
          </div>
        </div>
      </TourSection>
      <TourSection
        id="ai-agents"
        reverse
        label="AI agents"
        color="text-[#92ccff]"
        heading="Bring your AI agent to CSBuddy."
        description="Connect a browser agent through WebMCP or use an MCP client to search the library and RSS feed. Pick a task to preview the steps, then copy the prompt into your browser agent."
        choices={agentTasks.map((t) => t.name)}
        selected={task}
        choose={setTask}
        href="/agents"
        action="See how to connect your agent"
      >
        <AgentPreview task={agentTasks[task]} />
      </TourSection>
    </div>
  )
}

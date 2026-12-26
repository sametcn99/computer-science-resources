import { Wordmark, brandText } from '../wordmark'
import {
  ArrowDown,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Terminal,
  PanelsTopLeft,
  Plug,
  Braces,
  FileText,
  MessagesSquare,
  CircleCheck
} from 'lucide-react'
import { localGuide, agentGuides, connectionGuide, connectionPrompts } from '../agent-guidance'
import Image from 'next/image'
import { EditorialPage, action, heading, overline } from '../editorial/frame'
import { metadataFor } from '../seo'
import { browseExample, connections, connectionMarkdown, server } from './connections'
import type { ToolName } from '../webmcp/schema'
import { CopyButton } from '../copy-button'

const title = 'Use CSBuddy with AI agents'
const description =
  'Connect a browser agent or MCP client, explore the catalog and RSS tools, and turn verified sources into comparisons, practice plans and reading briefs.'
export const metadata = metadataFor({
  title: title + ' | CSBuddy',
  description,
  path: '/agents',
  canonical: '/agents'
})
const examples: Record<ToolName, object> = {
  list_resource_categories: {},
  get_resource_details_batch: { slugs: ['sqlbolt.com', 'sql-practice.com'] },
  get_rss_facets: {},
  browse_collection: browseExample,
  get_resource_details: { slug: '<slug from browse_collection>' },
  find_related_resources: { slug: '<same resource slug>', limit: 3 },
  list_rss_sources: { query: 'The New Stack', page: 1 },
  search_rss_posts: { query: 'Kubernetes', sort: 'newest', limit: 5 }
}
const panel =
  'min-w-0 rounded-2xl border border-solid border-[#3a3449] bg-[#1c1924] p-[clamp(18px,2.5vw,32px)]'
const links = 'flex flex-wrap gap-x-5 gap-y-2 text-(--violet-11) [&_a:hover]:underline'
const icons = {
  webmcp: PanelsTopLeft,
  mcp: Plug,
  rest: Braces,
  markdown: FileText,
  a2a: MessagesSquare
}

function ConnectionGuide() {
  return (
    <section
      id="connect"
      aria-labelledby="connect-title"
      className="grid items-start gap-7 lg:grid-cols-[.8fr_1.4fr] [&_textarea]:w-full"
    >
      <div>
        <h2 id="connect-title" className={heading}>
          Choose your connection
        </h2>
        <p className="mt-4! max-w-[42ch] text-base text-(--soft)">
          Pick the interface your agent can use. Each example finds free SQL resources without an
          API key.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4 [&_button]:w-fit [&_button]:px-4">
          <CopyButton value={connectionMarkdown} label="Copy guide for agents" />
          <a
            className="gap-1 text-(--violet-11)! hover:underline"
            href="/.well-known/agent-skills/search-csbuddy/SKILL.md"
          >
            View SKILL.md <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </div>
      <div className="min-w-0 border-0 border-t border-solid border-[#45394f]">
        {connections.map(({ id, name, use, steps, label, copy, example, result, links }) => {
          const Icon = icons[id]
          return (
            <details key={id} className="group border-0 border-b border-solid border-[#45394f]">
              <summary className="flex cursor-pointer list-none items-center gap-4 py-5 hover:text-[#cfb3ff] [&::-webkit-details-marker]:hidden">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#282031] text-[#cfb3ff] group-open:bg-[#cfb3ff] group-open:text-[#20152d]">
                  <Icon aria-hidden="true" className="size-6!" />
                </span>
                <span className="grow">
                  <span className="block text-xl font-semibold tracking-tight">{name}</span>
                  <span className="mt-1 block leading-relaxed text-(--soft)">{use}</span>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="text-[#cfb3ff] motion-safe:transition-transform group-open:rotate-180"
                />
              </summary>
              <div className="grid min-w-0 gap-4 pb-6 wrap-anywhere sm:pl-15">
                <ol className="m-0 grid gap-2 pl-5 leading-relaxed marker:font-semibold marker:text-[#cfb3ff]">
                  {steps.map((step) => (
                    <li key={step} className="pl-1">
                      {step}
                    </li>
                  ))}
                </ol>
                {id === 'mcp' && (
                  <div className="w-fit [&_button]:px-3">
                    <CopyButton value={server} label="Copy server URL" link />
                  </div>
                )}
                <div className="min-w-0 rounded-xl border border-solid border-[#3a3449] bg-[#1c1924]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-0 border-b border-solid border-[#3a3449] px-4 py-2 [&_button]:w-fit [&_button]:px-3">
                    <span className="font-mono text-sm text-[#cfb3ff]">{label}</span>
                    <CopyButton value={example} label={copy} />
                  </div>
                  <pre className="m-0 p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap">
                    <code>{example}</code>
                  </pre>
                </div>
                <div className="flex gap-2">
                  <CircleCheck aria-hidden="true" className="mt-0.5 text-(--mint-11)" />
                  <p className="text-(--soft)">
                    <strong className="block text-(--slate-12)">What to expect</strong>
                    {result}
                  </p>
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-(--violet-11)">
                  {links.map(([title, href]) => (
                    <a className="gap-1 hover:underline" href={href} key={href}>
                      {title} <ArrowUpRight aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            </details>
          )
        })}
      </div>
    </section>
  )
}

export default function Agents() {
  return (
    <EditorialPage path="/agents" title={title} description={description}>
      <header className="relative isolate overflow-hidden rounded-[24px] border border-solid border-[#423553] bg-[radial-gradient(ellipse_at_77%_42%,#302042_0%,#191421_46%,#141219_76%)] text-[#f9f7ff]">
        <div className="grid items-center gap-2 px-[clamp(24px,5vw,80px)] pt-[clamp(30px,4vw,65px)] pb-6 md:grid-cols-[1.04fr_1fr]">
          <div>
            <p className={overline + ' flex items-center gap-2 text-[#cfb3ff]'}>
              <Terminal aria-hidden="true" /> WebMCP &amp; MCP
            </p>
            <h1 className="mt-6! text-[clamp(54px,7vw,108px)]! leading-[.91]! tracking-[-.075em]!">
              The agent
              <br />
              <em className="font-serif font-normal tracking-[-.065em] text-[#cfb3ff]">
                field guide.
              </em>
            </h1>
            <p className="mt-6! max-w-[43ch] text-[clamp(16px,1.5vw,20px)] leading-relaxed text-[#d7cfdf]">
              Give your agent a topic, a budget and a goal. Turn <Wordmark />
              ’s catalog and RSS feed into a reading brief or a hands-on study plan.
            </p>
            <div className="mt-7 flex flex-wrap gap-4">
              <a href="#connect" className={action + ' bg-[#d2b5ff] text-[#20152d]!'}>
                Connect an agent <ArrowDown />
              </a>
              <a href="#prompts" className="gap-2 underline-offset-4 hover:underline">
                Browse prompts <ArrowUpRight />
              </a>
            </div>
          </div>
          <Image
            src="/editorial/agent-knot.webp"
            width={1024}
            height={1024}
            loading="eager"
            fetchPriority="high"
            className="mx-auto block h-auto w-[88%] max-w-[440px] object-contain mix-blend-screen motion-safe:animate-art-arrive"
            alt="A continuous knot of violet glass fibres woven around one another."
          />
        </div>
        <nav
          aria-label="Field guide chapters"
          className="flex flex-wrap gap-x-7 gap-y-2 border-0 border-t border-solid border-white/15 bg-black/15 px-[clamp(24px,5vw,80px)] py-4 font-mono text-xs text-[#dacbe9] [&_a]:gap-2 [&_a:hover]:text-white"
        >
          <a href="#tools">
            Tool reference <ArrowDown />
          </a>
          <a href="#plan">
            Three-evening plan <ArrowDown />
          </a>
          <a href="#formats">
            Machine-readable formats <ArrowDown />
          </a>
        </nav>
      </header>
      <div className="mx-auto grid max-w-[1180px] gap-[clamp(44px,6vw,86px)] pt-[clamp(36px,5vw,70px)] [&_h3]:text-xl [&_p]:leading-relaxed">
        <ConnectionGuide />
        <section id="tools">
          <h2 className={heading}>Browser tool reference</h2>
          <p className="my-4! max-w-[75ch] text-(--soft)">
            WebMCP and remote MCP share these eight read-only tools. Remote MCP also offers
            search_resources for Markdown results.
          </p>
          {Object.entries(agentGuides).map(([area, guide]) => (
            <div
              key={area}
              id={area}
              className="mb-4 overflow-hidden rounded-2xl border border-solid border-[#423a4c] bg-[#19171f] p-[clamp(18px,2vw,28px)]"
            >
              <h3 className="mb-4! flex items-center gap-2">
                <BookOpen />
                {area === 'rss' ? 'RSS reader' : 'Resource archive'}
              </h3>
              <dl className="m-0 grid gap-2">
                {guide.tools.map(([name, summary]) => (
                  <div
                    key={name}
                    className="grid min-w-0 gap-2 border-0 border-t border-solid border-[#34303a] py-3 sm:grid-cols-[minmax(0,1fr)_1.6fr]"
                  >
                    <dt className="font-mono font-bold text-(--violet-11)">{name}</dt>
                    <dd className="m-0">
                      {summary}
                      <code className="mt-2 block wrap-anywhere text-xs text-(--soft)">
                        {JSON.stringify(examples[name])}
                      </code>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
          <p className="text-(--soft)">
            Use the collection path and resource slug returned by the catalog. For RSS, use
            publisher URLs from the source list. To continue a post search, pass the returned cursor
            as after and keep the publication version and filters fixed. Use a UTC timestamp with
            milliseconds for since.
          </p>
        </section>
        <section id="browser-only">
          <h2 className={heading}>Page tools · Browser only</h2>
          <p className="my-4! text-(--soft)">
            Open the archive for comparisons, collections and study plans. Open RSS for reader
            previews, rankings and article lookup. Both pages can share public context after
            confirmation. Use view="compact" for short catalog and post lists or scope="topics" for
            topic counts.
          </p>
          <dl className={panel}>
            {Object.entries(localGuide).map(([name, [description, example]]) => (
              <div key={name} className="grid gap-2 py-3 sm:grid-cols-[1fr_1.6fr]">
                <dt className="font-mono text-(--violet-11) wrap-anywhere">{name}</dt>
                <dd className="m-0">
                  {description}
                  <code className="mt-2 block text-xs text-(--soft) wrap-anywhere">
                    {JSON.stringify(example)}
                  </code>
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <section id="connections">
          <h2 className={heading}>RSS Connections · Browser only</h2>
          <p className="my-4! max-w-[75ch] text-(--soft)">
            Open <a href="/rss">RSS Feed</a> on an instance with Connections enabled. These tools
            run in a WebMCP browser. Review drafts in the drawer. In Ask AI, enable private
            Connections tools to inspect or manage saved connections until you leave RSS. Approve
            private reads and actions individually. Never paste management keys, destination URLs or
            verification codes into prompts.
          </p>
          <dl className={panel}>
            {Object.entries(connectionGuide).map(([name, [description, example]]) => (
              <div
                key={name}
                className="grid min-w-0 gap-2 py-3 border-0 border-b border-solid border-[#34303a] sm:grid-cols-[minmax(0,1fr)_1.6fr]"
              >
                <dt className="font-mono wrap-anywhere text-(--violet-11)">{name}</dt>
                <dd className="m-0">
                  {description}
                  <code className="mt-2 block wrap-anywhere text-xs text-(--soft)">
                    {JSON.stringify(example)}
                  </code>
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {connectionPrompts.map(({ label, text }) => (
              <article key={label} className={panel}>
                <h3>{label}</h3>
                <p className="my-4!">{brandText(text)}</p>
                <CopyButton value={text} label="Copy Connections prompt" />
              </article>
            ))}
          </div>
        </section>
        <section id="prompts">
          <h2 className={heading}>Prompts and working plans</h2>
          <p className="my-4! max-w-[75ch] text-(--soft)">
            Copy a starting point into your browser agent. Replace the subject, time budget or
            publisher to fit your task.
          </p>
          <div className="grid gap-4 lg:grid-cols-3">
            {[...agentGuides.archive.prompts, ...agentGuides.rss.prompts].map(
              ({ label, text }, i) => (
                <article key={label} className={panel + ' flex flex-col items-start'}>
                  <h3>{label}</h3>
                  <p className="my-4! grow border-0 border-l-2 border-solid border-(--violet-8) pl-4!">
                    {brandText(text)}
                  </p>
                  <p className="my-4! max-w-[75ch] text-(--soft)">
                    {
                      [
                        'Deliver a comparison table with one row per resource. Mark unlisted prerequisites as unknown and link each row to its source.',
                        'For each session, name one concept, one exercise and a way to check success. Open the original lab before assigning work that requires an account.',
                        'Group the brief by theme. Distinguish takeaways drawn from feed summaries from claims checked against the original articles.'
                      ][i]
                    }
                  </p>
                  <CopyButton value={text} label="Copy prompt" />
                </article>
              )
            )}
          </div>
        </section>
        <section id="plan">
          <h2 className={heading}>A worked plan for three evenings</h2>
          <p className="my-4! max-w-[75ch] text-(--soft)">
            Suppose you have a local Docker installation and 30 minutes each evening. Ask the agent
            to find one free lab, check its setup instructions and adapt this schedule to the
            exercises it actually offers.
          </p>
          <ol className="grid list-none gap-3 p-0 md:grid-cols-3">
            {[
              [
                'Session 1',
                'Run a container',
                'Follow the selected lab to run its sample image. Save the lab URL and the command that confirms the container started.'
              ],
              [
                'Session 2',
                'Build an image',
                'Use a verified follow-up to package a small app. Change one line, rebuild and check that the response changes.'
              ],
              [
                'Session 3',
                'Keep the data',
                'Choose a volume exercise. Replace the container and verify that a test file survives. Record the steps you could repeat without the guide.'
              ]
            ].map(([session, goal, exercise]) => (
              <li
                key={session}
                className="border-0 border-t-2 border-solid border-[#9c7ac1] bg-[#1a171f] p-5"
              >
                <span className="font-mono text-xs text-(--violet-11)">{session}</span>
                <h3 className="my-2">{goal}</h3>
                <p className="text-(--soft)">{exercise}</p>
              </li>
            ))}
          </ol>
        </section>
        <section id="formats" className={panel}>
          <h2 className={heading}>When a search comes up short</h2>
          <p className="my-4! max-w-[75ch] text-(--soft)">
            Broaden one constraint at a time. Try “SQL” before “beginner SQL joins lab”, or extend a
            seven-day RSS window to a month. Report how many matches you found and which condition
            changed. Check the original site for current pricing, access requirements and full
            article text.
          </p>
          <div className={links}>
            {[
              ['Agent skill', '/.well-known/agent-skills/search-csbuddy/SKILL.md'],
              ['Short index', '/llms.txt'],
              ['Full archive', '/llms-full.txt'],
              ['Interactive API reference', '/api-reference'],
              ['OpenAPI JSON', '/openapi.json'],
              ['RSS JSON', '/rss/posts.json'],
              ['Tool schemas', '/api/webmcp']
            ].map(([name, url]) => (
              <a href={url} key={url}>
                {name}
              </a>
            ))}
          </div>
        </section>
      </div>
    </EditorialPage>
  )
}

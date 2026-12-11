import { ArrowDown, ArrowUpRight, BookOpen, Terminal } from 'lucide-react'
import { agentGuides } from '../agent-guidance'
import { all, sections } from '../catalog'
import { GuideHero } from '../guide-hero'
import { Shell } from '../library'
import { metadataFor, schemaPage } from '../seo'
import { origin } from '../shared'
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
  browse_collection: { collection: '/', query: 'SQL', price: 'free', page: 1 },
  get_resource_details: { slug: '<slug from browse_collection>' },
  find_related_resources: { slug: '<same resource slug>', limit: 3 },
  list_rss_sources: { query: 'The New Stack', page: 1 },
  search_rss_posts: { query: 'Kubernetes', sort: 'newest' }
}
const panel =
  'min-w-0 rounded-xl border border-solid border-(--line) bg-(--slate-2) p-[clamp(16px,2.5vw,28px)]'
const links = 'flex flex-wrap gap-x-5 gap-y-2 text-(--violet-11) [&_a:hover]:underline'
const paths = [
  [
    'Browser agent',
    'Open the archive or RSS reader in a WebMCP-capable browser. In the browser’s agent panel, paste a prompt below and let the agent call the registered tools. All six tools read public data. Bookmarks and read history stay in your browser.',
    'Open the archive',
    '/'
  ],
  [
    'Remote MCP client',
    `Add ${origin}/mcp as a Streamable HTTP server in your client, then refresh its tool list. Call search_resources with {"q":"Linux labs"}. It returns up to 20 ranked catalog matches in Markdown. No API key is required.`,
    'MCP server card',
    '/.well-known/mcp/server-card.json'
  ],
  [
    'HTTP or Markdown',
    'Start with the short index for collection links. Send a URL-encoded query to the search endpoint, or request a collection with Accept: text/markdown. Use the full text archive for exhaustive catalog work.',
    'Try a SQL search',
    '/.well-known/search?q=SQL'
  ],
  [
    'Agent-to-agent search',
    'Discover the JSON-RPC endpoint and supported message formats in the A2A card. Send a short text query such as “free SQL exercises” to the search skill. The response is a ranked list. Streaming and push notifications are disabled.',
    'A2A agent card',
    '/.well-known/agent-card.json'
  ]
]
export default function Agents() {
  const schema = schemaPage('/agents', '/agents', title, description, [
    { name: 'All resources', path: '/' },
    { name: title, path: '/agents' }
  ])
  return (
    <Shell collection={{ base: '/agents' }} sections={sections} total={all.length}>
      <div className="mx-auto grid max-w-[1160px] gap-10 [&_section[id]]:scroll-mt-[140px] [&_h2]:mb-3 [&_h2]:text-[clamp(23px,3vw,34px)] [&_h2]:tracking-[-.035em] [&_h3]:text-[18px] [&_p]:leading-relaxed">
        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Escaped structured data.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
        />
        <GuideHero
          tone="violet"
          label="CSBuddy / Agent guide"
          title={title}
          actions={
            <>
              <a
                href="#connect"
                className="gap-2 rounded-lg bg-(--violet-9) px-4 py-3 font-semibold text-white"
              >
                Connect an agent <ArrowDown />
              </a>
              <a href="#prompts" className="gap-2">
                Browse prompts <ArrowUpRight />
              </a>
            </>
          }
          illustration={
            <>
              <div className="mb-4 flex items-center gap-2 font-mono text-xs text-(--violet-11)">
                <Terminal /> SQL practice plan
              </div>
              <ol className="m-0 grid list-none gap-2 p-0">
                {[
                  'Find free SQL exercises',
                  'Check the resource summaries',
                  'Build a three-session plan'
                ].map((line, i) => (
                  <li key={line} className="flex gap-3 rounded-md bg-(--slate-3) p-3">
                    <span className="font-mono text-(--violet-11)">0{i + 1}</span>
                    {line}
                  </li>
                ))}
              </ol>
            </>
          }
        >
          Give your agent a topic, a budget and a goal. Use the catalog to plan what to learn and
          the public RSS feed to follow what changed.
        </GuideHero>
        <section id="connect">
          <h2>Choose your connection</h2>
          <div className="grid gap-3 min-[850px]:grid-cols-2">
            {paths.map(([name, body, label, url]) => (
              <article key={name} className={panel}>
                <h3>{name}</h3>
                <p className="my-3 text-(--soft)">{body}</p>
                <a className="gap-2 text-(--violet-11)" href={url}>
                  {label}
                  <ArrowUpRight />
                </a>
              </article>
            ))}
          </div>
        </section>
        <section id="tools">
          <h2>Browser tool reference</h2>
          <p className="mb-4 text-(--soft)">
            These are WebMCP calls. The remote MCP server exposes the separate search_resources tool
            described above.
          </p>
          {Object.entries(agentGuides).map(([area, guide]) => (
            <div key={area} id={area} className="mb-5 scroll-mt-[140px]">
              <h3 className="mb-2 flex items-center gap-2">
                <BookOpen />
                {area === 'rss' ? 'RSS reader' : 'Resource archive'}
              </h3>
              <dl className="m-0 grid gap-2">
                {guide.tools.map(([name, summary]) => (
                  <div
                    key={name}
                    className="grid min-w-0 gap-2 rounded-lg border border-solid border-(--line) p-4 min-[1100px]:grid-cols-[1fr_1.5fr]"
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
        <section id="prompts">
          <h2>Prompts and working plans</h2>
          <p className="mb-4 text-(--soft)">
            Copy a starting point into your browser agent. Replace the subject, time budget or
            publisher to fit your task.
          </p>
          <div className="grid gap-4">
            {[...agentGuides.archive.prompts, ...agentGuides.rss.prompts].map(
              ({ label, text }, i) => (
                <article key={label} className={panel}>
                  <h3>{label}</h3>
                  <p className="my-3 border-l-2 border-solid border-(--violet-8) pl-4">{text}</p>
                  <p className="mb-4 text-(--soft)">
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
        <section className={panel}>
          <h2>A worked plan for three evenings</h2>
          <p className="mb-4 text-(--soft)">
            Suppose you have a local Docker installation and 30 minutes each evening. Ask the agent
            to find one free lab, check its setup instructions and adapt this schedule to the
            exercises it actually offers.
          </p>
          <ol className="grid list-none gap-3 p-0 min-[1100px]:grid-cols-3">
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
              <li key={session} className="rounded-lg bg-(--slate-3) p-4">
                <span className="font-mono text-xs text-(--violet-11)">{session}</span>
                <h3 className="my-2">{goal}</h3>
                <p className="text-(--soft)">{exercise}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className={panel}>
          <h2>When a search comes up short</h2>
          <p className="mb-4 text-(--soft)">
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
              ['OpenAPI', '/openapi.json'],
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
    </Shell>
  )
}

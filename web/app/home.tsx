import { discordInvite } from '../../shared/discord-bot'
import { DiscordIcon } from './discord-preview'
import { publicChannel } from '../../shared/telegram-channel'
import { origin } from './shared'
import { Wordmark } from './wordmark'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bot,
  Braces,
  LibraryBig,
  Rss,
  Webhook
} from 'lucide-react'
import { ComputerHistory } from './computer-history'
import { all, sections } from './catalog'
import { FeatureTour } from './feature-tour'
import { Shell } from './library'
import { SiteLink } from './navigation'
import { schemaPage } from './seo'

const examples = ['SQL', 'Python', 'Git'].map((topic) => ({
  topic,
  resources: all
    .filter((row) => row.price === 'free' && row.name.startsWith(topic) && !row.canonicalSlug)
    .slice(0, 3)
    .map(({ name, slug }) => ({ name, slug }))
}))

export const homeInfo = {
  path: '/',
  canonical: '/',
  title: 'CSBuddy | A Computer Science Library for Developers',
  description:
    'Discover computer science courses, coding challenges and research. Save resources, follow engineering blogs and automate your reading with RSS Connections.'
}
const features = [
  {
    title: 'Resource library',
    icon: LibraryBig,
    href: '/resources',
    color: 'text-[#80e5ce]',
    description:
      'Filter courses, labs and practice sites by topic and price. Bookmark your favorites for later.'
  },
  {
    title: 'RSS reader',
    icon: Rss,
    href: '/rss',
    color: 'text-[#ffb378]',
    description:
      'Catch up on engineering blogs and research papers. Save articles and build custom views.'
  },
  {
    title: 'Connections',
    icon: Webhook,
    href: '/docs/rss-connections',
    color: 'text-[#c1a5ff]',
    description:
      'Create a personal feed or deliver new posts to Telegram, Discord, Slack and other apps.'
  }
]
function Illustration({ index }: { index: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 112"
      className="absolute right-1 top-0 w-[168px]! h-auto! motion-safe:transition-transform motion-safe:duration-300 group-hover:-translate-y-1"
      fill="none"
      stroke="currentColor"
    >
      <g strokeWidth="1.45">
        {index === 0 &&
          [0, 1, 2].map((i) => (
            <g key={i} transform={'translate(0 ' + (32 - i * 15) + ')'}>
              <path d="M48 37L106 11L167 33L108 61Z" fill="#142b2a" />
              <path d="M48 37v7l60 24 59-28v-7l-59 28Z" fill="#1a5048" />
              <path d="M108 61v7M66 37l42 16 40-19" opacity=".48" />
            </g>
          ))}
        {index === 1 && (
          <g transform="translate(66 84)">
            {[20, 34, 48, 62, 76].map((r, i) => (
              <path
                key={r}
                d={'M0 -' + r + ' A' + r + ' ' + r + ' 0 0 1 ' + r + ' 0'}
                opacity={1 - i * 0.15}
                strokeWidth="3"
                strokeLinecap="round"
              />
            ))}
            <circle r="6" fill="currentColor" />
            <path d="M-33 0h22M0 12v12M12 0h101M0-10v-72" opacity=".28" strokeDasharray="3 5" />
          </g>
        )}
        {index === 2 && (
          <>
            <path
              d="M25 55H68C101 55 86 22 117 22H148M68 55H148M68 55C101 55 86 88 117 88H148"
              strokeDasharray="4 3"
            />
            {[
              [54, 55],
              [150, 22],
              [150, 55],
              [150, 88]
            ].map(([x, y], i) => (
              <g key={y + x}>
                <rect x={x - 12} y={y - 12} width="24" height="24" rx="6" fill="#292239" />
                <circle cx={x} cy={y} r={i ? 4 : 6} fill="currentColor" />
              </g>
            ))}
          </>
        )}
      </g>
    </svg>
  )
}
export function HomePage() {
  const discord = discordInvite()
  const { title, description } = homeInfo
  const schema = {
    ...schemaPage('/', '/', title, description, []),
    '@type': 'WebPage',
    name: 'CSBuddy'
  }
  return (
    <Shell collection={{ base: '/' }} sections={sections} total={all.length}>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Escaped page metadata.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replaceAll('<', '\\u003c') }}
      />
      <div className="@container">
        <section className="relative isolate overflow-hidden rounded-[22px] border border-solid border-[#283e3a] bg-[#101919] [background-image:radial-gradient(ellipse_at_78%_56%,#18463f_0%,#102321_34%,#101616_72%)]">
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-1 opacity-40 [background-image:radial-gradient(#6fc6af66_1px,transparent_1px)] [background-size:17px_17px] [mask-image:linear-gradient(100deg,transparent_23%,black_80%)]"
          />
          <div className="relative z-1 px-[clamp(23px,4.4cqw,62px)] py-[clamp(32px,5.5cqw,74px)] @min-[700px]:w-[62%] @max-[700px]:pb-0">
            <h1 className="mt-0! text-[clamp(29px,8.1cqw,54px)]! @min-[700px]:text-[5.35cqw]! leading-[1.055]! tracking-[-.057em]! font-[660]!">
              Computer science,
              <br />
              <span className="text-[#85ebd4]">all in one place.</span>
            </h1>
            <p className="mt-5! max-w-[47ch] text-[clamp(14px,1.55cqw,18px)] leading-[1.65] text-[#b2c5bf]">
              Browse {all.length.toLocaleString('en-US')} resources. Find personal programming blogs
              by topic, practice coding and follow new research from the archive.
            </p>
            <div className="flex flex-wrap gap-3 mt-7 @max-[390px]:gap-2 [&_a]:rounded-[10px] [&_a]:gap-2 [&_a]:h-12 [&_a]:px-5 [&_a]:font-semibold [&_a]:text-[14px] @max-[420px]:[&_a]:px-3 @max-[420px]:[&_a]:text-[13px] @max-[345px]:[&_a]:w-full [&_a]:justify-center [&_a]:transition-colors">
              <SiteLink
                href="/resources"
                className="bg-[#85ebd4] text-[#092b24]! hover:bg-[#a2f6e1]"
              >
                Browse resources <ArrowRight />
              </SiteLink>
              <SiteLink
                href="/rss"
                className="border border-solid border-[#3b504b] bg-[#172322] hover:bg-[#233533]"
              >
                <Rss /> RSS Feed
              </SiteLink>
            </div>
          </div>
          <ComputerHistory />
        </section>
        <div className="mt-9 mb-4 flex items-center justify-between gap-3">
          <h2 className="text-[clamp(21px,2.35cqw,28px)] tracking-[-.045em] font-[630]">
            Explore <Wordmark />
          </h2>
          <a href="/docs" className="text-(--soft)! text-[13px] gap-1.5 hover:text-(--accent)!">
            <BookOpen /> Docs
          </a>
        </div>
        <div className="grid grid-cols-1 @min-[690px]:grid-cols-3 gap-4">
          {features.map(({ title, icon: Icon, href, color, description }, index) => (
            <SiteLink
              href={href}
              key={title}
              className={
                'group relative overflow-hidden rounded-2xl border border-solid border-(--line) bg-(--slate-2) hover:border-current transition-colors flex-col items-start! p-[clamp(20px,2.2cqw,30px)] ' +
                color
              }
            >
              <div className="absolute top-0 right-0 w-full h-36 bg-[radial-gradient(ellipse_at_75%_0%,currentColor,transparent_67%)] opacity-[.11]" />
              <Illustration index={index} />
              <span className="relative grid place-items-center size-11 bg-[color-mix(in_srgb,currentColor_10%,transparent)] rounded-xl [&_svg]:size-6">
                <Icon />
              </span>
              <div className="w-full mt-12 flex items-center justify-between gap-2">
                <h3 className="text-[20px] text-(--slate-12) tracking-[-.035em] font-semibold">
                  {title}
                </h3>
                <ArrowUpRight className="motion-safe:transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              <p className="mt-2! leading-relaxed text-(--soft)">{description}</p>
            </SiteLink>
          ))}
        </div>
        <div className="my-5 grid @min-[690px]:grid-cols-2 @min-[950px]:has-[a:nth-child(3)]:grid-cols-3 gap-4">
          {(
            [
              ...(discord
                ? [
                    [
                      DiscordIcon,
                      'Discord bot',
                      'Follow topics in dedicated Discord channels.',
                      '#discord-bot'
                    ] as const
                  ]
                : []),
              [Bot, 'AI agents', 'Preview agent tasks and copy a WebMCP prompt.', '#ai-agents'],
              [Braces, 'Public API', 'Build with the catalog and RSS data.', '/api-reference']
            ] as const
          ).map(([Icon, name, details, href]) => (
            <a
              key={name}
              href={href}
              className="gap-4 p-5 rounded-xl border border-solid border-(--line) hover:bg-(--slate-2)"
            >
              <Icon className="size-6! text-(--soft)" />
              <div>
                <h3 className="font-semibold text-base">{name}</h3>
                <p className="text-(--soft) text-[13px] mt-1!">{details}</p>
              </div>
              {href.startsWith('#') ? (
                <ArrowDownRight className="ml-auto text-(--soft)" />
              ) : (
                <ArrowUpRight className="ml-auto text-(--soft)" />
              )}
            </a>
          ))}
        </div>
        <FeatureTour discord={discord} examples={examples} telegram={publicChannel(origin)} />
        <section className="flex flex-col items-start gap-5 border-0 border-t border-solid border-(--line) py-[clamp(32px,4cqw,56px)] @min-[700px]:flex-row @min-[700px]:items-center @min-[700px]:gap-8">
          <svg
            aria-hidden="true"
            viewBox="0 0 144 106"
            className="w-[96px]! @min-[700px]:w-[124px]! h-auto! shrink-0"
            fill="none"
            stroke="#0b1516"
            strokeWidth="2"
            strokeLinejoin="round"
          >
            <path d="M5 64 92 33 140 60 140 72 53 104 5 76Z" fill="#102825" />
            <path d="M5 64 53 91 140 60 94 32Z" fill="#33776d" />
            <path d="M53 91V104L140 72V60Z" fill="#27534f" />
            <path d="M10 57 22 24 98 10 122 25 135 55 54 85Z" fill="#8cd5bf" />
            <path d="M54 85 57 46 122 25 135 55Z" fill="#449988" />
            <path d="M10 57V64L54 89 135 59V55L54 83Z" fill="#32695e" />
            <path d="M22 24 91 1 122 19V26L56 50 22 31Z" fill="#76beaa" />
            <path d="M22 24 91 1 122 19 56 43Z" fill="#b3f6da" />
            <path d="M27 25 56 40 117 19" stroke="#e5fff5" />
            <path
              d="M80 13 92 20 58 31M59 24 56 32 71 33"
              stroke="#16473d"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path d="M19 55 47 70" stroke="#bdf7dc" strokeLinecap="round" />
            <path d="M66 87 88 79" stroke="#73cbb4" strokeLinecap="round" />
          </svg>
          <div>
            <h2 className="text-[clamp(23px,2.7cqw,32px)]! font-[620]! tracking-[-.04em]! leading-tight! text-balance">
              What will you learn <span className="text-[#85ebd4]">next?</span>
            </h2>
            <p className="mt-2! max-w-[52ch] text-(--soft) leading-relaxed text-pretty">
              Pick a topic, try a coding challenge, or find a course to work through at your own
              pace.
            </p>
          </div>
          <SiteLink
            href="/resources"
            className="group gap-2 text-[#85ebd4]! font-semibold whitespace-nowrap @min-[700px]:ml-auto"
          >
            Explore the library{' '}
            <ArrowRight className="motion-safe:transition-transform group-hover:translate-x-1" />
          </SiteLink>
        </section>
      </div>
    </Shell>
  )
}

import { Wordmark, brandText } from '../wordmark'
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  MessagesSquare,
  ChartColumn,
  Gauge,
  Network,
  Rss,
  Wrench,
  type LucideIcon
} from 'lucide-react'
import { EditorialPage, overline } from '../editorial/frame'
import { metadataFor } from '../seo'
import { description, documents } from './catalog'

const path = '/docs'
const title = 'Documentation'
export const metadata = metadataFor({
  path,
  canonical: path,
  title: title + ' | CSBuddy',
  description
})
const styles: Record<string, [LucideIcon, string]> = {
  discord: [MessagesSquare, 'bg-(--indigo-3) text-(--indigo-11)'],
  'rss-connections': [Rss, 'bg-(--amber-3) text-(--amber-11)'],
  'agent-access': [Bot, 'bg-(--violet-3) text-(--violet-11)'],
  'catalog-analytics': [ChartColumn, 'bg-(--mint-3) text-(--mint-11)'],
  architecture: [Network, 'bg-[#172b41] text-[#8ec8ff]'],
  maintenance: [Wrench, 'bg-(--green-3) text-(--green-11)'],
  performance: [Gauge, 'bg-(--amber-3) text-(--amber-11)']
}
export default function Docs() {
  const guides = documents()
  return (
    <EditorialPage path={path} title={title} description={description}>
      <div className="mx-auto max-w-[1140px]">
        <header className="relative isolate overflow-hidden rounded-[22px] bg-[#102723] text-[#edfdf8] border border-solid border-[#285047] px-[clamp(22px,4vw,56px)] py-[clamp(30px,5vw,64px)]">
          <svg
            aria-hidden="true"
            viewBox="0 0 400 300"
            className="absolute -z-10 h-full right-0 top-0 max-730:hidden w-[40%]"
          >
            <defs>
              <pattern id="paper-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" fill="#7ae2c4" opacity=".35" />
              </pattern>
            </defs>
            <rect width="400" height="300" fill="url(#paper-grid)" />
            <g
              stroke="#85dbbf"
              strokeWidth="1.5"
              strokeLinejoin="round"
              className="motion-safe:animate-art-arrive"
            >
              {[3, 2, 1, 0].map((n) => (
                <g key={n} transform={'translate(0 ' + n * 23 + ')'}>
                  <path d="M65 116 208 44 338 107 195 181Z" fill={n ? '#184438' : '#b0f1d9'} />
                  <path d="M65 116v10l130 65v-10z" fill="#276e5c" />
                  <path d="M195 181v10l143-74v-10z" fill="#143b32" />
                </g>
              ))}
              <path
                d="M198 77l69 34m-90-23 50 25m-71-14 68 34m-90-23 35 18"
                fill="none"
                strokeWidth="5"
                strokeLinecap="round"
                stroke="#226756"
              />
              <path d="M257 149l28-15v48l-14-5-14 20z" fill="#f5c37c" stroke="#19392e" />
            </g>
          </svg>
          <div className={overline + ' flex items-center gap-2 text-[#8adbbf]'}>
            <BookOpen size={16} /> <Wordmark />
          </div>
          <h1 className="mt-4! mb-3! text-[clamp(30px,5.3vw,74px)]! leading-[1.1]! tracking-[-.055em]!">
            Documentation
          </h1>
          <p className="m-0! max-w-[53ch] md:w-[59%] text-[clamp(15px,1.4vw,18px)] leading-relaxed text-[#bfdad1]">
            {brandText(description)}
          </p>
        </header>
        <h2 className="mt-9 mb-4 flex items-center gap-3 text-xl tracking-tight">
          All guides <span className="font-mono text-sm text-(--soft)">{guides.length}</span>
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {guides.map(({ slug, path, title, description }) => {
            const [Icon, color] = styles[slug] ?? [BookOpen, 'bg-(--slate-4)']
            return (
              <a
                key={slug}
                href={path}
                className="group block! p-6! rounded-2xl border border-solid border-(--slate-6) bg-(--slate-2) hover:border-(--mint-8) hover:bg-(--slate-3) motion-safe:transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className={'grid place-items-center size-11 rounded-xl ' + color}>
                    <Icon size={22} />
                  </span>
                  <ArrowUpRight size={18} className="text-(--soft) group-hover:text-(--mint-11)" />
                </div>
                <h3 className="mt-5 mb-2 text-lg leading-tight tracking-tight">
                  {brandText(title)}
                </h3>
                <p className="m-0! text-sm leading-relaxed text-(--slate-11)">
                  {brandText(description)}
                </p>
              </a>
            )
          })}
        </div>
      </div>
    </EditorialPage>
  )
}

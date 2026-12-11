'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { priceLabels } from '../../data/pricing.json'
import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowUpRight,
  Bookmark,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  CodeXml,
  FolderCode,
  Gamepad2,
  GraduationCap,
  LibraryBig,
  Menu,
  Network,
  Newspaper,
  Plus,
  Rss,
  School,
  Share2,
  ShieldCheck,
  SquareTerminal,
  X,
  type LucideIcon
} from 'lucide-react'
import type { Collection } from './catalog'
import { AgentCard } from './agent-card'
import { SearchBox } from './search-box'
import { Mark } from './mark'
import { SiteLink, useSiteNavigation } from './navigation'
import { RouteSkeleton } from './skeleton'
import {
  origin,
  referralUrl,
  repo,
  resourcePath,
  siteLogoPath,
  siteName,
  type Entry,
  type NavigationSection,
  type Section
} from './shared'
import { usePreferences } from './store'
import { useReader } from './rss/state'

type Navigation = {
  collection: Pick<Collection, 'base' | 'category' | 'saved' | 'topic'>
  sections: NavigationSection[]
  total: number
  rssCount?: number
}
const labels: Record<string, string> = { all: 'All', ...priceLabels }
export const label = (s: string) => labels[s] ?? s
const icons: Record<string, LucideIcon> = {
  interactive: CodeXml,
  courses: GraduationCap,
  interview: BriefcaseBusiness,
  devops: SquareTerminal,
  network: Network,
  security: ShieldCheck,
  games: Gamepad2,
  university: School,
  'practice-projects': FolderCode,
  'articles-research': Newspaper
}
function Sidebar({
  collection: c,
  sections,
  total,
  rssCount,
  close
}: Navigation & { close?: () => void }) {
  const categoryGroup = useId()
  const [liveCount, setLiveCount] = useState(rssCount)
  useEffect(() => {
    if (c.base === '/rss') return
    const controller = new AbortController()
    fetch('/rss/meta.json', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((meta) => {
        if (Number.isSafeInteger(meta?.count)) setLiveCount(meta.count)
      })
      .catch(() => {}) // Retain the build-time count when offline.
    return () => controller.abort()
  }, [c.base])
  const saved = usePreferences((s) => s.saved)
  return (
    <nav aria-label="Resource library">
      <h2>Library</h2>
      <SiteLink href="/" aria-current={c.base === '/' ? 'page' : undefined} beforeNavigate={close}>
        <LibraryBig />
        All resources<span>{total}</span>
      </SiteLink>
      <SiteLink href="/saved" aria-current={c.saved ? 'page' : undefined} beforeNavigate={close}>
        <Bookmark />
        Saved<span>{saved.length}</span>
      </SiteLink>
      <SiteLink
        href="/rss"
        aria-current={c.base === '/rss' ? 'page' : undefined}
        beforeNavigate={close}
      >
        <Rss /> RSS Feed<span>{c.base === '/rss' ? rssCount : liveCount}</span>
      </SiteLink>
      <h2>Categories</h2>
      {sections.map((s) => {
        const Icon = icons[s.id] ?? FolderCode
        const base = '/resources/' + s.id
        const active = c.category === s.id
        return (
          <div className="nav-category" key={s.id}>
            <SiteLink
              href={base}
              aria-current={active && !c.topic ? 'page' : undefined}
              beforeNavigate={close}
            >
              <Icon />
              {s.name}
              <span>{s.count}</span>
            </SiteLink>
            <details name={categoryGroup} open={active}>
              <summary aria-label={s.name + ' subcategories'}>
                <ChevronRight aria-hidden="true" />
              </summary>
              <ul>
                {s.topics.map((topic) => {
                  const path = base + '/' + topic.id
                  const selected = active && c.topic === topic.id
                  return (
                    <li key={topic.id}>
                      <SiteLink
                        href={path}
                        beforeNavigate={close}
                        aria-current={
                          selected ? (c.base === path ? 'page' : 'location') : undefined
                        }
                      >
                        {topic.name}
                        <span>{topic.count}</span>
                      </SiteLink>
                    </li>
                  )
                })}
              </ul>
            </details>
          </div>
        )
      })}
    </nav>
  )
}

export function Card({
  row: r,
  section,
  position,
  size,
  related = false
}: {
  row: Entry
  section: Section
  position?: number
  size?: number
  related?: boolean
}) {
  const { saved, toggle } = usePreferences()
  const marked = saved.includes(r.url)
  const Icon = icons[r.category] ?? FolderCode
  const Heading = related ? 'h3' : 'h2'
  return (
    <li
      className="card"
      role={position ? 'listitem' : undefined}
      aria-posinset={position}
      aria-setsize={size}
    >
      <div className="resource">
        <Mark row={r} />
        <Heading>
          <SiteLink href={resourcePath(r)}>
            {r.name}
            <ChevronRight />
          </SiteLink>
        </Heading>
      </div>
      <button
        type="button"
        className="bookmark"
        aria-label={'Save ' + r.name}
        title={marked ? 'Remove from saved' : 'Save resource'}
        aria-pressed={marked}
        onClick={() => toggle(r.url)}
      >
        <Bookmark />
      </button>
      <p>{r.description}</p>
      <div className="details">
        <SiteLink href={'/resources/' + r.category}>
          <Icon />
          {section.name}
        </SiteLink>
        <span className={'badge ' + r.price}>{label(r.price)}</span>
      </div>
    </li>
  )
}

export function Shell({
  collection: c,
  sections,
  total,
  rssCount,
  searchForm,
  children
}: Navigation & { searchForm?: React.ReactNode; children: React.ReactNode }) {
  const [drawer, setDrawer] = useState(false)

  useEffect(() => {
    usePreferences.persist?.rehydrate()
  }, [])
  return (
    <>
      <a className="skip" href="#main">
        Skip to resources
      </a>
      <header>
        <div className="top">
          <Dialog.Root open={drawer} onOpenChange={setDrawer}>
            <Dialog.Trigger className="mobile" aria-label="Open navigation">
              <Menu />
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="overlay" />
              <Dialog.Content className="drawer" aria-describedby={undefined}>
                <Dialog.Title className="sr">Navigation</Dialog.Title>
                <Dialog.Close aria-label="Close navigation">
                  <X />
                </Dialog.Close>
                <Sidebar
                  collection={c}
                  sections={sections}
                  total={total}
                  rssCount={rssCount}
                  close={() => setDrawer(false)}
                />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <SiteLink className="logo" href="/">
            <img alt="" width="30" height="30" src={siteLogoPath} />
            {siteName}
          </SiteLink>

          <div className="header-search">
            {searchForm ?? <SearchBox />}
            <AgentCard />
          </div>
          <div className="actions">
            <a
              className="suggest-resource"
              href={repo + '/issues/new?template=resource.yml'}
              aria-label="Suggest a resource"
            >
              <span className="suggest-icon">
                <Plus aria-hidden="true" />
              </span>
              <span className="header-action-label" aria-hidden="true">
                <span className="suggest-label">
                  Suggest<span> a resource</span>
                </span>
                <ArrowUpRight className="suggest-arrow" aria-hidden="true" />
              </span>
            </a>
          </div>
        </div>
      </header>
      <div className="shell">
        <aside>
          <Sidebar collection={c} sections={sections} total={total} rssCount={rssCount} />
        </aside>
        <PageContent>{children}</PageContent>
      </div>
    </>
  )
}

export function PageContent({
  children,
  className
}: {
  children: React.ReactNode
  className?: string
}) {
  const { screen } = useSiteNavigation()
  const view = usePreferences((s) => s.view)
  const feedView = useReader((s) => s.view)
  useEffect(() => {
    if (screen) window.scrollTo(0, 0)
  }, [screen])
  return (
    <main id="main" className={screen ? undefined : className}>
      <div hidden={!!screen}>{children}</div>
      {screen && <RouteSkeleton screen={screen} view={screen === 'rss' ? feedView : view} />}
    </main>
  )
}

export function DetailActions({ row }: { row: Entry }) {
  const { saved, toggle } = usePreferences()
  const marked = saved.includes(row.url)
  const url = origin + resourcePath(row)
  const manual = useRef<HTMLInputElement>(null)
  const [feedback, setFeedback] = useState<'idle' | 'copied' | 'manual'>('idle')
  useEffect(() => {
    if (feedback === 'manual') manual.current?.select()
    if (feedback !== 'copied') return
    const timer = setTimeout(() => setFeedback('idle'), 2200)
    return () => clearTimeout(timer)
  }, [feedback])

  async function share() {
    const data = {
      title: row.name + ' | ' + siteName,
      text: `I thought you might find ${row.name} useful!`,
      url
    }
    setFeedback('idle')
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
        await navigator.share(data)
        return
      }
    } catch (error) {
      // Closing the native share sheet must leave the clipboard alone.
      if (error instanceof Error && error.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(url)
      setFeedback('copied')
    } catch {
      setFeedback('manual')
    }
  }
  return (
    <div className="detail-tools">
      <div className="detail-actions">
        <a className="add" href={referralUrl(row.url)} target="_blank" rel="noopener">
          Visit website <ArrowUpRight />
          <span className="sr"> (opens in a new tab)</span>
        </a>
        <button
          type="button"
          aria-label={'Save ' + row.name}
          aria-pressed={marked}
          onClick={() => toggle(row.url)}
        >
          <Bookmark />
          {marked ? 'Saved' : 'Save'}
        </button>
        <button type="button" className="share-resource" onClick={share}>
          {feedback === 'copied' ? <Check aria-hidden="true" /> : <Share2 aria-hidden="true" />}
          {feedback === 'copied' ? 'Copied URL' : 'Share'}
        </button>
      </div>
      <span role="status" className="sr">
        {feedback === 'copied' ? 'Copied URL' : ''}
      </span>
      {feedback === 'manual' && (
        <label className="share-manual">
          Copy this link to share the resource
          <input
            ref={manual}
            readOnly
            value={url}
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
      )}
    </div>
  )
}

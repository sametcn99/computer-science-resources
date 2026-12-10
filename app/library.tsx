'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { priceLabels } from '../data/pricing.json'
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
import {
  origin,
  repo,
  resourcePath,
  type Entry,
  type NavigationSection,
  type Section
} from './shared'
import { usePreferences } from './store'

type Navigation = {
  collection: Pick<Collection, 'base' | 'category' | 'saved' | 'topic'>
  sections: NavigationSection[]
  total: number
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
function Sidebar({ collection: c, sections, total }: Navigation) {
  const categoryGroup = useId()
  const saved = usePreferences((s) => s.saved)
  return (
    <nav aria-label="Resource library">
      <h2>Library</h2>
      <a href="/" aria-current={c.base === '/' ? 'page' : undefined}>
        <LibraryBig />
        All resources<span>{total}</span>
      </a>
      <a href="/saved" aria-current={c.saved ? 'page' : undefined}>
        <Bookmark />
        Saved<span>{saved.length}</span>
      </a>
      <h2>Categories</h2>
      {sections.map((s) => {
        const Icon = icons[s.id] ?? FolderCode
        const base = '/resources/' + s.id
        const active = c.category === s.id
        return (
          <div className="nav-category" key={s.id}>
            <a href={base} aria-current={active && !c.topic ? 'page' : undefined}>
              <Icon />
              {s.name}
              <span>{s.count}</span>
            </a>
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
                      <a
                        href={path}
                        aria-current={
                          selected ? (c.base === path ? 'page' : 'location') : undefined
                        }
                      >
                        {topic.name}
                        <span>{topic.count}</span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </details>
          </div>
        )
      })}
      <AgentCard />
    </nav>
  )
}

export function Card({
  row: r,
  section,
  related = false
}: {
  row: Entry
  section: Section
  related?: boolean
}) {
  const { saved, toggle } = usePreferences()
  const marked = saved.includes(r.url)
  const Icon = icons[r.category] ?? FolderCode
  const Heading = related ? 'h3' : 'h2'
  return (
    <li className="card">
      <div className="resource">
        <Mark row={r} />
        <Heading>
          <a href={resourcePath(r)}>
            {r.name}
            <ChevronRight />
          </a>
        </Heading>
      </div>
      <button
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
        <a href={'/resources/' + r.category}>
          <Icon />
          {section.name}
        </a>
        <span className={'badge ' + r.price}>{label(r.price)}</span>
      </div>
    </li>
  )
}

export function Shell({
  collection: c,
  sections,
  total,
  searchForm,
  children
}: Navigation & { searchForm?: React.ReactNode; children: React.ReactNode }) {
  const sidebar = <Sidebar collection={c} sections={sections} total={total} />
  const headerRef = useRef<HTMLElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const header = headerRef.current
    const aside = sidebarRef.current
    const nav = aside?.querySelector('nav')
    if (!header || !aside || !nav) return

    // Keep the navigation sticky only while all its controls fit below the header.
    const updateSticky = () => {
      const available = document.documentElement.clientHeight - header.offsetHeight
      aside.toggleAttribute('data-sticky', nav.offsetHeight > 0 && nav.offsetHeight <= available)
    }

    updateSticky()
    const observer = new ResizeObserver(updateSticky)
    observer.observe(nav)
    observer.observe(header)
    window.addEventListener('resize', updateSticky)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', updateSticky)
    }
  }, [])
  useEffect(() => {
    usePreferences.persist?.rehydrate()
  }, [])
  return (
    <>
      <a className="skip" href="#main">
        Skip to resources
      </a>
      <header ref={headerRef}>
        <div className="top">
          <Dialog.Root>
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
                {sidebar}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <a className="logo" href="/">
            <img alt="" width="30" height="30" src="/logo.svg" />
            CS Resources
          </a>

          {searchForm ?? <SearchBox sections={sections} />}
          <div className="actions">
            <a className="github" href={repo} aria-label="GitHub repository">
              <svg aria-hidden="true">
                <use href="/brands.svg#github" />
              </svg>
              <span>GitHub</span>
            </a>
            <a className="add" href={repo + '/issues/new?template=resource.yml'}>
              <Plus />{' '}
              <span>
                Suggest<span> a resource</span>
              </span>
            </a>
          </div>
        </div>
      </header>
      <div className="shell">
        <aside ref={sidebarRef}>{sidebar}</aside>
        <main id="main">{children}</main>
      </div>
    </>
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
      title: row.name + ' | CS Resources',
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
        <a className="add" href={row.url} target="_blank" rel="noopener noreferrer">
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

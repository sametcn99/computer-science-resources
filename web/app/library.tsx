'use client'
import { useBrowserTools } from './profile/browser'
import { Follow } from './profile/follow'
import { Organize, reference } from './profile/organize'
import { Highlight } from './facet-controls'
import { loadProfile } from './profile/state'
import { CircleUserRound } from 'lucide-react'
import { NewResource } from './new-resource'
import { Wordmark } from './wordmark'
import { focusAfterRemoval } from './archive-position'
import { copyText, notify } from './notice'

import { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import { priceLabels } from '../../data/pricing.json'
import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowUpRight,
  Bookmark,
  Bot,
  BriefcaseBusiness,
  ChevronRight,
  CodeXml,
  FolderCode,
  Gamepad2,
  GraduationCap,
  House,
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
import { SearchBox } from './search-box'
import { Mark } from './mark'
import { prepareArchive, SiteLink, useSiteNavigation } from './navigation'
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

const headerActionLabel = `header-action-label inline-flex items-center flex-none gap-[8px] whitespace-nowrap min-[951px]:max-inline-0
  min-[951px]:overflow-hidden min-[951px]:opacity-[0]
  min-[951px]:[transition:max-inline-size_240ms_cubic-bezier(0.2,0.65,0.3,1),opacity_160ms_ease]
  min-[951px]:[&>span]:ms-[8px]
  min-[951px]:[:is(.agent-trigger,.suggest-resource):is(:hover,:focus-visible)_&]:max-inline-[13em]
  min-[951px]:[:is(.agent-trigger,.suggest-resource):is(:hover,:focus-visible)_&]:opacity-[1]
  max-950:[.agent-trigger_&]:hidden max-700:[.suggest-resource_&]:gap-[6px]`

const srClasses =
  'absolute p-0 -m-px overflow-hidden [clip-path:inset(50%)] whitespace-nowrap [border:0] size-px'

type Navigation = {
  collection: Pick<Collection, 'base' | 'category' | 'topic'>
  sections: NavigationSection[]
  total: number
  rssCount?: number
}
const labels: Record<string, string> = { all: 'All', ...priceLabels }
export const label = (s: string) => labels[s] ?? s

const priceClasses: Record<string, string> = {
  free: 'text-(--green-11) bg-(--green-3)',
  freemium: 'text-(--violet-11) bg-(--violet-3)',
  paid: 'text-(--amber-11) bg-(--amber-3)'
}

export function PriceBadge({ price, raw = false }: { price: string; raw?: boolean }) {
  return (
    <span
      className={`badge ${price} rounded-[6px] px-[9px] py-[3px] text-[11.5px] font-[550] ${raw ? 'capitalize' : ''} ${priceClasses[price] ?? ''}`}
    >
      {raw ? price : label(price)}
    </span>
  )
}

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
type FeedMetadata = { count: number; publishers: Map<string, string>; followable: Set<string> }
const ResourcePublishers = createContext<FeedMetadata | null>(null)

function useResourceFeed(url: string) {
  const feeds = useContext(ResourcePublishers)
  const publisher = feeds?.publishers.get(url)
  return { publisher, followUrl: publisher ?? (feeds?.followable.has(url) ? url : undefined) }
}

export function ResourceFeedInfo({ url, feed }: { url: string; feed?: string }) {
  const { publisher, followUrl } = useResourceFeed(url)
  if (!feed && !followUrl) return null
  return (
    <section
      id="rss-feed"
      aria-label="RSS feed"
      className="mt-4 flex w-fit max-w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-solid border-(--line) bg-(--slate-1) px-4 py-3 text-[13px] scroll-mt-[calc(var(--header-height)+16px)]"
    >
      <span className="inline-flex items-center gap-2 font-semibold">
        <Rss className="size-4! text-(--accent)" aria-hidden="true" />
        RSS feed
      </span>
      {publisher ? (
        <SiteLink
          className="text-(--accent)! hover:underline"
          href={'/rss?' + new URLSearchParams({ source: publisher })}
        >
          View posts in CSBuddy <ChevronRight aria-hidden="true" className="size-4!" />
        </SiteLink>
      ) : followUrl ? (
        <span className="text-(--soft)">No posts in CSBuddy from the last 30 days.</span>
      ) : null}
      {feed && (
        <a
          className="inline-flex items-center gap-1.5 font-medium text-(--accent)! hover:underline"
          href={feed}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open original feed <ArrowUpRight aria-hidden="true" className="size-4!" />
        </a>
      )}
    </section>
  )
}

const metadata = new Map<boolean, { until: number; value: Promise<FeedMetadata | null> }>()

function feedMetadata(resources: boolean) {
  const cached = metadata.get(resources)
  if (cached && cached.until > Date.now()) return cached.value
  const value = fetch(resources ? '/rss/meta.json?resources=1' : '/rss/meta.json')
    .then(async (response) => {
      if (!response.ok) return null
      const {
        count,
        resources: groups = [],
        followable
      }: { count: number; resources?: string[][]; followable?: string[] } = await response.json()
      const publishers = new Map<string, string>()
      for (const group of groups) {
        for (const url of group) publishers.set(url, group[0])
      }
      return { count, publishers, followable: new Set(followable) }
    })
    .catch(() => null)
  metadata.set(resources, { until: Date.now() + 60000, value })
  return value
}

function Sidebar({
  collection: c,
  sections,
  total,
  rssCount,
  close
}: Navigation & { close?: () => void }) {
  const categoryGroup = useId()
  return (
    <nav aria-label="Resource library">
      <h2>Library</h2>
      <SiteLink href="/" aria-current={c.base === '/' ? 'page' : undefined} beforeNavigate={close}>
        <House /> Home
      </SiteLink>
      <SiteLink
        href="/resources"
        aria-current={c.base === '/resources' ? 'page' : undefined}
        beforeNavigate={close}
      >
        <LibraryBig />
        All resources<span>{total}</span>
      </SiteLink>
      <SiteLink
        href="/rss"
        aria-current={c.base === '/rss' ? 'page' : undefined}
        beforeNavigate={close}
      >
        <Rss /> RSS Feed<span>{rssCount}</span>
      </SiteLink>
      <SiteLink
        href="/profile"
        beforeNavigate={close}
        aria-current={c.base === '/profile' ? 'page' : undefined}
      >
        <CircleUserRound /> Profile
      </SiteLink>
      <h2>Categories</h2>
      {sections.map((s) => {
        const Icon = icons[s.id] ?? FolderCode
        const base = '/resources/' + s.id
        const active = c.category === s.id
        return (
          <div
            className="nav-category relative m-[3px_0] [aside_&>a]:m-[0_34px_0_0] [aside_&>a]:pr-[4px] [aside_&>a]:gap-[8px]
              [aside_&>a]:h-auto [aside_&>a]:min-h-[42px] [.drawer_&>a]:m-[0_34px_0_0] [.drawer_&>a]:pr-[4px]
              [.drawer_&>a]:gap-[8px] [.drawer_&>a]:h-auto [.drawer_&>a]:min-h-[42px] [&_summary]:absolute [&_summary]:top-[3px]
              [&_summary]:right-0 [&_summary]:grid [&_summary]:place-items-center [&_summary]:w-[32px] [&_summary]:h-[36px]
              [&_summary]:text-(--soft) [&_summary]:cursor-pointer [&_summary]:[list-style:none] [&_summary]:rounded-[7px]
              [&_summary::-webkit-details-marker]:hidden [&_summary:hover]:[background:var(--slate-3)]
              [&_summary:hover]:text-(--slate-12) [&_summary_svg]:size-[16px]
              [&_details[open]>summary_svg]:transform-[rotate(90deg)] [&_ul]:[list-style:none] [&_ul]:m-[2px_0_8px_21px]
              [&_ul]:pl-[9px] [&_ul]:[border-left:1px_solid_var(--slate-6)] [aside_&_li_a]:text-[12.5px]
              [aside_&_li_a]:leading-[1.45] [aside_&_li_a]:gap-[8px] [aside_&_li_a]:min-h-[36px] [aside_&_li_a]:h-auto
              [aside_&_li_a]:m-[2px_0] [aside_&_li_a]:p-[7px_10px] [aside_&_li_a]:wrap-anywhere [.drawer_&_li_a]:text-[12.5px]
              [.drawer_&_li_a]:leading-[1.45] [.drawer_&_li_a]:gap-[8px] [.drawer_&_li_a]:min-h-[36px] [.drawer_&_li_a]:h-auto
              [.drawer_&_li_a]:m-[2px_0] [.drawer_&_li_a]:p-[7px_10px] [.drawer_&_li_a]:wrap-anywhere
              [aside_&_li_a_span]:text-[11.5px] [.drawer_&_li_a_span]:text-[11.5px]
              motion-safe:[&_summary_svg]:[transition:transform_220ms_cubic-bezier(0.2,0.7,0.3,1)]"
            key={s.id}
          >
            <SiteLink
              href={base}
              aria-current={active && !c.topic ? 'page' : undefined}
              beforeNavigate={close}
            >
              <Icon />
              {s.name}
              <span>{s.count}</span>
            </SiteLink>
            <details
              name={categoryGroup}
              open={active}
              className="[&::details-content]:grid [&::details-content]:grid-rows-[0fr] [&::details-content]:opacity-0
                [&[open]::details-content]:grid-rows-[1fr] [&[open]::details-content]:opacity-100
                motion-safe:[&::details-content]:[transition:grid-template-rows_220ms_cubic-bezier(0.2,0.7,0.3,1),opacity_160ms_ease,content-visibility_220ms_allow-discrete]"
            >
              <summary aria-label={s.name + ' subcategories'}>
                <ChevronRight aria-hidden="true" />
              </summary>
              <div className="min-h-0 overflow-hidden">
                <ul>
                  {s.topics.map((topic) => {
                    const path = s.topics.length === 1 ? base : base + '/' + topic.id
                    const selected = active && c.topic === topic.id
                    const nested = active && c.topic?.startsWith(topic.id + '/')
                    return (
                      <li
                        key={topic.id}
                        className={topic.subtopics ? 'relative [&>a]:mr-[34px]!' : undefined}
                      >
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
                        {topic.subtopics && (
                          <details open={!!(selected || nested)}>
                            <summary aria-label={topic.name + ' subtopics'} className="top-0!">
                              <ChevronRight aria-hidden="true" />
                            </summary>
                            <ul aria-label={topic.name + ' subtopics'}>
                              {topic.subtopics.map((child) => {
                                const href = path + '/' + child.id
                                return (
                                  <li key={child.id}>
                                    <SiteLink
                                      href={href}
                                      beforeNavigate={close}
                                      aria-current={
                                        c.topic === topic.id + '/' + child.id
                                          ? c.base === href
                                            ? 'page'
                                            : 'location'
                                          : undefined
                                      }
                                    >
                                      {child.name}
                                      <span>{child.count}</span>
                                    </SiteLink>
                                  </li>
                                )
                              })}
                            </ul>
                          </details>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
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
  reason,
  related = false
}: {
  row: Entry
  section: Section
  position?: number
  size?: number
  reason?: string
  related?: boolean
}) {
  const { saved, toggle } = usePreferences()
  const marked = saved.includes(r.url)
  const { publisher, followUrl } = useResourceFeed(r.url)
  const feedLabel = (publisher ? 'View RSS posts from ' : 'View RSS details for ') + r.name
  const Icon = icons[r.category] ?? FolderCode
  const Heading = related ? 'h3' : 'h2'
  return (
    <li
      data-followable={followUrl ? true : undefined}
      className="card min-[951px]:[.list_&]:data-[followable]:pr-[132px] data-[returned=true]:border-(--mint-8) flex relative flex-col min-w-0 [background:var(--slate-2)] p-[20px] [border:1px_solid_var(--line)] rounded-[13px]
        [transition:background_0.15s,border-color_0.15s] [&:hover]:border-(--slate-7)
        [&:hover]:[background:color-mix(in_srgb,var(--slate-2)_75%,var(--slate-3))] [&_:is(h2,h3)]:text-[16px]
        [&_:is(h2,h3)]:leading-[1.35] [&_:is(h2,h3)]:font-[620] [&_:is(h2,h3)]:tracking-[-0.35px] [&_:is(h2,h3)]:wrap-anywhere
        [&_:is(h2,h3)_a]:inline [&_:is(h2,h3)_svg]:ml-[5px] [&_:is(h2,h3)_svg]:text-[#969ca4] [&_:is(h2,h3)_svg]:align-[-2px]
        [&_:is(h2,h3)_svg]:size-[15px] [&_:is(h2,h3)_a::after]:[content:''] [&_:is(h2,h3)_a::after]:absolute
        [&_:is(h2,h3)_a::after]:inset-0 [&_:is(h2,h3)_a::after]:rounded-[13px] [&_:is(h2,h3)_a:focus-visible]:[outline:0]
        [&_:is(h2,h3)_a:focus-visible::after]:[outline:2px_solid_var(--accent)]
        [&_:is(h2,h3)_a:focus-visible::after]:outline-offset-2 [&_p]:text-(--soft) [&_p]:text-[13.5px] [&_p]:leading-[1.6]
        [&_p]:m-[15px_0_22px] [&_p]:wrap-anywhere [.list_&]:grid [.list_&]:grid-cols-[1fr_auto] [.list_&]:gap-x-[20px]
        [.list_&]:p-[16px_60px_16px_18px] [.list_&_p]:col-1 [.list_&_p]:m-[5px_0_0_44px] max-950:[.list_&]:flex
        max-950:[.list_&]:p-[17px] max-700:p-[18px] max-700:[&_p]:m-[12px_0_17px] max-700:[&_p]:text-[14px]
        max-700:[.list_&_p]:ml-0 max-700:[.list_&]:p-[10px_14px] [.rss_&_p]:m-[9px_0_0] [.rss_&_p]:line-clamp-2
        [.rss_&]:pb-[10px] [.rss_.results:not(.grid-view)_&]:grid
        [.rss_.results:not(.grid-view)_&]:grid-cols-[minmax(0,1fr)_auto]
        [.rss_.results:not(.grid-view)_&]:[grid-template-areas:'source_details'_'title_details'_'summary_details']
        [.rss_.results:not(.grid-view)_&]:items-center [.rss_.results:not(.grid-view)_&]:gap-[5px_16px]
        [.rss_.results:not(.grid-view)_&]:p-[12px_16px] [.rss_.results:not(.grid-view)_&_p]:[grid-area:summary]
        [.rss_.results:not(.grid-view)_&_p]:m-0 [.rss_.results[data-view=compact]_&_h2]:text-[14px]
        max-700:[.rss_.results[data-view=list]_&]:grid-cols-[minmax(0,1fr)]
        max-700:[.rss_.results[data-view=list]_&]:[grid-template-areas:'source'_'title'_'summary'_'details']"
      role={position ? 'listitem' : undefined}
      aria-posinset={position}
      aria-setsize={size}
    >
      <div
        className="resource [[data-followable]_&]:pr-[76px] min-[951px]:[.list_[data-followable]_&]:pr-0 flex items-center gap-[12px] mr-[31px] min-h-[34px] [.list_&]:m-0 max-950:[.list_&]:mr-[30px]
          [.skeleton-results[data-skeleton-feed=grid]_&]:mbe-[16px]
          [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:[grid-area:source]
          [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:min-h-[24px]
          [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:m-0 [.rss_&]:gap-[10px] [.rss_&]:mb-[16px]
          [.rss_&_div]:min-w-0 [.rss_&_strong]:block [.rss_&_strong]:text-[13px] [.rss_&_strong]:font-[550]
          [.rss_&_strong]:truncate [.rss_&_time]:block [.rss_&_time]:mt-px [.rss_&_time]:text-[12px] [.rss_&_time]:text-(--soft)
          [.rss_.results:not(.grid-view)_&]:[grid-area:source] [.rss_.results:not(.grid-view)_&]:m-0
          [.rss_.results:not(.grid-view)_&]:min-h-[24px] [.rss_.results:not(.grid-view)_&>div]:flex
          [.rss_.results:not(.grid-view)_&>div]:items-baseline [.rss_.results:not(.grid-view)_&>div]:gap-[8px]
          [.rss_.results:not(.grid-view)_&_time]:m-0 [.rss_.results:not(.grid-view)_&_time]:whitespace-nowrap
          [.rss_.results:not(.grid-view)_&_:is(.brand,.initial)]:text-[13px]
          [.rss_.results:not(.grid-view)_&_:is(.brand,.initial)]:rounded-[5px]
          [.rss_.results:not(.grid-view)_&_:is(.brand,.initial)]:size-[22px] [.rss_.results[data-view=compact]_&]:gap-[7px]
          [.rss_.results[data-view=compact]_&]:min-h-[18px] [.rss_.results[data-view=compact]_&_strong]:text-[12px]"
      >
        <Mark row={r} />
        <Heading className="[li[data-returned=true]_&]:text-(--accent) [li[data-returned=true]_&]:before:content-['Last_opened'] [li[data-returned=true]_&]:before:block [li[data-returned=true]_&]:before:text-xs">
          <SiteLink
            data-umami-event="resource_open"
            data-umami-event-topic={r.topic}
            data-umami-event-price={r.price}
            data-umami-event-placement="card"
            href={resourcePath(r)}
          >
            <Highlight text={r.name} />
            <ChevronRight />
          </SiteLink>
          {!related && <NewResource addedAt={r.addedAt} />}
        </Heading>
      </div>
      <div
        className="absolute top-[16px] right-[12px] z-1 flex text-[#a1a7ae] [&>*]:size-[36px] [&>*]:rounded-[7px]
          [&>*:hover]:text-(--accent) [&>*:hover]:bg-(--slate-3) [.list_&]:top-[calc(50%-18px)]
          max-950:[.list_&]:top-[16px] max-700:[.list_&]:top-[9px]"
      >
        {followUrl && <Follow compact url={followUrl} name={r.name} />}
        {followUrl && (
          <SiteLink
            href={
              publisher
                ? '/rss?' + new URLSearchParams({ source: publisher })
                : resourcePath(r) + '#rss-feed'
            }
            aria-label={feedLabel}
            title={feedLabel}
            className="justify-center"
          >
            <Rss aria-hidden="true" />
          </SiteLink>
        )}
        <button
          type="button"
          className="bookmark aria-pressed:text-(--accent) aria-pressed:[background:var(--slate-3)]
          [&[aria-pressed=true]_svg]:fill-[currentColor]"
          aria-label={'Save ' + r.name}
          title={marked ? 'Remove from saved' : 'Save resource'}
          aria-pressed={marked}
          onClick={(event) => {
            if (
              marked &&
              location.pathname === '/resources' &&
              new URLSearchParams(location.search).get('saved') === '1'
            )
              focusAfterRemoval(event.currentTarget)
            toggle(r)
          }}
        >
          <Bookmark />
        </button>
      </div>
      <p>
        {reason && <span className="text-(--accent) text-xs">{reason} · </span>}
        {r.accessCheck?.status === 'unconfirmed' && <strong>Access unconfirmed · </strong>}
        <Highlight text={r.description} />
      </p>
      <div
        className="details flex flex-wrap items-center justify-between gap-[8px] [&_.organize]:ml-auto mt-auto text-[12px] text-(--soft) [&_a:hover]:text-(--accent)
          [&_a]:relative [&_a]:gap-[7px] [&_a]:min-h-[26px] [&_svg]:size-[15px] [.list_&]:col-2 [.list_&]:row-[1/3] [.list_&]:m-0
          [.list_&]:gap-[18px] max-950:[.list_&]:m-[8px_0_0_44px] max-700:[.list_&]:ml-0
          [.skeleton-results_&]:min-h-[26px] [.skeleton-results.list_&]:min-w-[105px]
          [.skeleton-results[data-skeleton-feed=grid]_&]:min-h-[36px]
          [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:[grid-area:details]
          [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:m-0 [.rss_&]:pt-[13px]
          [.rss_.results:not(.grid-view)_&]:[grid-area:details] [.rss_.results:not(.grid-view)_&]:gap-[12px]
          [.rss_.results:not(.grid-view)_&]:m-0 [.rss_.results:not(.grid-view)_&]:p-0"
      >
        <SiteLink href={'/resources/' + r.category}>
          <Icon />
          {section.name}
        </SiteLink>
        <Organize item={reference(r)} />
        {r.price === 'freemium' ? (
          <button
            type="button"
            className="relative z-1 min-h-8"
            aria-label="What does Freemium mean?"
            onClick={() => notify('Some features may cost extra. Check the provider.', 'warning')}
          >
            <PriceBadge price={r.price} />
          </button>
        ) : (
          <PriceBadge price={r.price} />
        )}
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
  fullWidth = false,
  children
}: Navigation & { fullWidth?: boolean; searchForm?: React.ReactNode; children: React.ReactNode }) {
  useBrowserTools()
  const [drawer, setDrawer] = useState(false)
  const [feed, setFeed] = useState<FeedMetadata | null>(null)
  const showSidebar = !fullWidth || drawer
  useEffect(() => {
    if (!showSidebar || c.base === '/rss') return
    let active = true
    feedMetadata(c.base.startsWith('/resource')).then((meta) => {
      if (active) setFeed(meta)
    })
    return () => {
      active = false
    }
  }, [c.base, showSidebar])

  useEffect(() => {
    function refresh() {
      loadProfile()
      usePreferences.persist?.rehydrate()
      useReader.persist?.rehydrate()
    }
    function storage(e: StorageEvent) {
      if (!e.key || ['csbuddy-profile-v1', 'cs-resources', 'cs-resources-rss'].includes(e.key))
        refresh()
    }
    refresh()
    window.addEventListener('storage', storage)
    window.addEventListener('pageshow', refresh)
    return () => {
      window.removeEventListener('storage', storage)
      window.removeEventListener('pageshow', refresh)
    }
  }, [])
  return (
    <>
      <a
        className="skip [&:not(:focus)]:absolute [&:not(:focus)]:p-0 [&:not(:focus)]:-m-px [&:not(:focus)]:overflow-hidden
          [&:not(:focus)]:[clip-path:inset(50%)] [&:not(:focus)]:whitespace-nowrap [&:not(:focus)]:[border:0]
          [&:not(:focus)]:size-px [&:focus]:fixed [&:focus]:left-[14px] [&:focus]:top-[14px] [&:focus]:z-10
          [&:focus]:text-[black] [&:focus]:[background:var(--accent)] [&:focus]:p-[12px]"
        href="#main"
      >
        Skip to resources
      </a>
      <header
        className="[header:where(&)]:[background:var(--slate-1)] [header:where(&)]:[border-bottom:1px_solid_var(--line)]
          [header:where(&)]:sticky [header:where(&)]:top-0 [header:where(&)]:z-3"
      >
        <div
          className="top flex items-center max-w-[1640px] m-auto h-[calc(var(--header-height)-1px)] p-[0_var(--gap)_0_0] gap-(--gap)
            max-950:gap-[14px] max-950:p-[0_20px] max-700:h-auto max-700:flex-wrap max-700:gap-[10px_6px]
            max-700:p-[10px_16px_13px]"
        >
          <Dialog.Root
            open={drawer}
            onOpenChange={(open) => {
              if (open) prepareArchive()
              setDrawer(open)
            }}
          >
            <Dialog.Trigger
              className={`mobile ${fullWidth ? 'flex ml-4' : 'hidden'} max-950:flex max-950:w-[36px] max-950:h-[40px] max-950:[&_svg]:size-[22px] max-700:ml-[-7px]`}
              aria-label="Open navigation"
            >
              <Menu />
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay
                className="overlay fixed inset-0 z-4 [background:#0009] motion-safe:[&[data-state=open]]:animate-overlay-enter
                  motion-safe:[&[data-state=closed]]:animate-overlay-exit [.agent-rss-overlay&]:z-24"
              />
              <Dialog.Content
                className="drawer [&_nav]:p-[33px_17px] [&_h2]:text-[11px] [&_h2]:uppercase [&_h2]:font-[620] [&_h2]:text-(--soft)
                  [&_h2]:tracking-[1.3px] [&_h2]:m-[0_13px_12px] [&_a]:text-(--soft) [&_a]:font-[480] [&_a]:gap-[12px]
                  [&_a]:p-[0_13px] [&_a]:h-[42px] [&_a]:m-[3px_0] [&_a]:rounded-[8px] [&_a]:text-[13.5px] [&_a_span]:flex-none
                  [&_a_span]:whitespace-nowrap [&_a_span]:ml-auto [&_a_span]:text-[12px]
                  [&_a_span]:[font-variant-numeric:tabular-nums] [&_a_span]:text-[#999fa7]
                  [&_a:hover]:[background:var(--slate-3)] [&_a:hover]:text-(--slate-12)
                  [&_a[aria-current]]:[background:color-mix(in_srgb,var(--mint-9)_10%,transparent)]
                  [&_a[aria-current]]:text-(--accent) [&_a[aria-current]_span]:text-inherit [&_a+h2]:mt-[27px] [&_a+h2]:pt-[25px]
                  [&_a+h2]:[border-top:1px_solid_var(--line)] [--panel-offset-x:-100%] fixed z-5 inset-[0_auto_0_0]
                  w-[min(310px,92vw)] overflow-auto [background:var(--slate-1)] [&>button]:absolute [&>button]:right-[14px]
                  [&>button]:top-[18px] [&>button]:size-[40px] motion-safe:[&[data-state=open]]:animate-panel-enter
                  motion-safe:[&[data-state=closed]]:animate-panel-exit"
                aria-describedby={undefined}
              >
                <Dialog.Title className={`sr ${srClasses}`}>Navigation</Dialog.Title>
                <Dialog.Close aria-label="Close navigation">
                  <X />
                </Dialog.Close>
                <Sidebar
                  collection={c}
                  sections={sections}
                  total={total}
                  rssCount={rssCount ?? feed?.count}
                  close={() => setDrawer(false)}
                />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <SiteLink
            className="logo w-(--side) pl-[30px] gap-[8px] flex-none text-[23px] max-1200:pl-[22px]
              max-950:w-auto max-950:p-0 max-950:mr-[10px] max-700:text-[19px] max-700:m-0
              max-700:gap-[8px] max-700:[&_img]:size-[27px]"
            href="/"
          >
            <img alt="" width="32" height="32" src={siteLogoPath} />
            <Wordmark />
          </SiteLink>

          <div className="header-search flex items-center flex-1 min-w-0 gap-[8px] max-700:order-4 max-700:flex-[1_0_100%]">
            {searchForm ?? <SearchBox />}
            <SiteLink
              href="/agents"
              aria-label="Agents"
              className="agent-trigger inline-flex flex-none items-center justify-center h-[40px] px-[11px] rounded-[9px]
                border border-solid border-(--slate-6) bg-(--slate-2) text-(--slate-12) text-[13px] font-[580]
                hover:border-(--violet-7) hover:bg-(--violet-3) [&_svg]:text-(--violet-11) max-950:w-[42px] max-950:p-0"
            >
              <Bot aria-hidden="true" />
              <span className={headerActionLabel} aria-hidden="true">
                <span>Agents</span>
              </span>
            </SiteLink>
          </div>
          <div className="actions flex items-center ml-auto whitespace-nowrap">
            <a
              className="suggest-resource min-h-[40px] gap-[8px] p-[0_10px_0_5px] rounded-[9px] [border:1px_solid_transparent]
                text-(--mint-12) text-[13px] font-[630] motion-safe:[transition:background-color_200ms_ease,border-color_200ms_ease]
                hover:bg-(--slate-2) hover:border-(--slate-7) focus-visible:bg-(--slate-2) focus-visible:border-(--slate-7)
                min-[951px]:gap-0 min-[951px]:px-[7px] max-700:pr-[8px] max-700:gap-[6px]"
              href={repo + '/issues/new?template=resource.yml'}
              aria-label="Suggest a collection"
            >
              <span
                className="suggest-icon grid place-items-center rounded-[6px] bg-(--mint-9) text-(--mint-1) size-[26px] [&_svg]:size-[16px]
                  motion-safe:transition-colors [.suggest-resource:is(:hover,:focus-visible)_&]:bg-(--mint-10)"
              >
                <Plus aria-hidden="true" />
              </span>
              <span className={headerActionLabel} aria-hidden="true">
                <span className="suggest-label max-700:[&_span]:hidden">
                  Suggest<span> a collection</span>
                </span>
                <ArrowUpRight
                  className="suggest-arrow text-(--mint-11) size-[13px]"
                  aria-hidden="true"
                />
              </span>
            </a>
          </div>
        </div>
      </header>
      {fullWidth ? (
        <PageContent className="p-0!">{children}</PageContent>
      ) : (
        <div className="shell max-w-[1640px] m-auto grid grid-cols-[var(--side)_minmax(0,1fr)] min-h-[calc(100dvh-var(--header-height))] max-950:block">
          <aside
            className="[aside:where(&)]:[border-right:1px_solid_var(--line)] [aside:where(&)_nav]:p-[33px_17px] [aside:where(&)>nav]:sticky
            [aside:where(&)>nav]:top-(--header-height) [aside:where(&)>nav]:max-h-[calc(100dvh-var(--header-height))]
            [aside:where(&)>nav]:overflow-y-auto [aside:where(&)>nav]:scrollbar-none [aside:where(&)_h2]:text-[11px]
            [aside:where(&)_h2]:uppercase [aside:where(&)_h2]:font-[620] [aside:where(&)_h2]:text-(--soft)
            [aside:where(&)_h2]:tracking-[1.3px] [aside:where(&)_h2]:m-[0_13px_12px] [aside:where(&)_a]:text-(--soft)
            [aside:where(&)_a]:font-[480] [aside:where(&)_a]:gap-[12px] [aside:where(&)_a]:p-[0_13px] [aside:where(&)_a]:h-[42px]
            [aside:where(&)_a]:m-[3px_0] [aside:where(&)_a]:rounded-[8px] [aside:where(&)_a]:text-[13.5px]
            [aside:where(&)_a_span]:flex-none [aside:where(&)_a_span]:whitespace-nowrap [aside:where(&)_a_span]:ml-auto
            [aside:where(&)_a_span]:text-[12px] [aside:where(&)_a_span]:[font-variant-numeric:tabular-nums]
            [aside:where(&)_a_span]:text-[#999fa7] [aside:where(&)_a:hover]:[background:var(--slate-3)]
            [aside:where(&)_a:hover]:text-(--slate-12)
            [aside:where(&)_a[aria-current]]:[background:color-mix(in_srgb,var(--mint-9)_10%,transparent)]
            [aside:where(&)_a[aria-current]]:text-(--accent) [aside:where(&)_a[aria-current]_span]:text-inherit
            [aside:where(&)_a+h2]:mt-[27px] [aside:where(&)_a+h2]:pt-[25px]
            [aside:where(&)_a+h2]:[border-top:1px_solid_var(--line)] max-1200:[aside:where(&)_nav]:px-[10px]
            max-950:[aside:where(&)]:hidden"
          >
            <Sidebar
              collection={c}
              sections={sections}
              total={total}
              rssCount={rssCount ?? feed?.count}
            />
          </aside>
          <ResourcePublishers.Provider value={feed}>
            <PageContent>{children}</PageContent>
          </ResourcePublishers.Provider>
        </div>
      )}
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
    <main
      id="main"
      className={`[main:where(&)]:p-[34px_var(--gap)] [main:where(&)]:min-w-0 max-700:[main:where(&)]:pt-[23px]
        ${(screen ? undefined : className) ?? ''}`}
    >
      <div hidden={!!screen}>{children}</div>
      {screen && <RouteSkeleton screen={screen} view={screen === 'rss' ? feedView : view} />}
    </main>
  )
}

export function DetailActions({ row }: { row: Entry }) {
  const { saved, toggle } = usePreferences()
  const marked = saved.includes(row.url)
  const { followUrl } = useResourceFeed(row.url)
  const url = origin + resourcePath(row)
  const manual = useRef<HTMLInputElement>(null)
  const [fallback, setFallback] = useState(false)
  useEffect(() => {
    if (fallback) manual.current?.select()
  }, [fallback])

  async function share() {
    const data = {
      title: row.name + ' | ' + siteName,
      text: `I thought you might find ${row.name} useful!`,
      url
    }
    setFallback(false)
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
        await navigator.share(data)
        return
      }
    } catch (error) {
      // Closing the native share sheet must leave the clipboard alone.
      if (error instanceof Error && error.name === 'AbortError') return
    }
    await copyText(url, 'Resource link copied', () => setFallback(true))
  }
  return (
    <div
      className="detail-tools flex-none grid gap-[10px] max-800:order-1 max-800:mt-[18px]
        min-[1250px]:has-[.follow-publisher]:grid-cols-[1fr_auto] min-[601px]:max-800:has-[.follow-publisher]:grid-cols-[1fr_auto]
        [&_.follow-publisher]:h-[40px] [&_.follow-publisher]:text-[13px] [&_.follow-publisher]:text-(--accent)
        [&_.follow-publisher]:border-(--mint-7) [&_.follow-publisher:hover]:bg-(--mint-3)"
    >
      <div
        className="detail-actions flex items-center gap-[10px] [&>*]:text-[13px] [&>*]:justify-center [&>*]:h-[40px] [&>*]:gap-[8px]
          [&_button]:text-(--slate-12) [&_button]:[border:1px_solid_var(--slate-6)] [&_button]:rounded-[8px]
          [&_button]:p-[0_14px] [&_button]:[background:var(--slate-3)] [&_button]:font-[550]
          [&_button:hover]:[background:var(--slate-4)] [&_button[aria-pressed=true]]:text-(--accent)
          [&_button[aria-pressed=true]_svg]:fill-[currentColor] max-800:[&>*]:flex-auto max-480:grid
          max-480:grid-cols-2 max-480:[&_button]:px-[6px]"
      >
        <a
          className="add [background:var(--accent)] text-(--mint-1) font-[630] p-[0_15px] h-[39px] rounded-[8px] gap-[6px]
            [&:hover]:[background:var(--mint-10)] max-700:h-[35px] max-700:p-[0_10px] max-700:gap-[4px]
            max-480:[.detail-actions_&]:col-span-full"
          href={referralUrl(row.url)}
          data-umami-event="source_visit"
          data-umami-event-topic={row.topic}
          data-umami-event-price={row.price}
          data-umami-event-placement="detail"
          target="_blank"
          rel="noopener"
        >
          Visit website <ArrowUpRight />
          <span className={`sr ${srClasses}`}> (opens in a new tab)</span>
        </a>
        <button
          type="button"
          aria-label={'Save ' + row.name}
          aria-pressed={marked}
          onClick={() => toggle(row)}
        >
          <Bookmark />
          {marked ? 'Saved' : 'Save'}
        </button>
        <button
          type="button"
          className="share-resource [.detail-actions_&]:min-w-[128px]"
          onClick={share}
        >
          <Share2 aria-hidden="true" /> Share
        </button>
      </div>
      {followUrl && <Follow url={followUrl} name={row.name} />}
      {fallback && (
        <label
          className="share-manual col-span-full grid gap-[6px] mt-[12px] text-(--soft) text-[13px] [&_input]:min-w-0 [&_input]:w-full
            [&_input]:[background:var(--slate-1)] [&_input]:text-(--slate-12) [&_input]:[border:1px_solid_var(--slate-6)]
            [&_input]:rounded-[8px] [&_input]:p-[9px]"
        >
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

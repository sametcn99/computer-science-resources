'use client'
import { useState, useEffect, useRef, Suspense, lazy, type ReactNode } from 'react'
import { enabled } from '../discovery/features'
import { useDashboard, type Board } from './use-dashboard'
import { Header, Controls, type Edit } from './header'
import { Activity, Setup } from './shared'
import { Links } from './widgets/quick-links'
import { Reading } from './widgets/reading'
import { Discover, Recent } from './widgets/resources'
import { available, widgets, type Widget } from './widget-registry'
import { Boundary, Collapse, box, heading, muted, small } from './ui'
import type { Drawer } from './customize'
import './start.css'
const Customize = lazy(() => import('./customize'))
const TopicFeature = lazy(() => import('./learning/topic'))
const Learning = lazy(() => import('./learning/cards'))
const Trends = lazy(() => import('./widgets/trends'))
const Publishers = lazy(() => import('./widgets/personal').then((m) => ({ default: m.Publishers })))
const Insights = lazy(() => import('./widgets/personal').then((m) => ({ default: m.Insights })))
const Toolbox = lazy(() => import('./widgets/toolbox').then((m) => ({ default: m.Toolbox })))
function Tile({
  id,
  wide,
  children,
  compact
}: {
  id: Widget
  wide: boolean
  children: ReactNode
  compact: boolean
}) {
  const simple = id === 'activity' || id === 'links'
  const [open, set] = useState(true)
  const [mounted, mount] = useState(simple || id === 'reading' || id === 'discovery')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (mounted) return
    if (!window.IntersectionObserver) {
      mount(true)
      return
    }
    const ob = new IntersectionObserver(
      (rows) => {
        if (rows[0].isIntersecting) mount(true)
      },
      { rootMargin: '120px' }
    )
    if (ref.current) ob.observe(ref.current)
    return () => ob.disconnect()
  }, [mounted])
  const name = widgets[id][0]
  const fallback = (
    <div className="min-h-48 motion-safe:animate-pulse">
      <h2 className={heading}>{name}</h2>
      <div className="mt-6 h-4 w-2/3 rounded bg-(--slate-4)" />
      <div className="mt-4 h-3 w-1/2 rounded bg-(--slate-3)" />
    </div>
  )
  return (
    <div
      data-widget={id}
      ref={ref}
      className={
        'min-w-0 relative ' +
        (wide ? 'col-span-full ' : '') +
        (simple
          ? ''
          : box + ' max-700:[&_h2:first-child]:pr-8 ' + (compact ? 'p-3! [&_li_a]:py-2!' : ''))
      }
    >
      {!simple && <Collapse name={name} open={open} toggle={() => set(!open)} />}
      {!open && <h2 className={heading + ' min-[701px]:hidden!'}>{name}</h2>}
      <div
        className={
          open
            ? id === 'reading' || id === 'discovery'
              ? compact
                ? 'min-h-[218px]'
                : 'min-h-[265px]'
              : ''
            : 'max-700:hidden!'
        }
      >
        <Boundary name={name}>
          <Suspense fallback={fallback}>{mounted ? children : fallback}</Suspense>
        </Boundary>
      </div>
    </div>
  )
}
function grid(ids: Widget[]) {
  let pending = false
  return ids.map((id, i) => {
    const wide =
      widgets[id][1] === 'wide' || (!pending && (!ids[i + 1] || widgets[ids[i + 1]][1] === 'wide'))
    pending = !wide && !pending
    return { id, wide }
  })
}
function Content({ board, edit }: { board: Board; edit: Edit }) {
  const { settings, privateView, ready } = board
  const [topicVisit, revisit] = useState(0)
  const [topic, openTopic] = useState('')
  const ids = settings.layout.order.filter(
    (id) =>
      settings.layout.visible.includes(id) &&
      available(id, privateView || (!ready && enabled('personalization')))
  )
  if (topic && !ids.includes('topic') && enabled('learning')) ids.push('topic')
  function jump(id: string) {
    revisit((n) => n + 1)
    openTopic(id)
    requestAnimationFrame(() =>
      document.querySelector('[data-widget=topic]')?.scrollIntoView({ block: 'center' })
    )
  }
  function widget(id: Widget) {
    switch (id) {
      case 'links':
        return (
          <Links links={settings.links} edit={privateView ? () => edit('Shortcuts') : undefined} />
        )
      case 'activity':
        return privateView ? <Activity board={board} /> : <div className="h-12" />
      case 'reading':
        return <Reading board={board} edit={edit} topic={jump} />
      case 'discovery':
        return <Discover board={board} />
      case 'recent':
        return <Recent key={board.data?.version} board={board} />
      case 'publishers':
        return privateView ? <Publishers board={board} /> : null
      case 'insights':
        return privateView ? <Insights board={board} edit={edit} /> : null
      case 'tools':
        return <Toolbox board={board} />
      case 'trends':
        return <Trends key={board.data?.version} board={board} />
      case 'topic':
        return <TopicFeature board={board} chosen={topic} select={openTopic} />
      default:
        return <Learning id={id} board={board} topic={topic} />
    }
  }
  return (
    <div
      className={
        'grid grid-cols-2 max-700:grid-cols-1 ' + (settings.layout.compact ? 'gap-2' : 'gap-4')
      }
    >
      {grid(ids).map(({ id, wide }) => (
        <Tile
          key={id === 'topic' ? id + topicVisit : id}
          id={id}
          wide={wide}
          compact={settings.layout.compact}
        >
          {widget(id)}
        </Tile>
      ))}
      {ids.length === 0 && (
        <p className={muted + ' col-span-full text-center'}>Choose widgets in Customize.</p>
      )}
    </div>
  )
}
export default function Dashboard() {
  const board = useDashboard()
  const [quiet, setQuiet] = useState(false)
  useEffect(() => {
    if (!quiet) return
    function leave(e: KeyboardEvent) {
      if (
        e.key === 'Escape' &&
        !e.defaultPrevented &&
        !document.querySelector('[role=dialog],[role=alertdialog]')
      )
        setQuiet(false)
    }
    document.addEventListener('keydown', leave, true)
    return () => document.removeEventListener('keydown', leave, true)
  }, [quiet])
  const [drawer, set] = useState<Drawer>()
  const focus = useRef<HTMLElement | null>(null)
  function edit(tab: Drawer) {
    focus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    set(tab)
  }
  useEffect(() => {
    if (!board.privateView) set(undefined)
  }, [board.privateView])
  return (
    <main
      className="start-workspace min-h-dvh pb-10"
      data-scene={board.settings.layout.background}
      data-compact={board.settings.layout.compact}
      data-focus={quiet}
    >
      <div className="start-horizon" aria-hidden="true" />
      <div className="start-shell max-w-[1640px] p-[0_var(--gap)] m-auto">
        <Header board={board} edit={edit} quiet={quiet} toggleQuiet={() => setQuiet(!quiet)} />
        {board.active && (
          <>
            <Controls board={board} edit={edit} />
            <Content key={board.hidden ? 'public' : 'personal'} board={board} edit={edit} />
          </>
        )}
        <div className="start-setup flex gap-3 flex-wrap items-baseline justify-between mt-4">
          <Setup />
          {enabled('tools') && (
            <a href="/tools" className={small + ' min-[621px]:hidden!'}>
              Developer tools →
            </a>
          )}
          {board.privateView && (
            <button className={small} type="button" onClick={() => edit('Layout')}>
              Customize your start page
            </button>
          )}
        </div>
        {drawer && board.privateView && (
          <Boundary name="Customize">
            <Suspense
              fallback={
                <p role="status" className="fixed bottom-4 right-4 bg-(--slate-3) p-4">
                  Opening settings…
                </p>
              }
            >
              <Customize focus={focus.current} tab={drawer} close={() => set(undefined)} />
            </Suspense>
          </Boundary>
        )}
      </div>
    </main>
  )
}

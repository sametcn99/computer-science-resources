import { Sky } from './sky'
import { featurePanel } from '../feature-style'
import {
  Eye,
  EyeOff,
  Library,
  Search,
  Shuffle,
  SlidersHorizontal,
  SquareTerminal,
  Maximize2,
  Minimize2,
  Image as Scene,
  Rss,
  Layers3,
  Heart
} from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { readStart, updateStart } from './preferences'
import { countAction, setOption } from '../discovery/device'
import { notify } from '../notice'
import { Wordmark } from '../wordmark'
import { siteLogoPath } from '../shared'
import { enabled } from '../discovery/features'
import { openFinder, prepareFinder } from '../discovery/launcher'

import type { Board } from './use-dashboard'
import { Boundary, box, small } from './ui'
import { activityTemporary } from './activity'
import type { Drawer } from './customize'
const Onboard = lazy(() => import('./interests').then((m) => ({ default: m.Interests })))
export type Edit = (tab: Drawer) => void
function Time({ now, settings }: { now?: number; settings: Board['settings'] }) {
  const date = now === undefined ? null : new Date(now)
  const clock = date?.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) ?? '--:--'

  const { layout } = settings
  return (
    <div className="start-clock">
      {layout.greeting && (
        <p className="text-sm text-(--mint-11) mb-2">
          Good{' '}
          {date && date.getHours() < 12
            ? 'morning'
            : date && date.getHours() < 18
              ? 'afternoon'
              : 'evening'}
        </p>
      )}
      {layout.clock && (
        <time
          dateTime={date?.toISOString()}
          className="block text-[clamp(56px,8vw,76px)] leading-none font-[530] tracking-[-0.07em] tabular-nums"
        >
          {clock.slice(0, 2)}
          <span className="text-(--mint-9)">:</span>
          {clock.slice(3)}
        </time>
      )}
      {layout.date && (
        <p className="text-base text-(--soft) mt-2">
          {date?.toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric'
          }) ?? 'Local time'}
        </p>
      )}
    </div>
  )
}
export function Header({
  board,
  edit,
  quiet,
  toggleQuiet
}: {
  board: Board
  edit: Edit
  quiet: boolean
  toggleQuiet: () => void
}) {
  const { settings, now, ready, privateView } = board
  function changeScene() {
    const { layout } = readStart().value
    const background =
      layout.background === 'Glow' ? 'Dusk' : layout.background === 'Dusk' ? 'Plain' : 'Glow'
    if (updateStart({ layout: { ...layout, background } })) {
      countAction('start_widget_customized')
      notify(background + ' background', 'info', 'start-scene')
    } else notify('Unable to change scene', 'error')
  }
  return (
    <>
      <nav
        aria-label="Start"
        className="start-nav flex items-center flex-wrap gap-1 min-h-[70px] py-3"
      >
        <a
          href="/"
          className="mr-auto font-bold tracking-tight text-xl gap-2 max-440:text-[16px] max-440:gap-1"
        >
          {/* biome-ignore lint/performance/noImgElement: The shared logo is a local SVG. */}
          <img width="26" height="30" src={siteLogoPath} alt="" />
          <Wordmark />
        </a>
        <a href="/resources" aria-label="Resources" title="Resources" className={small}>
          <Layers3 />
          <span>Resources</span>
        </a>
        <a href="/rss" aria-label="RSS" title="RSS" className={small}>
          <Rss />
          <span>RSS</span>
        </a>
        <a href="/profile" className={small} aria-label="Library" title="Library">
          <Library />
          <span className="max-620:hidden">Library</span>
        </a>

        {enabled('tools') && (
          <a href="/tools" className={small + ' max-620:hidden!'}>
            <SquareTerminal />
            Tools
          </a>
        )}
        <button
          type="button"
          className={small + ' start-quiet'}
          aria-label={quiet ? 'Exit focus mode' : 'Focus mode'}
          aria-pressed={quiet}
          title={quiet ? 'Exit focus mode (Esc)' : 'Focus mode'}
          onClick={toggleQuiet}
        >
          {quiet ? <Minimize2 /> : <Maximize2 />}
          <span>{quiet ? 'Exit focus' : 'Focus'}</span>
        </button>
        {enabled('personalization') && (
          <button
            type="button"
            className={small + ' start-switch'}
            aria-label="Change scene"
            title={'Change scene · ' + settings.layout.background}
            disabled={!ready || !privateView}
            onClick={changeScene}
          >
            <Scene />
          </button>
        )}
        {enabled('personalization') && (
          <button
            type="button"
            disabled={!privateView || !ready}
            aria-label="Customize Start"
            title={privateView ? 'Customize Start' : 'Show personal items first'}
            className={small + ' start-customize disabled:opacity-40'}
            onClick={() => edit('Layout')}
          >
            <SlidersHorizontal />
            <span className="max-700:hidden">Customize</span>
          </button>
        )}
      </nav>
      <h1 className="sr-only">CSBuddy Start</h1>

      <div className={featurePanel + ' start-stage'}>
        <Sky />
        <Time now={now} settings={settings} />
        <div className="start-search relative mx-auto max-w-[740px]">
          {enabled('search') ? (
            <>
              <button
                type="button"
                className="w-full min-h-14 gap-3 text-left justify-start rounded-2xl px-5 border border-solid border-(--slate-7) bg-(--slate-2) hover:border-(--mint-8) text-base text-(--soft) shadow-xl shadow-black/10"
                aria-label="Search resources, articles and your library"
                aria-keyshortcuts="Control+k Meta+k"
                onFocus={prepareFinder}
                onPointerEnter={prepareFinder}
                onClick={() => openFinder({ scope: 'All', query: '' })}
              >
                <Search className="text-(--mint-10) size-5!" />
                <span className="max-620:hidden">Search resources, articles and your library</span>
                <span className="hidden max-620:block">Search resources</span>
              </button>
              <kbd
                aria-hidden
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 max-620:hidden text-(--soft) text-xs px-2 py-1 rounded-lg bg-(--slate-4)"
              >
                Ctrl / ⌘ K
              </kbd>
            </>
          ) : (
            <a href="/resources" className={small}>
              <Search />
              Search computer science resources
            </a>
          )}
        </div>
      </div>
    </>
  )
}
export function Controls({ board, edit }: { board: Board; edit: Edit }) {
  const [choose, show] = useState(false)
  const {
    privateView,
    settings,
    select,
    warn,
    ready,
    hidden,
    failed,
    temporary,
    transient,
    networkError,
    data,
    retry,
    restarted,
    store
  } = board
  return (
    <>
      <div className="start-actions flex justify-center items-center flex-wrap gap-1">
        <div className="flex items-center gap-1">
          {enabled('random') && (
            <button
              type="button"
              className={small + ' text-(--mint-11)'}
              onClick={() => openFinder({ random: true, query: '' })}
            >
              <Shuffle />
              Surprise me
            </button>
          )}

          {privateView && settings.welcome && (
            <button
              type="button"
              className={small + ' max-620:order-last'}
              aria-expanded={choose}
              onClick={() => show(!choose)}
            >
              <Heart /> Choose interests
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label={hidden ? 'Show personal items' : 'Hide personal items'}
          title={hidden ? 'Show personal items' : 'Hide personal items'}
          className={small + ' max-440:text-xs!'}
          disabled={!ready}
          onClick={() => {
            show(false)
            select(undefined)
            warn(!setOption('hide-personal', hidden ? '0' : '1'))
          }}
        >
          {hidden ? <Eye /> : <EyeOff />}
          <span className="max-620:sr-only">
            {hidden ? 'Show personal items' : 'Hide personal items'}
          </span>
        </button>
      </div>
      {privateView && settings.welcome && choose && (
        <section aria-label="Choose interests" className={box + ' my-4'}>
          <Boundary name="Interests">
            <Suspense fallback={<p role="status">Loading interests…</p>}>
              <Onboard selected={settings.interests} done={() => show(false)} />
              <button className={small + ' mt-2'} type="button" onClick={() => edit('Shortcuts')}>
                Preview shortcut packs →
              </button>
            </Suspense>
          </Boundary>
        </section>
      )}
      {(failed || temporary || transient || store.temporary || activityTemporary()) && (
        <p role="status" className="mb-4 text-sm text-(--amber-11)">
          Storage is restricted. Some changes may only last for this page.
        </p>
      )}
      {(networkError || data?.unavailable) && (
        <div role="alert" className="flex items-center gap-2 mb-3 text-(--amber-11)">
          {networkError ? 'Couldn’t refresh public items.' : 'RSS is unavailable.'}{' '}
          <button type="button" className={small} onClick={retry}>
            Retry
          </button>
        </div>
      )}
      {restarted && (
        <p role="status" className="mb-3 text-(--soft)">
          The publication changed. Refreshed both lists.
        </p>
      )}

      {privateView && store.invalid && (
        <p role="alert">Start settings are damaged. Open Customize to recover.</p>
      )}
    </>
  )
}

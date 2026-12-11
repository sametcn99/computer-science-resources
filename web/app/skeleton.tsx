import { gridViewClasses, resultsClasses } from './result-classes'
import type { CSSProperties } from 'react'

const skeletonIconClasses = `inline-[32px] block-[32px] flex-none rounded-[8px] [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:inline-[22px]
    [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:block-[22px] [.skeleton-option_&]:inline-[24px]
    [.skeleton-option_&]:block-[24px] [.skeleton-option_&]:rounded-[6px]`
const skeletonCopyClasses = `grid gap-[8px] m-[15px_0_22px] [.skeleton-results.list_&]:col-1 [.skeleton-results.list_&]:m-[5px_0_0_44px]
    [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:[grid-area:summary]
    [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:m-0`
const srClasses =
  'absolute p-0 -m-px overflow-hidden [clip-path:inset(50%)] whitespace-nowrap [border:0] size-px'
const skeletonHeadingClasses = 'block-[30px] my-[3px] max-700:block-[24px]'

export type Screen = 'archive' | 'resource' | 'rss'
type View = 'grid' | 'list' | 'compact'

export function Skeleton({
  width,
  className = ''
}: {
  width?: CSSProperties['inlineSize']
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={`skeleton block block-[12px] max-inline-full rounded-[5px] [background:var(--slate-5)] [.skeleton-toolbar_&]:block-[34px]
        [.skeleton-toolbar_&]:rounded-[8px] [.skeleton-results[data-skeleton-feed]_.skeleton-post-title_&]:block-[16px]
        [.skeleton-identity>.skeleton+&]:mt-[8px] [.route-skeleton_.detail-actions_&]:block-[40px]
        [.route-skeleton_.detail-actions_&]:rounded-[8px] [.route-skeleton_.detail-actions_&]:[background:var(--slate-5)]
        [.route-skeleton_.collection-intro_&]:my-[13px] motion-safe:animate-skeleton-pulse ${className}`}
      style={{ inlineSize: width }}
    />
  )
}

const cardWidths = ['68%', '81%', '59%', '73%', '64%', '77%']

function SkeletonCards({ view, feed }: { view: View; feed?: boolean }) {
  return (
    <ul
      aria-hidden="true"
      className={`skeleton-results ${resultsClasses} ${view === 'grid' ? gridViewClasses : 'list'}`}
      data-skeleton-feed={feed ? view : undefined}
    >
      {cardWidths.slice(0, view === 'grid' ? 6 : 4).map((width) => (
        <li
          className="skeleton-card flex relative flex-col min-w-0 [background:var(--slate-2)] p-[20px] [border:1px_solid_var(--line)]
            rounded-[13px] [transition:background_0.15s,border-color_0.15s] [.list_&]:grid [.list_&]:grid-cols-[1fr_auto]
            [.list_&]:gap-x-[20px] [.list_&]:p-[16px_60px_16px_18px] max-950:[.list_&]:flex max-950:[.list_&]:p-[17px]
            [.skeleton-results_&]:pointer-events-none [.skeleton-results[data-skeleton-feed=grid]_&]:pbe-[10px]
            [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:grid
            [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:grid-cols-[minmax(0,1fr)_auto]
            [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:[grid-template-areas:'source_details'_'title_details'_'summary_details']
            [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:items-center
            [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:gap-[5px_16px]
            [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:p-[12px_16px]
            [.skeleton-results[data-skeleton-feed=compact]_&]:[grid-template-areas:'title_details'_'source_details']
            [.skeleton-results[data-skeleton-feed=compact]_&]:gap-[3px_10px]
            [.skeleton-results[data-skeleton-feed=compact]_&]:p-[7px_10px_7px_14px]
            [.skeleton-results[data-skeleton-feed=compact]_&]:rounded-[8px]
            max-700:[.skeleton-results[data-skeleton-feed=list]_&]:grid-cols-[minmax(0,1fr)]
            max-700:[.skeleton-results[data-skeleton-feed=list]_&]:[grid-template-areas:'source'_'title'_'summary'_'details']
            max-700:[.skeleton-results[data-skeleton-feed=compact]_&]:[grid-template-areas:'title_title'_'source_details']"
          key={width}
        >
          <div
            className="resource flex items-center gap-[12px] mr-[31px] min-h-[34px] [.list_&]:m-0 max-950:[.list_&]:mr-[30px]
              [.skeleton-results[data-skeleton-feed=grid]_&]:mbe-[16px]
              [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:[grid-area:source]
              [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:min-h-[24px]
              [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:m-0 [.rss_&]:gap-[10px] [.rss_&]:mb-[16px]
              [.rss_&_div]:min-w-0 [.rss_&_strong]:block [.rss_&_strong]:text-[13px] [.rss_&_strong]:font-[550]
              [.rss_&_strong]:truncate [.rss_&_time]:block [.rss_&_time]:mt-px [.rss_&_time]:text-[12px]
              [.rss_&_time]:text-(--soft) [.rss_.results:not(.grid-view)_&]:[grid-area:source]
              [.rss_.results:not(.grid-view)_&]:m-0 [.rss_.results:not(.grid-view)_&]:min-h-[24px]
              [.rss_.results:not(.grid-view)_&>div]:flex [.rss_.results:not(.grid-view)_&>div]:items-baseline
              [.rss_.results:not(.grid-view)_&>div]:gap-[8px] [.rss_.results:not(.grid-view)_&_time]:m-0
              [.rss_.results:not(.grid-view)_&_time]:whitespace-nowrap
              [.rss_.results:not(.grid-view)_&_:is(.brand,.initial)]:text-[13px]
              [.rss_.results:not(.grid-view)_&_:is(.brand,.initial)]:rounded-[5px]
              [.rss_.results:not(.grid-view)_&_:is(.brand,.initial)]:size-[22px] [.rss_.results[data-view=compact]_&]:gap-[7px]
              [.rss_.results[data-view=compact]_&]:min-h-[18px] [.rss_.results[data-view=compact]_&_strong]:text-[12px]"
          >
            <Skeleton className={`skeleton-icon ${skeletonIconClasses}`} />
            <Skeleton width={feed ? '38%' : width} />
          </div>
          {feed && (
            <div className="skeleton-post-title [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:[grid-area:title]">
              <Skeleton width={width} />
            </div>
          )}
          {view !== 'compact' && (
            <div className={`skeleton-copy ${skeletonCopyClasses}`}>
              <Skeleton />
              <Skeleton width="73%" />
            </div>
          )}
          <div
            className="details flex items-center justify-between gap-[8px] mt-auto text-[12px] text-(--soft) [&_a:hover]:text-(--accent)
              [&_a]:relative [&_a]:gap-[7px] [&_a]:min-h-[26px] [&_svg]:size-[15px] [.list_&]:col-2 [.list_&]:row-[1/3]
              [.list_&]:m-0 [.list_&]:gap-[18px] max-950:[.list_&]:m-[8px_0_0_44px] max-700:[.list_&]:ml-0
              [.skeleton-results_&]:min-h-[26px] [.skeleton-results.list_&]:min-w-[105px]
              [.skeleton-results[data-skeleton-feed=grid]_&]:min-h-[36px]
              [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:[grid-area:details]
              [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:m-0 [.rss_&]:pt-[13px]
              [.rss_.results:not(.grid-view)_&]:[grid-area:details] [.rss_.results:not(.grid-view)_&]:gap-[12px]
              [.rss_.results:not(.grid-view)_&]:m-0 [.rss_.results:not(.grid-view)_&]:p-0"
          >
            <Skeleton width={feed ? 68 : 92} />
            <Skeleton width={48} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function ResultsSkeleton({ view, feed }: { view: View; feed?: boolean }) {
  return (
    <>
      <span className={`sr ${srClasses}`} role="status">
        {feed ? 'Loading posts…' : 'Loading resources…'}
      </span>
      <SkeletonCards view={view} feed={feed} />
    </>
  )
}

export function RouteSkeleton({ screen, view }: { screen: Screen; view: View }) {
  return (
    <div className="route-skeleton" data-loading-screen={screen}>
      <span className={`sr ${srClasses}`} role="status">
        {screen === 'resource'
          ? 'Loading resource details…'
          : screen === 'rss'
            ? 'Loading RSS feed…'
            : 'Loading resource collection…'}
      </span>
      {screen === 'resource' ? (
        <>
          <div
            className="crumbs flex items-center gap-[8px] flex-wrap mb-[15px] text-(--soft) text-[13px] [&_a:hover]:text-(--accent)
              [&_svg]:size-[14px] [&_a]:gap-[8px] [&_span]:wrap-anywhere [&_span]:min-w-0"
            aria-hidden="true"
          >
            <Skeleton width={108} />
            <Skeleton width={79} />
            <Skeleton width={92} />
          </div>
          <div
            className="profile [border:1px_solid_var(--line)] [background:var(--slate-2)] rounded-[15px] p-[clamp(20px,2.3vw,34px)]
              m-[22px_0_34px] [&_p]:max-w-[72ch] [&_p]:leading-[1.65] [&_p]:text-(--slate-12) [&_p]:text-[16px] [&_p]:mt-[24px]
              [&_p]:wrap-anywhere max-800:flex max-800:flex-col max-800:m-[18px_0_26px] max-800:[&_p]:text-[15px]
              max-800:[&_p]:mt-[18px]"
            aria-hidden="true"
          >
            <div className="profile-top flex items-center justify-between gap-[20px] max-800:contents">
              <div className="identity wrap-anywhere min-w-0 flex items-center gap-[18px] max-800:gap-[12px]">
                <Skeleton
                  className="mark grid place-items-center flex-none [background:var(--slate-3)] rounded-[15px] size-[68px]
                    [&_:is(.brand,.initial)]:text-[28px] [&_:is(.brand,.initial)]:[background:transparent]
                    [&_:is(.brand,.initial)]:size-[40px] max-800:rounded-[12px] max-800:size-[52px]
                    max-800:[&_:is(.brand,.initial)]:size-[32px] [.route-skeleton_&]:block-[68px]
                    max-800:[.route-skeleton_&]:block-[52px]"
                />
                <div className="skeleton-identity min-w-0">
                  <Skeleton className={`skeleton-heading ${skeletonHeadingClasses}`} width={220} />
                  <Skeleton width={110} />
                </div>
              </div>
              <div className="detail-tools flex-none max-800:order-1 max-800:mt-[18px]">
                <div
                  className="detail-actions flex items-center gap-[10px] [&>*]:text-[13px] [&>*]:justify-center [&>*]:h-[40px]
                    [&>*]:gap-[8px] [&_button]:text-(--slate-12) [&_button]:[border:1px_solid_var(--slate-6)]
                    [&_button]:rounded-[8px] [&_button]:p-[0_14px] [&_button]:[background:var(--slate-3)] [&_button]:font-[550]
                    [&_button:hover]:[background:var(--slate-4)] [&_button[aria-pressed=true]]:text-(--accent)
                    [&_button[aria-pressed=true]_svg]:fill-[currentColor] max-800:[&>*]:flex-auto max-480:grid
                    max-480:grid-cols-[1fr_1.25fr] max-480:[&_button]:px-[6px]"
                >
                  <Skeleton
                    className="add [background:var(--accent)] text-(--mint-1) font-[630] p-[0_15px] h-[39px] rounded-[8px] gap-[6px]
                      [&:hover]:[background:var(--mint-10)] max-700:h-[35px] max-700:p-[0_10px] max-700:gap-[4px]
                      max-480:[.detail-actions_&]:col-span-full"
                    width={128}
                  />
                  <Skeleton width={76} />
                  <Skeleton width={110} />
                </div>
              </div>
            </div>
            <div
              className={`skeleton-profile-copy skeleton-copy max-w-[72ch] m-[24px_0_0] ${skeletonCopyClasses}`}
            >
              <Skeleton />
              <Skeleton />
              <Skeleton width="64%" />
            </div>
            <div
              className="topics flex items-center gap-[8px] flex-wrap mt-[18px] [&_a:hover]:[background:var(--slate-3)]
                [&_a:hover]:text-(--slate-12) [&_a[aria-current]]:[background:color-mix(in_srgb,var(--mint-9)_10%,transparent)]
                [&_a[aria-current]]:text-(--accent) [&_a]:h-[34px] [&_a]:p-[0_15px] [&_a]:rounded-[7px] [&_a]:text-[13px]
                [&_a]:font-[520] [&_a]:text-(--soft) [&_a]:[border:1px_solid_var(--line)] [.profile_&_svg]:size-[15px]
                [.profile_&]:mt-[22px] [.profile_&]:pt-[20px] [.profile_&]:[border-top:1px_solid_var(--line)]
                [.profile_&_a]:gap-[8px] [.profile_&_a]:p-0 [.profile_&_a]:[border:0] [.profile_&_a]:h-auto
                [.profile_&_a]:min-h-[28px] [.profile_&_a:hover]:text-(--accent) [.profile_&_a:hover]:[background:none]
                max-800:[.profile_&]:pt-[12px] max-800:[.profile_&]:mt-[15px]"
            >
              <Skeleton width={88} />
              <Skeleton width={120} />
            </div>
          </div>
          <div
            className="similar-heading flex items-center justify-between gap-[20px] mb-[17px] [&_svg]:size-[15px] [&_h2]:text-[21px]
              [&_h2]:tracking-[-0.5px] [&_h2]:font-[620] [&_a]:text-[13px] [&_a]:text-(--soft) [&_a]:gap-[7px] [&_a]:min-h-[30px]
              [&_a:hover]:text-(--accent) max-800:[&_h2]:text-[18px] max-800:gap-[8px] max-800:flex-wrap"
            aria-hidden="true"
          >
            <Skeleton width={168} className="skeleton-subheading block-[24px]" />
            <Skeleton width={74} />
          </div>
          <SkeletonCards view="grid" />
        </>
      ) : (
        <>
          <div
            className="heading flex items-center gap-[13px] [.profile_&]:wrap-anywhere [.profile_&]:min-w-0 [.identity_&]:flex-wrap
              [.identity_&]:gap-[8px_14px] [.rss_&>svg]:text-(--accent) [.rss_&>svg]:size-[25px] max-700:[.rss_&]:gap-[9px]"
            aria-hidden="true"
          >
            {screen === 'rss' && (
              <Skeleton width={25} className={`skeleton-icon ${skeletonIconClasses}`} />
            )}
            <Skeleton
              className={`skeleton-heading ${skeletonHeadingClasses}`}
              width={screen === 'rss' ? 116 : 224}
            />
            <Skeleton width={60} className="skeleton-pill block-[20px] rounded-[20px]" />
          </div>
          <div className="collection-intro text-(--soft) max-w-[82ch] mt-[8px]" aria-hidden="true">
            <Skeleton width={screen === 'rss' ? 300 : 380} />
          </div>
          <div
            className="toolbar skeleton-toolbar flex items-center gap-[14px] m-[24px_0_21px] flex-wrap max-700:gap-[8px]
              max-700:m-[16px_0] max-440:flex-wrap
              [@media(max-width:_1050px)_and_(min-width:_951px),(max-width:_760px)]:flex-wrap [.rss_&]:flex-wrap
              [.rss_&]:gap-[8px_12px] [.rss_&]:m-[18px_0_16px] [.route-skeleton_&]:flex-wrap [.route-skeleton_&]:gap-[8px_12px]
              [.route-skeleton_&]:mt-[18px]"
            aria-hidden="true"
          >
            <div className="skeleton-controls flex gap-[6px] max-w-full">
              <Skeleton width={42} />
              <Skeleton width={56} />
              <Skeleton width={48} />
              {screen === 'archive' && <Skeleton width={64} />}
            </div>
            {screen === 'rss' && (
              <div
                className="skeleton-rss-options grid grid-cols-[minmax(0,160px)_minmax(0,132px)_112px] gap-[6px] w-[min(100%,416px)]
                  max-440:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_100px] max-440:gap-[4px]
                  max-440:w-[min(100%,364px)]"
              >
                <Skeleton />
                <Skeleton />
                <Skeleton />
              </div>
            )}
            <div className="skeleton-controls skeleton-tools flex gap-[6px] max-w-full ms-auto max-440:ms-0">
              <Skeleton width={screen === 'rss' ? 112 : 88} />
              <Skeleton width={screen === 'rss' ? 100 : 72} />
            </div>
          </div>
          <SkeletonCards view={view} feed={screen === 'rss'} />
        </>
      )}
    </div>
  )
}

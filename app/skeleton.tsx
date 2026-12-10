import type { CSSProperties } from 'react'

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
    <span aria-hidden="true" className={'skeleton ' + className} style={{ inlineSize: width }} />
  )
}

const cardWidths = ['68%', '81%', '59%', '73%', '64%', '77%']

function SkeletonCards({ view, feed }: { view: View; feed?: boolean }) {
  return (
    <ul
      aria-hidden="true"
      className={'results skeleton-results ' + (view === 'grid' ? 'grid' : 'list')}
      data-skeleton-feed={feed ? view : undefined}
    >
      {cardWidths.slice(0, view === 'grid' ? 6 : 4).map((width) => (
        <li className="skeleton-card" key={width}>
          <div className="resource">
            <Skeleton className="skeleton-icon" />
            <Skeleton width={feed ? '38%' : width} />
          </div>
          {feed && (
            <div className="skeleton-post-title">
              <Skeleton width={width} />
            </div>
          )}
          {view !== 'compact' && (
            <div className="skeleton-copy">
              <Skeleton />
              <Skeleton width="73%" />
            </div>
          )}
          <div className="details">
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
      <span className="sr" role="status">
        {feed ? 'Loading posts…' : 'Loading resources…'}
      </span>
      <SkeletonCards view={view} feed={feed} />
    </>
  )
}

export function RouteSkeleton({ screen, view }: { screen: Screen; view: View }) {
  return (
    <div className="route-skeleton" data-loading-screen={screen}>
      <span className="sr" role="status">
        {screen === 'resource'
          ? 'Loading resource details…'
          : screen === 'rss'
            ? 'Loading RSS feed…'
            : 'Loading resource collection…'}
      </span>
      {screen === 'resource' ? (
        <>
          <div className="crumbs" aria-hidden="true">
            <Skeleton width={108} />
            <Skeleton width={79} />
            <Skeleton width={92} />
          </div>
          <div className="profile" aria-hidden="true">
            <div className="profile-top">
              <div className="identity">
                <Skeleton className="mark" />
                <div className="skeleton-identity">
                  <Skeleton className="skeleton-heading" width={220} />
                  <Skeleton width={110} />
                </div>
              </div>
              <div className="detail-tools">
                <div className="detail-actions">
                  <Skeleton className="add" width={128} />
                  <Skeleton width={76} />
                  <Skeleton width={110} />
                </div>
              </div>
            </div>
            <div className="skeleton-profile-copy skeleton-copy">
              <Skeleton />
              <Skeleton />
              <Skeleton width="64%" />
            </div>
            <div className="topics">
              <Skeleton width={88} />
              <Skeleton width={120} />
            </div>
          </div>
          <div className="similar-heading" aria-hidden="true">
            <Skeleton width={168} className="skeleton-subheading" />
            <Skeleton width={74} />
          </div>
          <SkeletonCards view="grid" />
        </>
      ) : (
        <>
          <div className="heading" aria-hidden="true">
            {screen === 'rss' && <Skeleton width={25} className="skeleton-icon" />}
            <Skeleton className="skeleton-heading" width={screen === 'rss' ? 116 : 224} />
            <Skeleton width={60} className="skeleton-pill" />
          </div>
          <div className="collection-intro" aria-hidden="true">
            <Skeleton width={screen === 'rss' ? 300 : 380} />
          </div>
          <div className="toolbar skeleton-toolbar" aria-hidden="true">
            <div className="skeleton-controls">
              <Skeleton width={42} />
              <Skeleton width={56} />
              <Skeleton width={48} />
              {screen === 'archive' && <Skeleton width={64} />}
            </div>
            {screen === 'rss' && (
              <div className="skeleton-rss-options">
                <Skeleton />
                <Skeleton />
                <Skeleton />
              </div>
            )}
            <div className="skeleton-controls skeleton-tools">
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

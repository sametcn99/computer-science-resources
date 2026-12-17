import { CheckCircle2, CircleSlash, CircleHelp, Rss } from 'lucide-react'
import type { Discovery } from '../../../shared/inspection'

const messages = {
  complete: 'No RSS, Atom or JSON Feed found in the links and common paths checked.',
  blocked: 'Discovery blocked. CSBuddyBot did not download this page.',
  busy: 'Discovery is busy. Try again in a minute.',
  partial: 'The search was incomplete. Some links could not be checked within the request limits.',
  unavailable: 'Discovery unavailable. CSBuddyBot could not read this page.'
}
const states = {
  verified: 'Verified XML',
  linked: 'Advertised · not downloaded',
  invalid: 'Advertised · invalid feed response',
  unavailable: 'Advertised · verification failed'
}
export function FeedResults({
  result,
  check
}: {
  result: Discovery
  check: (url: string) => void
}) {
  const verified = result.feeds.filter((feed) => feed.status === 'verified').length
  return (
    <div className="space-y-3 border-t border-(--line) pt-4">
      <h3 className="flex items-center gap-2 font-semibold">
        <Rss aria-hidden="true" size={17} />
        RSS, Atom &amp; JSON Feed
      </h3>
      {result.feeds.length > 0 && (
        <>
          <p className="text-sm">
            {result.feeds.length} {result.feeds.length === 1 ? 'candidate' : 'candidates'} ·{' '}
            {verified} verified. Access shows whether the rules permit a download.
          </p>
          <ul className="space-y-3">
            {result.feeds.map((feed) => {
              const Icon =
                feed.access === 'allowed'
                  ? CheckCircle2
                  : feed.access === 'blocked'
                    ? CircleSlash
                    : CircleHelp
              return (
                <li key={feed.url} className="rounded-xl border border-(--line) p-3! text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{feed.format ?? 'Feed link'}</strong>
                    <span
                      className={
                        'inline-flex items-center gap-1.5 font-semibold ' +
                        (feed.access === 'allowed' ? 'text-(--mint-11)' : 'text-(--slate-12)')
                      }
                    >
                      <Icon aria-hidden="true" size={15} />
                      {feed.access === 'allowed'
                        ? 'Allowed'
                        : feed.access === 'blocked'
                          ? 'Blocked'
                          : 'Access unknown'}
                    </span>
                  </div>
                  <div className="my-1">
                    <a href={feed.url} target="_blank" rel="noreferrer" className="wrap-anywhere">
                      {feed.url}
                    </a>
                  </div>
                  <div>
                    {feed.status === 'verified' && feed.format === 'JSON Feed'
                      ? 'Verified JSON Feed'
                      : states[feed.status]}
                    {feed.reason && <> · {feed.reason}</>}
                  </div>
                  <button
                    type="button"
                    className="mt-2 cursor-pointer rounded-lg bg-(--mint-3) px-3 py-2 font-semibold text-(--mint-11) hover:bg-(--mint-4)"
                    onClick={() => check(feed.url)}
                  >
                    Check this URL
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {!!result.pages?.length && (
        <div className="space-y-2 text-sm">
          <h4 className="font-semibold">Subscription pages</h4>
          <p>These pages link to feeds. They are not feeds themselves.</p>
          {result.pages.map((url) => (
            <div key={url} className="wrap-anywhere">
              Allowed ·{' '}
              <a href={url} target="_blank" rel="noreferrer">
                {url}
              </a>
            </div>
          ))}
        </div>
      )}
      {(!result.feeds.length || result.state !== 'complete') && (
        <p className="text-sm">{messages[result.state]}</p>
      )}
    </div>
  )
}

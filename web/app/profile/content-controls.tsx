import type { Post } from '../../../shared/rss/posts'
import { reportPost } from '../issue-links'
import { toggle } from './local'
import { useProfile, change } from './state'
import { notify } from '../notice'
import { Ellipsis } from 'lucide-react'

export function Controls({ post }: { post: Post }) {
  const { prefs } = useProfile()
  const author =
    post.author && post.author !== post.source.name ? post.author + ' · ' + post.source.url : ''
  const domain = new URL(post.source.url).hostname.replace(/^www\./, '')
  function action(
    field: 'muted' | 'quietBylines' | 'hidden' | 'domains' | 'bylines',
    value: string,
    label: string
  ) {
    return (
      <button
        type="button"
        onClick={(event) => {
          event.currentTarget.closest('details')?.removeAttribute('open')
          if (change({ ...prefs, [field]: toggle(prefs[field], value) }))
            notify(label + ' · ' + (field === 'hidden' ? post.title : post.source.name), () => {
              const current = useProfile.getState().prefs
              change({
                ...current,
                [field]: prefs[field].includes(value)
                  ? [...new Set([...current[field], value])]
                  : current[field].filter((v) => v !== value)
              })
            })
        }}
      >
        {label}
      </button>
    )
  }
  return (
    <details
      className="post-controls"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.currentTarget.open = false
          e.currentTarget.querySelector('summary')?.focus()
        }
      }}
    >
      <summary aria-label={'More actions for ' + post.title}>
        <Ellipsis size={16} />
      </summary>
      <div>
        {author &&
          action(
            'bylines',
            author,
            (prefs.bylines.includes(author) ? 'Unfollow ' : 'Follow ') + post.author
          )}
        {author && action('quietBylines', author, 'Mute ' + post.author)}
        {action('hidden', post.url, 'Hide post')}
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.closest('details')?.removeAttribute('open')
            if (
              change({
                ...prefs,
                snoozed: { ...prefs.snoozed, [post.source.url]: Date.now() + 604800000 }
              })
            )
              notify('Snoozed in Following for 7 days', 'success')
          }}
        >
          Snooze for 7 days
        </button>
        {action('muted', post.source.url, 'Mute publisher')}
        {action('domains', domain, 'Mute ' + domain)}
        <a target="_blank" rel="noreferrer" href={reportPost(post.source.url, post.url)}>
          Report post
        </a>
      </div>
    </details>
  )
}

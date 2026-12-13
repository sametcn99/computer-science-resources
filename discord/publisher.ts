import { Routes, type REST } from 'discord.js'
import { scheduled } from '../shared/rss/schedule'
import { snapshot } from '../shared/rss/snapshot'
import { invite, reports } from './config'
import { render, outgoing } from './messages'
import type { Store, Batch, Subscription } from './store'
import type { Database } from 'bun:sqlite'
import type { Post } from '../shared/rss/posts'

export function ranking(
  s: Subscription,
  store: Store,
  posts: Post[],
  period: '24h' | '7d',
  day: string
): Batch {
  const items = []
  for (const post of posts) {
    if (
      post.kind ||
      !post.articleId ||
      !(post.expiresAt! > store.now()) ||
      !store.catalog.accepts(s.filters, post, period)
    )
      continue
    items.push({ sequence: 0, post })
    if (items.length === (period === '7d' ? 10 : 5)) break
  }
  return { items, report: { period, day } }
}
function report(store: Store, s: Subscription) {
  const now = store.now()
  const slot = reports && scheduled(now)
  if (
    !slot ||
    !s.filters.types.includes(slot.period) ||
    store.reported(s.channel, slot.period, slot.day)
  )
    return
  const posts = snapshot(slot.period, now)
  if (!posts) return
  const b = ranking(s, store, posts, slot.period, slot.day)
  if (b.items.length) return b
  store.record(s.channel, slot.period, slot.day)
}
export function failure(e: unknown) {
  const error = e as { status?: number; code?: number; retryAfter?: number }
  return {
    status: Number(error?.status) || 0,
    code: Number(error?.code) || 0,
    delay: Number(error?.retryAfter) || 0
  }
}
export async function deliver(
  store: Store,
  s: Subscription,
  source: Database,
  api: Pick<REST, 'post' | 'patch'>
) {
  if (s.paused || s.retry > store.now()) return
  const pending = report(store, s) ?? store.next(s, source)
  if (!pending) return
  const { batch, show, body } = render(s, pending, invite)
  const id =
    s.channel +
    '/' +
    (batch.report
      ? batch.report.day + '/' + batch.report.period
      : s.revision + '/' + batch.items[0].sequence)
  try {
    const sent = (
      batch.edit
        ? await api.patch(Routes.channelMessage(s.channel, batch.edit.message), {
            body: { ...body, allowed_mentions: { parse: [] } }
          })
        : await api.post(Routes.channelMessages(s.channel), { body: { ...body, ...outgoing(id) } })
    ) as { id: string }
    if (!sent?.id) throw Error('Missing message ID')
    store.ack(s, batch, sent.id, show)
  } catch (e) {
    const { code, status, delay } = failure(e)
    if (status === 401) throw e
    if (code === 10003) {
      store.remove(s.channel)
      return
    }
    if (store.get(s.channel)?.revision !== s.revision) return
    if (batch.edit && (code === 10008 || status === 400 || status === 403))
      store.closeStack(s.channel)
    // A report may already be public when a response is lost.
    if (batch.report && (!status || status >= 500))
      store.record(s.channel, batch.report.period, batch.report.day)
    store.fail(s, status, delay)
    console.warn('Discord delivery deferred', status, code)
  }
}

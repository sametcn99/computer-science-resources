import {
  articlesOnly,
  type DiscoveryQuery,
  facetTokens,
  evidenceFields,
  postEvidence,
  predicateGroups,
  resourceEvidence,
  textMatches
} from '../../../shared/discovery'
import { normalize } from '../../../shared/search'
import { articleIdentity } from '../../../shared/rss/links'
import type { Post } from '../../../shared/rss/posts'
import type { Entry } from '../../../shared/resources'
import type { Settings, Queued } from '../profile/local'
import { currentResource } from '../profile/moves'
import { resourcePath } from '../shared'

export type Hit = {
  id: string
  name: string
  context: string
  href: string
  saved?: boolean
  post?: Post
  queued?: Queued
  note?: string
}
export type LibraryData = {
  prefs: Settings
  saved: string[]
  snapshots: Record<string, { row: Entry }>
  posts: Post[]
  read: Set<string>
}
export function visibility(prefs: Settings, now = Date.now()) {
  const follows = new Set(prefs.follows),
    authors = new Set(prefs.bylines)
  const muted = new Set(prefs.muted),
    quiet = new Set(prefs.quietBylines),
    hidden = new Set(prefs.hidden)
  const domains = new Set(prefs.domains),
    words = prefs.words.map((word) => word.toLowerCase()).filter(Boolean)
  type Candidate = Pick<Post, 'url' | 'title' | 'author' | 'source'>
  return {
    follows: (p: Candidate) =>
      follows.has(p.source.url) || !!(p.author && authors.has(p.author + ' · ' + p.source.url)),
    visible: (p: Candidate) =>
      !hidden.has(p.url) &&
      !muted.has(p.source.url) &&
      !(prefs.snoozed[p.source.url] > now) &&
      !(p.author && quiet.has(p.author + ' · ' + p.source.url)) &&
      (!domains.size || !domains.has(new URL(p.source.url).hostname.replace(/^www\./, ''))) &&
      !words.some((word) => p.title.toLowerCase().includes(word))
  }
}
export const postKey = (url: string) => 'p:' + articleIdentity(url)
export const resourceKey = (url: string) => 'r:' + currentResource(url)

export function articleHit(post: Post, saved: boolean, local = false): Hit {
  const label = local ? 'Saved copy of link' : 'Article'
  return {
    id: postKey(post.url),
    name: post.title,
    context: [label, post.source.name, post.author, post.published?.slice(0, 10)]
      .filter(Boolean)
      .join(' · '),
    href: post.publisherUrl ?? post.url,
    saved,
    post
  }
}
export function resourceHit(row: Entry, saved: boolean): Hit {
  return {
    id: resourceKey(row.url),
    name: row.name,
    context: 'Resource · ' + (row.subtopic ?? row.topic) + ' · ' + row.price,
    href: resourcePath(row),
    saved
  }
}

export function localResults(plan: DiscoveryQuery, data: LibraryData) {
  const { prefs, saved, snapshots, posts, read } = data
  const results: Hit[] = [],
    secondary: Hit[] = []
  const seen = new Set<string>()
  const privateFilter = visibility(prefs)
  const onlyArticles = articlesOnly(plan)
  const groups = predicateGroups(plan)
  function matches(evidence: Parameters<typeof facetTokens>[0]) {
    if (!groups.length) return true
    const tokens = facetTokens(evidence)
    return groups.every(({ tags, exclude }) => exclude !== tags.some((tag) => tokens.includes(tag)))
  }
  function add(item: Hit) {
    if (seen.has(item.id)) return
    seen.add(item.id)
    if (textMatches(plan, [item.name])) results.push(item)
    else secondary.push(item)
  }
  for (const p of posts) {
    if (p.kind && onlyArticles) continue
    if (plan.unread && read.has(p.url)) continue
    if (plan.following && (!privateFilter.follows(p) || !privateFilter.visible(p))) continue
    if (plan.publishedFrom !== undefined || plan.publishedUntil !== undefined) {
      const published = Date.parse(p.published ?? '')
      if (
        !(
          published >= (plan.publishedFrom ?? -Infinity) &&
          published < (plan.publishedUntil ?? Infinity)
        )
      )
        continue
    }
    if (textMatches(plan, evidenceFields(postEvidence(p))) && matches(postEvidence(p)))
      add(articleHit(p, true, true))
  }
  // A queue reference has no credited byline, source URL or publication date.
  // Keep it searchable after expiry without guessing any missing fields.
  if (
    !plan.saved &&
    !plan.following &&
    plan.publishedFrom === undefined &&
    plan.publishedUntil === undefined
  ) {
    for (const queued of prefs.queue) {
      if (plan.unread && read.has(queued.url)) continue
      const url = queued.publisherUrl ?? queued.url
      const evidence = { url, title: queued.title, publisher: queued.publisher, article: true }
      if (textMatches(plan, evidenceFields(evidence)) && matches(evidence))
        add({
          id: postKey(queued.url),
          name: queued.title,
          context: 'Reading queue · ' + queued.publisher,
          href: url,
          queued
        })
    }
  }
  if (!onlyArticles) {
    for (const url of saved) {
      const row = snapshots[url]?.row
      const name = row?.name ?? prefs.items[url]?.name ?? url
      if (!textMatches(plan, row ? evidenceFields(resourceEvidence(row)) : [name, url], true))
        continue
      if (!matches(row ? resourceEvidence(row) : { url, title: name })) continue
      add(
        row
          ? resourceHit(row, true)
          : { id: resourceKey(url), href: url, name, context: 'Favorite link', saved: true }
      )
    }
    if (!plan.saved) {
      for (const { url, name, description } of prefs.custom)
        if (
          textMatches(plan, [name, description, url]) &&
          matches({ url, title: name, description })
        )
          add({ id: 'l:' + url, name, href: url, context: 'Personal link' })
      for (const [url, { name, body }] of Object.entries(prefs.notes))
        if (
          textMatches(plan, [name, body, url]) &&
          matches({ url, title: name, description: body })
        )
          add({
            id: 'n:' + url,
            name,
            href: '/profile#notes',
            context: 'Private note · ' + new URL(url).hostname,
            note: body
          })
      for (const collection of prefs.collections) {
        if (!groups.length && textMatches(plan, [collection.name]))
          add({
            id: 'c:' + collection.name,
            name: collection.name,
            href: '/profile#collections',
            context: 'Collection · ' + collection.urls.length + ' items'
          })
        for (const url of collection.urls) {
          const item = prefs.items[url]
          if (
            !item ||
            !textMatches(plan, [item.name, url, collection.name]) ||
            !matches({ url, title: item.name })
          )
            continue
          add({
            id:
              item.kind === 'resource'
                ? resourceKey(url)
                : item.kind === 'post'
                  ? postKey(url)
                  : 'l:' + url,
            name: item.name,
            href: item.slug ? '/resource/' + item.slug : url,
            context: 'In ' + collection.name
          })
        }
      }
    }
  }
  return [...results, ...secondary]
}

export function searchSummary(plan: DiscoveryQuery) {
  const labels = Object.entries(plan.facets).flatMap(([key, values]) =>
    values.map((value) =>
      key === 'independent'
        ? 'Reviewed independent site'
        : (key === 'programmingLanguage' ? 'Programming language' : key) + ' · ' + value
    )
  )
  if (plan.saved) labels.push('Saved')
  if (plan.unread) labels.push('Unread')
  if (plan.following) labels.push('Following')
  if (plan.publishedFrom !== undefined)
    labels.push('From ' + new Date(plan.publishedFrom).toISOString().slice(0, 10) + ' UTC')
  if (plan.publishedUntil !== undefined)
    labels.push('Before ' + new Date(plan.publishedUntil).toISOString().slice(0, 10) + ' UTC')
  return [...labels, ...plan.phrases.map((phrase) => '“' + phrase + '”')].join(' · ')
}
export function actionMatch(label: string, query: string) {
  return normalize(query)
    .split(' ')
    .every((word) => normalize(label).includes(word))
}

import type { Database } from 'bun:sqlite'
import { normalize } from '../../shared/search'
import { techLabels } from '../../shared/resource-facets'
import { lifetime, deadline, signed } from '../../shared/rss/links'
import { articleIdentity, fingerprint } from '../../shared/rss/rights'
import type { Post } from '../../shared/rss/posts'
import { registeredDomain } from '../../shared/domains'
import { isPractice, type StudyGuide } from '../../shared/rss/search-pages'
import type { Site } from '../catalog'
import { articleKey } from './quality'

const subjects = [
  'SQL',
  'Git',
  'CSS',
  'HTML',
  'WebAssembly',
  'Node.js',
  'Django',
  'Ruby',
  'PHP',
  'Haskell',
  'Scala',
  'Elixir',
  'Raspberry Pi',
  'Networking',
  'Computer vision',
  'Machine learning',
  'Deep learning',
  'Data structures',
  'Distributed systems',
  'Operating systems',
  'Compilers',
  'Cryptography',
  'Algorithms',
  'Data science'
]
const phrases = subjects.map((name) => ({ name, phrase: ' ' + normalize(name) + ' ' }))
function concepts(text: string) {
  const words = ' ' + normalize(text) + ' '
  return [
    ...techLabels(text),
    ...phrases.flatMap(({ name, phrase }) => (words.includes(phrase) ? [name] : []))
  ]
}

// Compile small posting lists once per inventory. No catalog scans or FTS queries per article.
export function studyIndex(sites: Site[]) {
  const byConcept = new Map<string, Site[]>()
  const domain = (url: string) => registeredDomain(new URL(url).hostname)
  for (const site of sites) {
    if (site.category === 'articles-research') continue
    for (const name of concepts(site.name + ' ' + site.topic)) {
      const list = byConcept.get(name) ?? []
      if (list.length < 48) list.push(site)
      byConcept.set(name, list)
    }
  }
  return (post: Post): StudyGuide => {
    const names = [...new Set([...concepts(post.title), ...concepts(post.summary)])]
      .filter((name) => byConcept.has(name))
      .slice(0, 3)
    const resources: string[] = []
    const hosts = new Set([domain(post.url), domain(post.source.url)])
    const terms = new Set(
      normalize(post.title)
        .split(' ')
        .filter((word) => word.length >= 4)
    )
    const candidates = new Map<Site, number>()
    for (const name of names) {
      for (const site of byConcept.get(name)!) {
        const overlap = normalize(site.name)
          .split(' ')
          .filter((word) => terms.has(word)).length
        candidates.set(site, (candidates.get(site) ?? 0) + 1 + overlap)
      }
    }
    const ranked = [...candidates.keys()].sort((a, b) => candidates.get(b)! - candidates.get(a)!)
    for (const practice of [false, true]) {
      let count = 0
      for (const site of ranked) {
        if (isPractice(site) !== practice) continue
        const host = domain(site.url)
        if (hosts.has(host)) continue
        hosts.add(host)
        resources.push(site.url)
        if (++count === 3) break
      }
    }
    return { concepts: names, resources }
  }
}

export function assess(post: Post, match: ReturnType<typeof studyIndex>, now: number) {
  const published = Date.parse(post.published ?? '')
  const target = URL.parse(post.url)
  const original = URL.parse(post.publisherUrl ?? post.url)
  if (
    post.kind ||
    !post.articleId ||
    !post.expiresAt ||
    published > now ||
    published + lifetime !== post.expiresAt ||
    post.expiresAt <= now ||
    deadline(post.articleId) !== post.expiresAt ||
    !target ||
    !['https:', 'http:'].includes(target.protocol) ||
    target.username ||
    target.password ||
    signed(target) ||
    !original ||
    original.origin !== target.origin ||
    signed(original) ||
    original.username ||
    original.password
  )
    return { reason: 'invalid' }
  if (post.webOnly || !post.summary) return { reason: 'restricted-or-empty' }
  const title = normalize(post.title)
  const excerpt = normalize(post.summary)
  if (
    title.length < 12 ||
    excerpt.length < 100 ||
    new Set(excerpt.split(' ')).size < 12 ||
    excerpt === title ||
    title.includes(excerpt)
  )
    return { reason: 'thin' }
  const guide = match(post)
  if (guide.resources.length < 2) return { reason: 'few-matches' }
  return { reason: 'eligible', guide }
}

// The update trigger and deletion cascade invalidate decisions in the same publication transaction.
export function refreshSearchPages(
  db: Database,
  match: ReturnType<typeof studyIndex>,
  now: number
) {
  const add = db.query(
    'INSERT INTO rss_search(sequence,id,expires,reason,identity,title,guide,digest) VALUES(?,?,?,?,?,?,?,?)'
  )
  const rows = db
    .query<{ sequence: number; payload: string }, []>(
      `SELECT e.sequence,e.payload FROM rss_events e LEFT JOIN rss_search s ON s.sequence=e.sequence
    WHERE s.sequence IS NULL AND json_extract(e.payload,'$.articleId') IS NOT NULL`
    )
    .all()
  for (const { sequence, payload } of rows) {
    const post: Post = JSON.parse(payload)
    const { reason, guide } = assess(post, match, now)
    if (reason === 'invalid') continue
    const identity = articleKey(new URL(articleIdentity(post.publisherUrl ?? post.url)))
    const data = JSON.stringify(guide ?? null)
    add.run(
      sequence,
      post.articleId!,
      post.expiresAt!,
      reason,
      fingerprint(identity),
      fingerprint(normalize(post.title)),
      data,
      fingerprint(
        JSON.stringify([
          post.title,
          post.summary,
          post.author,
          post.source,
          post.publisherUrl,
          post.url,
          data
        ])
      )
    )
  }
}

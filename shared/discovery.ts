import independent from '../data/catalog-settings/independent.json'
import { aliases, normalize, limitQuery, wholeWord } from './search'
import type { Entry } from './resources'
import type { Post } from './rss/posts'

const personalSites = new Set(independent)
// Canonical tokens retain the punctuation used by programming languages.
// Ambiguous short words need additional evidence before they become facets.
export const languages = [
  'typescript',
  'javascript',
  'go',
  'rust',
  'python',
  'ruby',
  'java',
  'kotlin',
  'c++',
  'c#',
  'swift',
  'php',
  'scala',
  'elixir',
  'erlang',
  'haskell',
  'lua',
  'ocaml',
  'sql',
  'dart',
  'zig',
  'clojure',
  'f#',
  'perl',
  'bash',
  'solidity'
]
export const technologies = [
  ...languages,
  'postgresql',
  'redis',
  'sqlite',
  'mysql',
  'mariadb',
  'mongodb',
  'kubernetes',
  'docker',
  'linux',
  'terraform',
  'graphql',
  'react',
  'angular',
  'vue',
  'django',
  'next.js',
  'nest.js',
  'node.js',
  '.net',
  'asp.net',
  'spring boot',
  'tailwind',
  'kafka',
  'nginx',
  'aws',
  'azure',
  'git',
  'gitlab',
  'github',
  'webassembly',
  'grpc',
  'http',
  'css',
  'html',
  'android',
  'ios',
  'svelte',
  'vite',
  'bun',
  'deno',
  'pytorch',
  'machine learning',
  'artificial intelligence'
]
const techTokens = new Map(technologies.map((term) => [normalize(term), term]))
for (const [key, value] of aliases) if (technologies.includes(value)) techTokens.set(key, value)
for (const [term, tag] of Object.entries({
  golang: 'go',
  postgres: 'postgresql',
  k8s: 'kubernetes',
  nodejs: 'node.js',
  nestjs: 'nest.js',
  nextjs: 'next.js',
  dotnet: '.net',
  aspnet: 'asp.net',
  csharp: 'c#',
  cpp: 'c++',
  wasm: 'webassembly'
}))
  techTokens.set(term, tag)

export function technology(value: string) {
  return techTokens.get(normalize(value))
}
const fields = [
  'site',
  '-site',
  'author',
  'type',
  'tech',
  'language',
  'source',
  'before',
  'after',
  'is'
] as const
type Operator = (typeof fields)[number]
type Facet =
  | Exclude<Operator, 'before' | 'after' | 'is' | 'language'>
  | 'independent'
  | 'programmingLanguage'
export type DiscoveryQuery = {
  text: string
  phrases: string[]
  facets: Partial<Record<Facet, string[]>>
  publishedFrom?: number
  publishedUntil?: number
  saved: boolean
  unread: boolean
  following: boolean
  publicQuery: string
}

export function parseQuery(raw: string): DiscoveryQuery {
  const q = raw.trim()
  if (limitQuery(q) !== q) throw Error('Use at most 200 characters.')
  const plan: DiscoveryQuery = {
    text: '',
    phrases: [],
    facets: {},
    saved: false,
    unread: false,
    following: false,
    publicQuery: ''
  }
  const publicTokens: string[] = []
  const words: string[] = []
  const tokens = q.match(/(?:[^\s"]+|"[^"]*")+/gu) ?? []
  if (q.split('"').length % 2 === 0) throw Error('Close the quotation marks around your phrase.')
  if (tokens.length > 32) throw Error('Use at most 32 terms and filters.')
  function add(key: Facet, value: string) {
    plan.facets[key] ??= []
    const values = plan.facets[key]
    if (!values.includes(value)) values.push(value)
  }
  for (const rawToken of tokens) {
    const match = /^(-?[a-z][a-z-]*):(.*)$/is.exec(rawToken)
    if (!match || /^https?:\/\//i.test(rawToken)) {
      if (rawToken.startsWith('"') && rawToken.endsWith('"')) {
        const phrase = normalize(rawToken.slice(1, -1))
        if (!phrase || rawToken.slice(1, -1).includes('"'))
          throw Error('Enter one phrase between each pair of quotes.')
        plan.phrases.push(phrase)
      } else {
        if (rawToken.includes('"') || !normalize(rawToken))
          throw Error('Separate quoted phrases from other words with spaces.')
        words.push(rawToken)
      }
      publicTokens.push(rawToken)
      continue
    }
    const name = match[1].toLowerCase() as Operator
    if (!fields.includes(name))
      throw Error(
        'Unknown filter “' + name + '”. Put the whole term in quotes to search for it literally.'
      )
    const value = match[2]
      .replace(/^"(.*)"$/s, '$1')
      .trim()
      .toLowerCase()
    if (!value || value.includes('"')) throw Error('Enter a value after ' + name + ':')
    if (name === 'is') {
      if (value === 'saved' || value === 'unread' || value === 'following') {
        plan[value] = true
        continue
      }
      if (value !== 'independent')
        throw Error('Try is:saved, is:unread, is:following or is:independent.')
      add('independent', 'yes')
    } else if (name === 'before' || name === 'after') {
      const at = Date.parse(value + 'T00:00:00Z')
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        !Number.isFinite(at) ||
        new Date(at).toISOString().slice(0, 10) !== value
      )
        throw Error('Use a real date in YYYY-MM-DD format.')
      const key = name === 'before' ? 'publishedUntil' : 'publishedFrom'
      if (plan[key] !== undefined && plan[key] !== at)
        throw Error('Use a single ' + name + ' date.')
      plan[key] = at
    } else if (name === 'site' || name === '-site') {
      const host = URL.parse('https://' + value)?.hostname
      if (
        !host ||
        /[\s/@?#:%\\]/.test(value) ||
        !host.includes('.') ||
        host.split('.').some((part) => !/^([a-z0-9]|[a-z0-9][a-z0-9-]*[a-z0-9])$/.test(part))
      )
        throw Error('Use a hostname such as site:example.org without a path.')
      add(name, host)
    } else if (name === 'tech' || name === 'language') {
      const tag = technology(value)
      if (!tag || (name === 'language' && !languages.includes(tag)))
        throw Error('Unknown ' + name + ' value. Choose a supported tag or use plain text.')
      add(name === 'language' ? 'programmingLanguage' : name, tag)
    } else if (name === 'author') {
      const byline = normalize(value)
      if (!byline) throw Error('Use an author name, for example author:"Julia Evans".')
      add(name, byline)
    } else {
      if (name === 'type' && !['benchmark', 'postmortem'].includes(value))
        throw Error('Try type:benchmark or type:postmortem.')
      if (name === 'source' && value !== 'personal-blog')
        throw Error('Try source:personal-blog or use site: for a domain.')
      add(name, value)
    }
    publicTokens.push(rawToken)
  }
  if (
    plan.publishedFrom !== undefined &&
    plan.publishedUntil !== undefined &&
    plan.publishedUntil <= plan.publishedFrom
  )
    throw Error('The before date must be later than the after date.')
  plan.text = words.join(' ')
  plan.publicQuery = publicTokens.join(' ')
  return plan
}
export function articlesOnly(plan: DiscoveryQuery) {
  return !!(
    plan.publishedFrom !== undefined ||
    plan.publishedUntil !== undefined ||
    plan.facets.author ||
    plan.facets.type ||
    plan.unread ||
    plan.following
  )
}

export function articleTypes(title: string, tag = '') {
  const result: string[] = []
  // Deliberately high precision. Incidental words in an excerpt are not evidence.
  if (
    /\b(?:post[\s-]?mortems?|post[\s-]?incident review|incident (?:report|retrospective|analysis)|outage (?:report|retrospective|analysis)|root cause analysis)\b/i.test(
      title + ' ' + tag
    ) &&
    !/\b(?:how to (?:write|run)|template|guide to|writing|what is|checklist|tutorial|tips for|steps to|formats? for|handbook)\b/i.test(
      title
    )
  )
    result.push('postmortem')
  if (
    /\b(?:benchmarks?|benchmarking|load test results|throughput comparison|performance comparison)\b/i.test(
      title + ' ' + tag
    ) &&
    !/\b(?:tutorial|how to|guide|writing|write|why|tips|pitfalls|handbook|toolkit|framework|tools?|misleading|introduction|what is|building a|setting up)\b/i.test(
      title
    )
  )
    result.push('benchmark')
  return result
}

type Indexable = {
  url: string
  title: string
  description?: string
  summary?: string
  address?: string
  category?: string
  subtopic?: string
  publisher?: string
  source?: string
  topic?: string
  tag?: string
  author?: string
  article?: boolean
}
export function facetTokens(item: Indexable) {
  const tokens: string[] = []
  const segments = new URL(item.url).hostname.replace(/\.$/, '').split('.')
  while (segments.length > 1) {
    tokens.push('site:' + segments.join('.'))
    segments.shift()
  }
  if (item.topic === 'Personal Blogs') {
    tokens.push('source:personal-blog')
    const publisher = item.source ?? item.url
    if (personalSites.has(publisher)) {
      const host = new URL(publisher).hostname.replace(/^www\./, '')
      const destination = new URL(item.url).hostname
      if (destination === host || destination.endsWith('.' + host)) tokens.push('independent:yes')
    }
  }
  if (item.article) {
    for (const type of articleTypes(item.title, item.tag)) tokens.push('type:' + type)
    if (item.author) tokens.push('author:' + normalize(item.author))
  }
  // A blog's catalog subject is not evidence about each article it publishes.
  const evidence = [
    item.title,
    item.tag,
    item.description,
    item.summary,
    item.article ? '' : item.subtopic
  ].join(' ')
  const terms = normalize(evidence).split(' ')
  const found = new Set<string>()
  for (let i = 0; i < terms.length; i++) {
    const token = terms[i]
    for (const phrase of [token, token + ' ' + terms[i + 1]]) {
      const tag = techTokens.get(phrase)
      if (!tag) continue
      if (
        tag === 'go' &&
        phrase === 'go' &&
        !(
          /\bgo (?:routines?|runtime|compiler|modules?|testing|concurrency|programming|memory|gc|generics|interfaces?|channels?|language|allocator|packages?|code|tests?|toolchain|stdlib|scheduler|benchmarks?|developers?|functions?|1\.\d+)\b/i.test(
            evidence
          ) ||
          /\b(?:in|using|with|learning|learn|writing|about|from Rust to) Go\b|\bGo(?:’s|'s|:| vs\.? | and (?:Rust|Python|Java)\b)/.test(
            evidence
          ) ||
          item.title.trim() === 'Go' ||
          item.tag?.toLowerCase() === 'go'
        )
      )
        continue
      if (tag === '.net' && phrase === 'net' && !/\.net\b/i.test(evidence)) continue
      if (
        tag === 'typescript' &&
        phrase === 'ts' &&
        !/\bTS\b/.test(evidence) &&
        item.tag?.toLowerCase() !== 'ts'
      )
        continue
      found.add(tag)
    }
  }
  for (const tech of found) {
    tokens.push('tech:' + tech)
    if (languages.includes(tech)) tokens.push('language:' + tech)
  }
  return tokens
}
export const postEvidence = (post: Post): Indexable => ({
  url: post.publisherUrl ?? post.url,
  address: post.url,
  publisher: post.source.name,
  subtopic: post.source.subtopic,
  source: post.source.url,
  topic: post.source.topic,
  title: post.title,
  description: post.webOnly ? '' : post.summary,
  author: post.author,
  tag: post.tag,
  article: true
})
export const resourceEvidence = (row: Entry, summary = ''): Indexable => ({
  url: row.url,
  topic: row.topic,
  title: row.name,
  description: row.description,
  summary,
  subtopic: row.subtopic,
  category: row.category
})

// Field boundaries must be identical for browser matching and public exact phrases.
export function evidenceFields(item: Indexable) {
  return [
    item.title,
    item.topic,
    item.description,
    item.author,
    item.url,
    item.publisher,
    item.subtopic,
    item.tag,
    item.summary,
    item.category,
    item.address
  ].map((v) => v ?? '')
}

// The same normalized tokens drive local matches and bound SQL facets.
export function predicateGroups(plan: DiscoveryQuery) {
  return Object.entries(plan.facets).map(([key, values]) => ({
    exclude: key === '-site',
    tags: values.map(
      (value) =>
        (key === '-site' ? 'site' : key === 'programmingLanguage' ? 'language' : key) + ':' + value
    )
  }))
}

export function textMatches(plan: DiscoveryQuery, fields: string[], resource = false) {
  if (!plan.phrases.length && !plan.text) return true
  const indexed = fields.map((v) => ' ' + normalize(v) + ' ')
  if (plan.phrases.some((phrase) => !indexed.some((v) => v.includes(' ' + phrase + ' '))))
    return false
  if (!plan.text) return true
  const phrase = normalize(plan.text.replace(/^https?:\/\/(www\.)?/i, ''))
  if (!phrase) return false
  const words = phrase.split(' ')
  const compact = resource ? normalize(fields[0]).replaceAll(' ', '') : ''
  const needle = words.join('')
  return (
    words.every((w) => {
      const alias = aliases.get(w)
      const full = resource ? wholeWord(w) : w.length === 1
      return indexed.some(
        (v) => v.includes(' ' + w + (full ? ' ' : '')) || !!(alias && v.includes(' ' + alias + ' '))
      )
    }) ||
    (resource && (wholeWord(phrase) ? compact === needle : compact.startsWith(needle)))
  )
}

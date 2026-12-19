import { slugFor } from '../shared/resource-slug'
import { groups } from '../shared/resource-facets'
import video from '../data/catalog-settings/video.json'
import { resourceTimestamp, type AccessCheck, type ResourceMetadata } from '../shared/resources'
import { basename } from 'node:path'
import Ajv from 'ajv'
import groupSchema from '../data/schemas/topic-group.json'
import categorySchema from '../data/schemas/category.json'
import topicSchema from '../data/schemas/topic.json'

const single = new Set(['access', 'maintenance', 'license'])
const allowed = new Map(
  ['Level', 'Setup', 'Access', 'Format', 'Duration', 'License', 'Maintenance', 'Language'].map(
    (group) => [group.toLowerCase(), groups[group]] as const
  )
)
export function validateFacts(
  data: Record<string, unknown>,
  catalog: ReadonlyMap<string, AccessCheck | undefined>
) {
  for (const [url, row] of Object.entries(data)) {
    if (!catalog.has(url)) throw Error('Unknown resource in resource-facts.json ' + url)
    if (!row || typeof row !== 'object' || Array.isArray(row) || !Object.keys(row).length)
      throw Error('Empty or invalid resource facts for ' + url)
    if ('access' in row && catalog.get(url)?.status !== 'reviewed')
      throw Error('Account rules require a reviewed accessCheck for ' + url)
    for (const [key, value] of Object.entries(row)) {
      const options = allowed.get(key)
      const values = Array.isArray(value) ? value : [value]
      if (
        !options ||
        single.has(key) === Array.isArray(value) ||
        !values.length ||
        new Set(values).size !== values.length ||
        values.some((v) => typeof v !== 'string' || !options.includes(v))
      )
        throw Error('Invalid resource fact ' + key + ' for ' + url)
    }
  }
}

export function validateMoves(
  moves: { previous: string; current: string; fromSlug: string; toSlug: string }[],
  catalog: { has(url: string): boolean }
) {
  const previousUrls = new Set<string>()
  const previousSlugs = new Set<string>()
  for (const { previous, current, fromSlug, toSlug } of moves) {
    if (previousUrls.has(previous) || previousSlugs.has(fromSlug))
      throw Error('Duplicate resource redirect ' + previous)
    if (catalog.has(previous) || !catalog.has(current))
      throw Error('Invalid resource move ' + previous)
    if (fromSlug !== slugFor(previous) || toSlug !== slugFor(current) || fromSlug === toSlug)
      throw Error('Invalid resource redirect slug for ' + previous)
    previousUrls.add(previous)
    previousSlugs.add(fromSlug)
  }
}

const ajv = new Ajv({
  allErrors: true,
  strict: true,
  formats: {
    uri: (value) => {
      if (!URL.canParse(value)) return false
      const url = new URL(value)
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
    }
  }
})
const validators = {
  group: ajv.compile(groupSchema),
  category: ajv.compile(categorySchema),
  topic: ajv.compile(topicSchema)
}
// Offline checks can identify player links and topic placement. Reviewers
// verify English instruction, lesson count and the channel's full content.
function checkVideoLink(value: string, topic: string) {
  const url = new URL(value)
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  const on = (domain: string) => host === domain || host.endsWith('.' + domain)
  const path = url.pathname.replace(/\/+$/, '')
  const platform = video.platforms.find((row) => on(row.host))
  const collection = platform?.collection
  if (collection) {
    const lists = url.searchParams.getAll(collection.key)
    const playlist = path === collection.path && lists.length === 1 && /^[\w-]+$/.test(lists[0])
    if (
      (!playlist && !new RegExp(collection.profile).test(path)) ||
      url.searchParams.has(collection.excludeKey)
    )
      throw Error('Use a direct playlist or education-only channel URL: ' + value)
  }
  if (
    video.blockedHosts.some(on) ||
    (platform?.individual && new RegExp(platform.individual).test(path)) ||
    /\.(mp4|webm|mov|m4v)$/i.test(path)
  )
    throw Error('Individual videos are outside the catalog: ' + value)
  if (platform && !topic.startsWith('video-'))
    throw Error('Place video collections in a video-* topic: ' + value)
}

export function validateFile(kind: keyof typeof validators, data: unknown, path: string) {
  const validate = validators[kind]
  if (!validate(data))
    throw new Error(path + '\n' + ajv.errorsText(validate.errors, { separator: '\n' }))
  if (kind === 'topic') {
    const topic = basename(path, '.json')
    for (const row of (data as { resources: { url: string }[] }).resources)
      checkVideoLink(row.url, topic)
  }
}

type Listing = ResourceMetadata & { price?: string; accessCheck?: AccessCheck }
export function validateSummaries(
  entries: Iterable<
    Listing & {
      url: string
      addedAt: string
      exercise?: string
      summary: string
      description: string
    }
  >
) {
  const summaries = new Map<string, string>()
  const dates = new Map<string, string>()
  const exercises = new Map<string, string | undefined>()
  const detailMetadata = new Map<string, Listing>()
  const today = new Date().toISOString().slice(0, 10)
  for (const row of entries) {
    const { url, addedAt, exercise, summary, description } = row
    const previous = detailMetadata.get(url)
    if (row.accessCheck) {
      const { date } = row.accessCheck
      const time = Date.parse(date)
      if (
        !Number.isFinite(time) ||
        new Date(time).toISOString().slice(0, 10) !== date ||
        date > today
      )
        throw Error(
          'Invalid accessCheck date for ' + url + '. Use a real UTC date no later than today.'
        )
    }
    if (
      previous &&
      (previous.accessCheck?.date !== row.accessCheck?.date ||
        previous.accessCheck?.status !== row.accessCheck?.status)
    )
      throw Error('Conflicting accessCheck values for ' + url + '. Review every topic.')
    for (const field of ['price', 'productRelated', 'productRelatedFeed'] as const) {
      if (previous && previous[field] !== row[field])
        throw Error('Conflicting ' + field + ' values for ' + url + '. Review every topic.')
    }
    if (
      previous &&
      (previous.addedBy !== row.addedBy ||
        previous.addedByName !== row.addedByName ||
        previous.issueNumber !== row.issueNumber)
    )
      throw Error(
        'Conflicting attribution for ' + url + '. Preserve the original credit in every topic.'
      )
    detailMetadata.set(url, row)
    if (exercises.has(url) && exercises.get(url) !== exercise)
      throw Error('Conflicting exercises for ' + url + '. Use the same exercise in every topic.')
    exercises.set(url, exercise)
    resourceTimestamp({ url, addedAt })
    if (dates.has(url) && dates.get(url) !== addedAt)
      throw new Error(
        `Conflicting addedAt for ${url}. Keep the first addition date in every topic.`
      )
    dates.set(url, addedAt)
    if (summary.trim() === description.trim())
      throw new Error(`Summary repeats description for ${url}`)
    if (summaries.has(url) && summaries.get(url) !== summary)
      throw new Error(`Conflicting summaries for ${url}. Use the same text in every topic.`)
    summaries.set(url, summary)
  }
  return summaries
}

// Triage signals for editors. Legitimate claims and teaching prompts need context.
export function editorialWarnings(
  entries: Iterable<{ name?: string; url: string; summary: string; description: string }>
) {
  const repeatedSentences = new Map<string, Set<string>>()
  const claims = new Set<string>()
  const templates = new Map<string, Set<string>>()
  const repeatedTitles = new Set<string>()
  for (const { name, url, summary, description } of entries) {
    if (name?.trim()) {
      const key = summary.toLowerCase().replaceAll(name.toLowerCase(), '…')
      const pages = templates.get(key) ?? new Set<string>()
      pages.add(url)
      templates.set(key, pages)
    }
    const quoted = Array.from(summary.matchAll(/“([^”]+)”/gu), (match) => match[1])
    if (new Set(quoted).size < quoted.length) repeatedTitles.add(url)
    const sentences = summary.trim().split(/(?<=[.!?])\s+/)
    for (const sentence of sentences) {
      const normalized = sentence.toLowerCase()
      if (normalized.length >= 45) {
        const pages = repeatedSentences.get(normalized) ?? new Set<string>()
        pages.add(url)
        repeatedSentences.set(normalized, pages)
      }
    }
    if (
      /\b(best|cheapest|fastest|largest|number one|latest|currently|today|version\s+\d+|v\d+\.\d+|\d[\d,]*\+?\s+(courses|exercises|problems|lessons|users|hours))\b|[$€£]\s*\d|\d+%/i.test(
        description + ' ' + summary
      )
    )
      claims.add(url)
  }
  return {
    templates: [...templates.values()].filter((urls) => urls.size > 1).map((urls) => [...urls]),
    repeatedTitles: [...repeatedTitles],
    repeated: [...repeatedSentences]
      .filter(([, urls]) => urls.size >= 5)
      .map(([sentence, urls]) => ({ sentence, urls: [...urls] })),
    claims: [...claims]
  }
}

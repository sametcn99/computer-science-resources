import video from '../data/catalog-settings/video.json'
import { resourceTimestamp, type ResourceMetadata } from '../shared/resources'
import { basename } from 'node:path'
import Ajv from 'ajv'
import groupSchema from '../data/schemas/topic-group.json'
import categorySchema from '../data/schemas/category.json'
import topicSchema from '../data/schemas/topic.json'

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

export function validateSummaries(
  entries: Iterable<
    ResourceMetadata & {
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
  const detailMetadata = new Map<string, ResourceMetadata>()
  for (const row of entries) {
    const { url, addedAt, exercise, summary, description } = row
    const previous = detailMetadata.get(url)
    for (const field of ['productRelated', 'productRelatedFeed'] as const) {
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
  entries: Iterable<{ url: string; summary: string; description: string }>
) {
  const endings = new Map<string, Set<string>>()
  const claims = new Set<string>()
  for (const { url, summary, description } of entries) {
    const ending = summary
      .trim()
      .split(/(?<=[.!?])\s+/)
      .at(-1)!
      .toLowerCase()
    if (ending.length >= 45) {
      const pages = endings.get(ending) ?? new Set<string>()
      pages.add(url)
      endings.set(ending, pages)
    }
    if (
      /\b(best|cheapest|fastest|largest|number one|latest|currently|today|version\s+\d+|v\d+\.\d+|\d[\d,]*\+?\s+(courses|exercises|problems|lessons|users|hours))\b|[$€£]\s*\d|\d+%/i.test(
        description + ' ' + summary
      )
    )
      claims.add(url)
  }
  return {
    repeated: [...endings]
      .filter(([, urls]) => urls.size >= 5)
      .map(([sentence, urls]) => ({ sentence, urls: [...urls] })),
    claims: [...claims]
  }
}

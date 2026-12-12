import { resourceTimestamp } from '../shared/resources'
import { basename } from 'node:path'
import Ajv from 'ajv'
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
const validators = { category: ajv.compile(categorySchema), topic: ajv.compile(topicSchema) }
// Offline checks can identify player links and topic placement. Reviewers
// verify English instruction, lesson count and the channel's full content.
function checkVideoLink(value: string, topic: string) {
  const url = new URL(value)
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  const on = (domain: string) => host === domain || host.endsWith('.' + domain)
  const path = url.pathname.replace(/\/+$/, '')
  const youtube = on('youtube.com')
  if (youtube) {
    const lists = url.searchParams.getAll('list')
    const playlist = path === '/playlist' && lists.length === 1 && /^[\w-]+$/.test(lists[0])
    const channel = /^\/(?:@[^/]+|(?:channel|user|c)\/[^/]+)$/.test(path)
    if ((!playlist && !channel) || url.searchParams.has('v'))
      throw Error('Use a direct YouTube playlist or education-only channel URL: ' + value)
  }
  const vimeo = on('vimeo.com')
  const daily = on('dailymotion.com')
  const twitch = on('twitch.tv')
  if (
    on('youtu.be') ||
    on('youtube-nocookie.com') ||
    on('dai.ly') ||
    (vimeo &&
      (/^\/\d+(?:\/[\w-]+)?$/.test(path) ||
        /\/(?:video|videos|channels\/[^/]+)\/\d+(?:\/[\w-]+)?$/.test(path))) ||
    (daily && /^\/(?:embed\/)?video\//.test(path)) ||
    (twitch && (on('clips.twitch.tv') || /^\/videos\//.test(path) || path.includes('/clip/'))) ||
    /\.(mp4|webm|mov|m4v)$/i.test(path)
  )
    throw Error('Individual videos are outside the catalog: ' + value)
  if ((youtube || vimeo || daily || twitch) && !topic.startsWith('video-'))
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
  entries: Iterable<{
    url: string
    addedAt: string
    exercise?: string
    feedUrl?: string
    summary: string
    description: string
  }>
) {
  const summaries = new Map<string, string>()
  const dates = new Map<string, string>()
  const feeds = new Map<string, string>()
  const exercises = new Map<string, string | undefined>()
  for (const { url, addedAt, exercise, feedUrl, summary, description } of entries) {
    if (exercises.has(url) && exercises.get(url) !== exercise)
      throw Error('Conflicting exercises for ' + url + '. Use the same exercise in every topic.')
    exercises.set(url, exercise)
    resourceTimestamp({ url, addedAt })
    if (dates.has(url) && dates.get(url) !== addedAt)
      throw new Error(
        `Conflicting addedAt for ${url}. Keep the first addition date in every topic.`
      )
    dates.set(url, addedAt)
    if (feedUrl) {
      const endpoint = new URL(feedUrl)
      if (endpoint.port || endpoint.hash || !endpoint.hostname || endpoint.protocol !== 'https:')
        throw new Error(`Invalid HTTPS feed for ${url}`)
      if (feeds.has(url) && feeds.get(url) !== feedUrl)
        throw new Error(`Conflicting feeds for ${url}`)
      feeds.set(url, feedUrl)
    }
    if (summary.trim() === description.trim())
      throw new Error(`Summary repeats description for ${url}`)
    if (summaries.has(url) && summaries.get(url) !== summary)
      throw new Error(`Conflicting summaries for ${url}. Use the same text in every topic.`)
    summaries.set(url, summary)
  }
  return summaries
}

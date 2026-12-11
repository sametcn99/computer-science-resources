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
export function validateFile(kind: keyof typeof validators, data: unknown, path: string) {
  const validate = validators[kind]
  if (!validate(data))
    throw new Error(path + '\n' + ajv.errorsText(validate.errors, { separator: '\n' }))
}

export function validateSummaries(
  entries: Iterable<{ url: string; feedUrl?: string; summary: string; description: string }>
) {
  const summaries = new Map<string, string>()
  const feeds = new Map<string, string>()
  for (const { url, feedUrl, summary, description } of entries) {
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

import Ajv from 'ajv'
import { readFileSync } from 'node:fs'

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
function compile(name) {
  return ajv.compile(
    JSON.parse(readFileSync(new URL('../data/schemas/' + name + '.json', import.meta.url), 'utf8'))
  )
}
const validators = { category: compile('category'), topic: compile('topic') }
export function validateFile(kind, data, path) {
  const validate = validators[kind]
  if (!validate(data))
    throw new Error(path + '\n' + ajv.errorsText(validate.errors, { separator: '\n' }))
}

export function validateSummaries(entries) {
  const summaries = new Map()
  for (const { url, summary, description } of entries) {
    if (summary.trim() === description.trim())
      throw new Error(`Summary repeats description for ${url}`)
    if (summaries.has(url) && summaries.get(url) !== summary)
      throw new Error(`Conflicting summaries for ${url}. Use the same text in every topic.`)
    summaries.set(url, summary)
  }
  return summaries
}

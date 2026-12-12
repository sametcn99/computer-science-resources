import { readRules, validateSources } from '../../data/rss-config'
import type { Source } from '../../shared/rss/posts'

export let rules = readRules()!

// Switch only between polling batches. Reject incomplete edits as a unit.
export function reloadRules(rows: Source[], apply: () => void, root = 'data/rss') {
  const next = readRules(root, rules.version)
  if (!next) return false
  validateSources(next, rows)
  const previous = rules
  rules = next
  try {
    apply()
  } catch (error) {
    rules = previous
    throw error
  }
  return true
}

// Only parse-time settings affect HTTP validators. Publication rules can be
// applied directly to cached posts. Track changes across worker restarts too.
export function parserPolicy(feed: string) {
  const host = URL.parse(feed)?.hostname ?? ''
  const specific = [
    rules.adapters.get(feed),
    rules.sections.get(host),
    rules.languages.get(host),
    rules.summaries.get(host),
    rules.revisions.get(host),
    ...rules.exclude.filter(
      (rule) => rule.hosts?.includes(host) || (rule.hostSuffix && host.endsWith(rule.hostSuffix))
    )
  ].filter(Boolean)
  const global = rules.exclude.filter((rule) => !rule.hosts && !rule.hostSuffix)
  const digest = Bun.SHA256.hash(
    JSON.stringify([...global, ...specific], (_, v) => (v instanceof RegExp ? v.source : v)),
    'hex'
  )
  return { digest, scoped: specific.length > 0 }
}

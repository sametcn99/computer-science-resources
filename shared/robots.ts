import { crawlerName } from './crawler'

type Rule = { pattern: string; allow: boolean }

// Decode only unreserved octets. In particular, %2F must not turn into a path separator.
function normalize(value: string) {
  return value.replace(/%[\da-f]{2}|[^\x21-\x7e]/giu, (part) => {
    if (!part.startsWith('%')) return encodeURIComponent(part)
    const char = String.fromCharCode(Number.parseInt(part.slice(1), 16))
    return /[\w.~-]/.test(char) ? char : part.toUpperCase()
  })
}

function groupRules() {
  return { rules: [] as Rule[], delay: 0, rss: true, previews: true, links: false }
}
export function parseRobots(text: string) {
  const specific = groupRules()
  const fallback = groupRules()
  let group: ReturnType<typeof groupRules> | undefined
  let started = false
  let found = false
  for (const line of text.split(/[\r\n]/)) {
    const field = line.split('#', 1)[0]
    const colon = field.indexOf(':')
    if (colon < 0) continue
    const name = field.slice(0, colon).trim().toLowerCase()
    const value = field.slice(colon + 1).trim()
    if (name === 'user-agent') {
      if (started) group = undefined
      started = false
      if (value.toLowerCase() === crawlerName.toLowerCase()) {
        group = specific
        found = true
      } else if (value === '*' && !group) group = fallback
      continue
    }
    if (
      ![
        'allow',
        'disallow',
        'crawl-delay',
        'csbuddy-rss',
        'csbuddy-previews',
        'csbuddy-excerpts'
      ].includes(name)
    )
      continue
    started = true
    if (!group) continue
    if (name === 'crawl-delay' && /^\d+(?:\.\d+)?$/.test(value)) {
      group.delay = Math.max(
        group.delay,
        Math.min(8000000000000000, Math.ceil(Number(value) * 1000))
      )
    } else if (name === 'allow' || name === 'disallow') {
      if (value && ['/', '*'].includes(value[0]))
        group.rules.push({ pattern: normalize(value), allow: name === 'allow' })
    } else if (value.toLowerCase() === 'no') {
      if (name === 'csbuddy-rss') group.rss = false
      if (name === 'csbuddy-previews') group.previews = false
      if (name === 'csbuddy-excerpts') group.links = true
    }
  }
  return found ? specific : fallback
}
// Match literal segments in order without building a regexp from publisher input.
function matches(path: string, pattern: string) {
  const anchored = pattern.endsWith('$')
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split('*')
  if (parts.length === 1) return anchored ? path === parts[0] : path.startsWith(parts[0])
  if (!path.startsWith(parts[0])) return false
  let offset = parts[0].length
  if (anchored) {
    const end = parts.pop()!
    if (!path.endsWith(end)) return false
    path = path.slice(0, path.length - end.length)
    if (offset > path.length) return false
  }
  for (let i = 1; i < parts.length; i++) {
    const pos = path.indexOf(parts[i], offset)
    if (pos < 0) return false
    offset = pos + parts[i].length
  }
  return true
}

export type Robots = ReturnType<typeof parseRobots>
export type Mode = boolean | 'feed' | 'discovery' | 'ranks'
export function allowed(url: URL, policy: Robots, mode: Mode) {
  if (typeof mode === 'boolean' && !policy.previews) return false
  if ((mode === 'feed' || mode === 'discovery') && !policy.rss) return false
  return matchingRule(url, policy)?.allow ?? true
}
export function matchingRule(url: URL, policy: Robots) {
  const path = normalize(url.pathname + url.search)
  let best: Rule | undefined
  for (const rule of policy.rules) {
    if (
      best &&
      (rule.pattern.length < best.pattern.length ||
        (rule.pattern.length === best.pattern.length && !rule.allow))
    )
      continue
    if (matches(path, rule.pattern)) best = rule
  }
  return best
}

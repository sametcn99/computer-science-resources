import type { Post, Source } from '../../shared/rss/posts'
import { signed } from '../../shared/rss/links'
import { rules } from './rules'

type Item = Omit<Post, 'source'>

// Section checks use publisher metadata before the feed's entry limit.
export function inSection(url: URL, title: string, categories: string[]) {
  const rule = rules.sections.get(url.hostname)
  if (!rule) return true
  if (rule.excludeTitle?.test(title) || categories.some((c) => rule.excludeCategory?.test(c)))
    return false
  if (!rule.includePath && !rule.includeTitle && !rule.includeTitleOrCategory) return true
  return (
    rule.includePath?.test(url.pathname) ||
    rule.includeTitle?.test(title) ||
    !!rule.includeTitleOrCategory?.test([title, ...categories].join(' '))
  )
}

export function eligible(url: URL, title: string) {
  return !rules.exclude.some(
    (rule) =>
      (!rule.hosts || rule.hosts.includes(url.hostname)) &&
      (!rule.hostSuffix || url.hostname.endsWith(rule.hostSuffix)) &&
      (!rule.url || rule.url.test(url.href)) &&
      (!rule.path || rule.path.test(url.pathname)) &&
      (!rule.title || rule.title.test(title))
  )
}

export function matchesSource(source: Source, page: URL, article: URL, item: Item) {
  for (const r of rules.sourceRules) {
    if (
      (r.host && r.host !== page.hostname) ||
      (r.topic && source.topic !== r.topic) ||
      (r.sourceUrl && r.sourceUrl !== page.href) ||
      (r.sourcePath && !r.sourcePath.test(page.pathname))
    )
      continue
    if (
      r.matchQuery &&
      page.searchParams.has(r.matchQuery) &&
      (article.hostname !== page.hostname ||
        article.searchParams.get(r.matchQuery) !== page.searchParams.get(r.matchQuery))
    )
      return false
    if (r.requireTitleOrPath && !r.requireTitleOrPath.test(article.pathname + ' ' + item.title))
      return false
    if (
      (r.excludeTitle || r.excludeSummary || r.excludePath) &&
      (!r.excludeTitle || r.excludeTitle.test(item.title)) &&
      (!r.excludeSummary || r.excludeSummary.test(item.summary)) &&
      (!r.excludePath || r.excludePath.test(article.pathname))
    )
      return false
  }
  return true
}

export function differentLanguage(host: string, item: Item) {
  const rule = rules.languages.get(host)
  if (!rule) return false
  const text = item.title + ' ' + item.summary
  if ('words' in rule) {
    const words = new Set(text.toLowerCase().split(/\W+/))
    return rule.words.filter((w) => words.has(w)).length >= rule.minimum
  }
  if ('text' in rule) return rule.text.every((p) => p.test(text))
  return rule.title.test(item.title) && rule.summary.test(item.summary)
}

export function revisionTarget(url: URL) {
  const rule = rules.revisions.get(url.hostname)
  if (
    !rule ||
    !url.pathname.startsWith(rule.pathPrefix) ||
    signed(url) ||
    !rule.removeQuery.some((key) => url.searchParams.has(key))
  )
    return
  for (const key of rule.removeQuery) url.searchParams.delete(key)
  return url.href
}

export function articleKey(url: URL) {
  const rule = rules.identities.get(url.hostname)
  const id = rule?.path.exec(url.pathname)?.[1]
  if (rule && id) return rule.preferredHost + ':' + id
  return /[?#]/.test(url.href) ? url.href : url.href.replace(/\/$/, '')
}

export function cleanSummary(item: Item, host: string, comments?: string) {
  let text = item.summary.trim()
  const rule = rules.summaries.get(host)
  if (rule?.discussion) {
    const { metadata, articleSuffix, urlPrefix, label } = rule.discussion
    const match = text.match(metadata)
    const id = Number(
      match?.[1] ??
        (comments?.startsWith(urlPrefix) ? comments.slice(urlPrefix.length) : item.discussion?.id)
    )
    if (Number.isSafeInteger(id) && id > 0) {
      item.discussion = { ...item.discussion, id, url: urlPrefix + id, label }
      if (match?.[2]) {
        item.discussion.points = Number(match[2])
        item.discussion.comments = Number(match[3])
      }
    }
    if (match) text = text.slice(0, match.index).trim()
    text = text.replace(articleSuffix, '').trim()
  }
  if (rule?.tags?.includes(text)) {
    item.tag = text
    text = ''
  }
  if (rule?.titleTag?.pattern.test(item.title)) item.tag = rule.titleTag.label
  if (rule?.hide?.test(text)) text = ''
  if (/^dc\.title:/i.test(text))
    text = text.split(/dc\.description\.abstract:\s*/i)[1]?.split(/\sdc\.[\w.]+:/i)[0] ?? ''
  if (rule?.frontMatter && /^---\s+title:/.test(text)) {
    const end = text.search(/\s---(?:\s|$)/)
    text =
      end >= 0
        ? text.slice(end + 4).trim()
        : (text.match(/\bdescription:\s*["']?(.+)/)?.[1]?.replace(/["']$/, '') ?? '')
  }
  if (rule?.trimFrom) text = text.split(rule.trimFrom)[0]
  text = text.trim()
  item.summary = text === item.title ? '' : text.slice(0, 240)
}

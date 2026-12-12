import { Parser } from 'htmlparser2'
import type { FeedPosts } from './feeds'

// The index pairs each article permalink with the time in the same excerpt.
export function datedPosts(html: string, index: string, path: RegExp): FeedPosts {
  const posts: FeedPosts = []
  let inside = false,
    heading = false,
    title = '',
    link = '',
    date = ''
  const parser = new Parser({
    onopentag(tag, attrs) {
      if (tag === 'article') {
        inside = true
        title = link = date = ''
      }
      if (!inside) return
      if (tag === 'time' && attrs.datetime) date = attrs.datetime
      if (tag === 'h2') heading = true
      if (heading && tag === 'a' && attrs.href) link = attrs.href
    },
    ontext(text) {
      if (heading) title += text
    },
    onclosetag(tag) {
      if (tag === 'h2') heading = false
      if (tag !== 'article') return
      inside = false
      const url = URL.parse(link, index)
      const stamp = Date.parse(date)
      if (
        !url?.href.startsWith(index) ||
        !path.test(url.pathname) ||
        url.search ||
        url.hash ||
        !title.trim() ||
        !Number.isFinite(stamp) ||
        stamp > Date.now()
      )
        return
      posts.push({
        url: url.href,
        title: title.trim().slice(0, 300),
        summary: '',
        published: new Date(stamp).toISOString()
      })
    }
  })
  parser.end(html)
  if (!posts.length) throw Error('Missing dated article excerpts')
  return posts.slice(0, 20)
}

// The feed has no category fields. Only accept links listed by the configured section.
export function sectionLinks(html: string, index: { url: string; pathPrefix: string }) {
  const origin = new URL(index.url).origin
  const links = new Set<string>()
  const parser = new Parser({
    onopentag(tag, attrs) {
      if (tag !== 'a' || !attrs.href) return
      const url = URL.parse(attrs.href, index.url)
      if (
        url?.origin === origin &&
        !url.username &&
        !url.password &&
        url.pathname.startsWith(index.pathPrefix)
      )
        links.add(url.href)
    }
  })
  parser.end(html)
  if (!links.size) throw Error('Missing section links')
  return links
}

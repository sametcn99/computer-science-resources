import { catalog as notices } from '../../notices/catalog'
import { startingArticles } from '../../../../shared/reading'
import { resourcePosts, type PostLink } from '../../rss/resource-posts'
import { resources, similarResources } from '../../recommendations'
import { legacyPages, pages } from '../../catalog'
import { links, frontMatter, markdown, plain } from '../../agent-content'
import { origin, pagePath } from '../../shared'
function headlines(heading: string, posts: PostLink[]) {
  if (!posts.length) return []
  return [
    '## ' + heading,
    posts
      .map(
        (p) =>
          '- [' +
          plain(p.title) +
          '](' +
          origin +
          '/rss/post/' +
          p.articleId +
          ') · ' +
          plain(p.source.name) +
          ' · ' +
          p.published.slice(0, 10)
      )
      .join('\n')
  ]
}

export async function GET(_request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const path = '/' + ((await params).path ?? []).join('/')
  const headers = { Vary: 'Accept', 'Cache-Control': 'no-store' }
  if (path === '/notices') {
    const { rows } = await notices()
    return markdown(
      [
        frontMatter(),
        '# Licenses and notices',
        ...rows.map(
          (row) =>
            '- [' +
            plain(row.name + ' ' + row.version) +
            '](' +
            origin +
            '/notices/' +
            row.id +
            ') · ' +
            plain(row.license)
        )
      ].join('\n'),
      headers
    )
  }
  const partsOfPath = path.split('/')
  if (partsOfPath.length === 3 && partsOfPath[1] === 'resource') {
    const resource = resources.get(partsOfPath[2])
    if (!resource) return new Response('Not found', { status: 404 })
    const { row, topics } = resource
    const recommendations = similarResources(resource)
    const { own, similar } = resourcePosts(row.url, recommendations)
    return markdown(
      [
        frontMatter(),
        '# ' + plain(row.name),
        ...(row.accessCheck?.status === 'unconfirmed'
          ? ['Access unconfirmed on ' + row.accessCheck.date + '.']
          : []),
        plain(resource.summary),
        ...startingArticles(row.url).map(
          (article) => '[' + plain(article.title) + '](<' + article.url + '>)'
        ),
        ...(row.exercise ? ['## Try this exercise', plain(row.exercise)] : []),
        '[' + plain(row.name) + '](<' + new URL(row.url).href + '>) · ' + row.price,
        topics.map((t) => '[' + plain(t.name) + '](' + origin + t.path + ')').join(' · '),
        ...headlines('Latest from ' + plain(row.name), own),
        ...headlines('Posts from similar resources', similar),
        ...(recommendations.length ? ['## Similar resources', links(recommendations)] : [])
      ].join('\n\n'),
      headers
    )
  }
  const entry = pages.get(legacyPages.get(path) ?? path)
  if (!entry?.collection.rows.length) return new Response('Not found', { status: 404 })
  const { collection: c, page, window } = entry
  const root = entry.canonical.replace(/\/page\/\d+$/, '')
  const base = root === '/' ? '/resources' : root
  const parts = [
    frontMatter(),
    '# ' + plain(c.title),
    plain(c.description),
    ...(page === 1 && c.guide
      ? [
          '## ' + plain(c.guide.title),
          plain(c.guide.description),
          ...c.guide.steps.map(
            (step) =>
              '[' +
              plain(step.name) +
              '](' +
              origin +
              '/resource/' +
              step.slug +
              ') — ' +
              plain(step.task)
          )
        ]
      : []),
    ...(c.topics
      ?.find((t) => t.id === c.topic)
      ?.subtopics?.map(
        (t) =>
          `[${plain(t.name)}](${origin}/resources/${c.category}/${c.topic}/${t.id}) · ${t.count}`
      ) ?? []),
    links(c.rows.slice(window.start, window.end))
  ]
  if (page > 1) parts.push(`[Previous page](${origin}${pagePath(base, page - 1)})`)
  if (window.end < c.rows.length) parts.push(`[Next page](${origin}${pagePath(base, page + 1)})`)
  parts.push(`[Category index](${origin}/llms.txt)`)
  return markdown(parts.join('\n\n'), headers)
}

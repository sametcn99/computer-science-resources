import { crawlerUserAgent } from '../shared/crawler'
import { groupedLength } from '../shared/source-runs'
import { signed } from '../shared/rss/links'
import { expect } from 'bun:test'
import { validateSummaries } from './catalog-validation'
import { readCatalog } from '../data/catalog'
import { enabled } from '../web/app/discovery/features'
import { repo } from '../web/app/shared'
import { all as searchIndex } from '../web/app/catalog'
import type { Post } from '../shared/rss/posts'

type PageSchema = {
  '@type': string
  url: string
  isPartOf: { '@type': string }
  primaryImageOfPage: { url: string }
  breadcrumb: { itemListElement: { item: string; position: number }[] }
  mainEntity: {
    '@type': string
    url: string
    description: string
    itemListElement: { url: string }[]
  }
  relatedLink: string[]
}

const base = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const concurrency = Number(Bun.env.SITE_CHECK_CONCURRENCY ?? 8)
expect(Number.isInteger(concurrency) && concurrency >= 1 && concurrency <= 32).toBeTruthy()
const categories = await readCatalog()
async function get(path: string) {
  const response = await fetch(new URL(path, base))
  expect(response.status, path).toBe(200)
  return response.text()
}

const sitemap = await get('/sitemap.xml')
const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => new URL(match[1]))
expect(urls.length > 0).toBeTruthy()
expect(new Set(urls.map((u) => u.href)).size).toBe(urls.length)
const robots = await get('/robots.txt')
expect(robots.includes(urls[0].origin + '/sitemap.xml')).toBeTruthy()
expect(robots).toContain('Sitemap: ' + urls[0].origin + '/rss/sitemap.xml')
expect(sitemap).not.toContain('/rss/post/')
const rules = (agent: string) => robots.split('User-agent: ' + agent + '\n')[1]?.split('\n\n')[0]
expect(rules('Googlebot')).toContain('Allow: /')
expect(rules('Googlebot')).toBe(rules('*'))
const listings = categories.flatMap((category) =>
  category.subcategories.flatMap((topic) => topic.resources)
)
const summaries = validateSummaries(listings)
const byUrl = new Map(listings.map((row) => [row.url, row]))
expect(new Set(searchIndex.map((row) => row.url))).toStrictEqual(new Set(summaries.keys()))
expect(searchIndex.length).toBe(summaries.size)
expect(
  searchIndex.every((row) => !('summary' in row)),
  'Search index includes full summaries'
).toBeTruthy()
const graph = new Map<string, Set<string>>()
const paths = new Map(urls.map((url) => [url.pathname, url.pathname]))
const titles = new Set()
const descriptions = new Set()
const listed = new Set()
const details = new Map<string, string>()
const related = new Map<string, string[]>()
const sitemapUrls = new Set(urls.map((url) => url.href))
function host(url: string) {
  return new URL(url).hostname.replace(/^www\./, '')
}
function checkReferral(
  href: string | undefined,
  original: string,
  siteHost: string,
  context: 'reader' | 'resource' | 'announcement' = 'resource'
) {
  if (!href) throw new Error(original)
  const outbound = new URL(
    href.replaceAll('&amp;', '&').replaceAll('&#x27;', "'").replaceAll('&quot;', '"')
  )
  const source = new URL(original)
  if (context === 'announcement' || signed(source)) {
    expect(outbound.href, original).toBe(source.href)
    return
  }
  for (const [name, value] of [
    ['utm_source', siteHost],
    ['utm_medium', 'referral'],
    ...(context === 'reader'
      ? [
          ['utm_campaign', 'rss'],
          ['utm_content', 'reader']
        ]
      : [])
  ]) {
    if (source.searchParams.has(name)) continue
    expect(outbound.searchParams.get(name), original).toBe(value)
    outbound.searchParams.delete(name)
  }
  expect([...outbound.searchParams], original).toStrictEqual([...source.searchParams])
  outbound.search = source.search = ''
  expect(outbound.href, original).toBe(source.href)
}
const aliases = new Map<string, string>()
for (const row of searchIndex.filter((r) => r.canonicalSlug)) {
  const from = urls[0].origin + '/resource/' + row.slug
  const to = urls[0].origin + '/resource/' + row.canonicalSlug
  expect(!sitemapUrls.has(from) && sitemapUrls.has(to), from).toBeTruthy()
  aliases.set(from, to)
}
let maxBytes = 0
let largest = ''
async function checkPage(url: URL) {
  const html = await get(url.pathname)
  const bytes = Buffer.byteLength(html, 'utf8')
  if (bytes > maxBytes) {
    maxBytes = bytes
    largest = url.pathname
  }
  // Requiring the entire document to fit also proves the graphs at 1.5 and 2 MB are identical.
  expect(bytes, url.pathname).toBeLessThanOrEqual(1_500_000)
  const edges = new Set<string>()
  graph.set(url.pathname, edges)
  new HTMLRewriter()
    .on('a[href]', {
      element(node) {
        const path = node.getAttribute('href')!
        if (!path.startsWith('/') || path.includes('?')) return
        const target = paths.get(path.split('#')[0])
        if (target) edges.add(target)
        else if (path.startsWith('/resources/') || path.startsWith('/resource/'))
          throw Error('Noncanonical link from ' + url.pathname + ' to ' + path)
      }
    })
    .transform(html)
  if (url.pathname === '/api-reference') {
    expect(html).toContain('<html lang="en">')
    expect(html).toContain(`property="og:url" content="${url.href}"`)
    expect(html).toContain('name="twitter:card" content="summary_large_image"')
    expect(html).toContain('<h1>CSBuddy Public API Reference</h1>')
    expect(html).toContain('href="/openapi.json"')
    expect(html).not.toContain('<header')
    expect(html).toContain('application/ld+json')
    expect(html).toContain('name="description"')
    expect(html).toContain('<title>CSBuddy Public API Reference</title>')
    expect(html).toContain('src="/api-reference/scalar.js"')
    expect(html).toContain('/openapi.json')
    expect(html).not.toContain('id="archive-footer"')
    return
  }
  const head = html.split('</head>')[0]
  function meta(key: string) {
    const tags = [
      ...head.matchAll(new RegExp('<meta (?:property|name)="' + key + '" content="([^"]+)"', 'g'))
    ]
    expect(tags.length, url.pathname + ' ' + key).toBe(1)
    return tags[0][1]
  }
  expect((html.match(/<h1[ >]/g) ?? []).length, url.pathname).toBe(1)
  expect((head.match(/<link rel="canonical"/g) ?? []).length, url.pathname).toBe(1)
  const canonical = head.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  if (!canonical) throw new Error(url.pathname)
  const target = aliases.get(url.href) ?? url.href
  expect(new URL(canonical).href, url.pathname).toBe(target)
  expect(new URL(meta('og:url')).href, url.pathname).toBe(target)
  expect(meta('robots')).toMatch(/max-image-preview:large/)
  for (const [, href] of head.matchAll(/<link rel="(?:prev|next)" href="([^"]+)"/g))
    expect(sitemapUrls.has(new URL(href).href), href).toBeTruthy()
  expect(!/<meta name="robots" content="[^"]*noindex/.test(html), url.pathname).toBeTruthy()
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1]
  if (!(title && !titles.has(title))) throw new Error(url.pathname)
  // A captured substring can retain the entire response until the crawl ends.
  // Copy just the two strings used in the cross-page uniqueness checks.
  titles.add(Buffer.from(title).toString())
  const description = meta('description')
  expect(!descriptions.has(description), 'Repeated description on ' + url.pathname).toBeTruthy()
  descriptions.add(Buffer.from(description).toString())
  for (const prefix of ['og:', 'twitter:']) {
    expect(meta(prefix + 'title'), url.pathname).toBe(title)
    expect(meta(prefix + 'description'), url.pathname).toBe(description)
  }
  const structuredData = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1]
  if (!structuredData) throw new Error(url.pathname)
  const schema: PageSchema = JSON.parse(structuredData)
  expect(schema.url, url.pathname).toBe(target)
  expect(schema.isPartOf['@type']).toBe('WebSite')
  expect(schema.primaryImageOfPage.url).toBe(meta('og:image'))
  if (url.pathname !== '/') {
    const crumbs = schema.breadcrumb.itemListElement
    expect(crumbs.at(-1)?.item, url.pathname).toBe(target)
    for (const [i, crumb] of crumbs.entries()) expect(crumb.position).toBe(i + 1)
  }
  if (url.pathname === '/') {
    expect(schema['@type']).toBe('WebPage')
    for (const href of ['/resources', '/rss', '/agents']) expect(edges.has(href), href).toBeTrue()
    return
  }
  if (url.pathname === '/docs') {
    for (const path of paths.keys())
      if (path.startsWith('/docs/')) expect(edges.has(path), path).toBeTrue()
    return
  }
  if (url.pathname.startsWith('/docs/')) {
    expect(edges.has('/docs')).toBeTrue()
    expect(html).toContain('<article')
    return
  }
  if (url.pathname === '/notices') {
    expect(schema['@type']).toBe('WebPage')
    expect(html).toContain('href="/notices/csbuddy"')
    expect(html).toContain('href="/notices/license-mit"')
    expect(html).toContain('aria-label="Search notices"')
    return
  }
  if (['/bot', '/copyright', '/publishers', '/privacy', '/terms'].includes(url.pathname)) {
    expect(schema['@type']).toBe('WebPage')
    expect(html).toContain('aria-label="Site policies"')
    if (url.pathname === '/bot') expect(html).toContain('User-agent: CSBuddyBot\nDisallow: /')
    if (['/bot', '/publishers'].includes(url.pathname)) expect(html).toContain(crawlerUserAgent)
    if (['/bot', '/copyright', '/publishers'].includes(url.pathname))
      expect(html).toContain('mailto:sametcn99+csbuddy-copyright@gmail.com?')
    return
  }
  if (url.pathname === '/analytics') {
    expect(schema['@type']).toBe('WebPage')
    expect(html).toContain('How we count')
    expect(edges.has('/privacy')).toBeTrue()
    return
  }
  if (url.pathname === '/about') {
    expect(schema['@type']).toBe('AboutPage')
    for (const category of categories)
      expect(html).toContain('href="/resources/' + category.id + '"')
    return
  }
  if (url.pathname === '/agents') {
    for (const tool of ['browse_collection', 'search_rss_posts', 'search_resources'])
      expect(html).toContain(tool)
    return
  }
  if (url.pathname === '/sponsor') {
    for (const fragment of [
      'id="resources-spot"',
      'id="rss-spot"',
      'mailto:sametcn99@gmail.com?',
      'https://github.com/sponsors/sametcn99'
    ])
      expect(html).toContain(fragment)
    expect(html).toContain('AGPL 3.0')
    return
  }
  if (url.pathname === '/rss') {
    expect(schema['@type']).toBe('CollectionPage')
    const posts: Post[] = JSON.parse(await get('/rss/posts.json'))
    const meta = JSON.parse(await get('/rss/meta.json'))
    expect(meta.count).toBe(posts.length)
    if (meta.count) {
      const url = new URL('/rss/posts.json', base)
      const gzip = await fetch(url, { headers: { 'Accept-Encoding': 'gzip' } })
      const plain = await fetch(url, { headers: { 'Accept-Encoding': 'identity' } })
      expect(gzip.headers.get('content-encoding')).toBe('gzip')
      expect(plain.headers.get('content-encoding')).toBeNull()
      const body = await gzip.text()
      expect(body).toBe(await plain.text())
      const etag = gzip.headers.get('etag')
      expect(etag).toBeTruthy()
      expect((await fetch(url, { headers: { 'If-None-Match': etag! } })).status).toBe(304)
    }
    expect(new Set(posts.map((post) => post.url)).size === posts.length).toBeTruthy()
    const grouped = groupedLength(posts, 24, (p) => p.source.url)
    const first =
      grouped <= 96 && Bun.env.CSBUDDY_RSS_SEED !== '0' ? grouped : Math.min(24, posts.length)
    const shown =
      first === posts.length
        ? first
        : first > 24
          ? groupedLength(posts, 23, (p) => p.source.url)
          : 23
    expect((schema.mainEntity?.itemListElement ?? []).map((item) => item.url)).toStrictEqual(
      posts.slice(0, shown).map((post) => post.url)
    )
    const outbound: string[] = []
    new HTMLRewriter()
      .on('li.card h2 > a[href]', {
        element(link) {
          expect(link.getAttribute('target')).toBe('_blank')
          expect(link.getAttribute('rel')?.split(/\s+/)).toContain('noopener')
          outbound.push(link.getAttribute('href')!)
        }
      })
      .transform(html)
    expect(outbound.length).toBe(shown)
    outbound.forEach((href, i) => {
      checkReferral(
        href,
        posts[i].publisherUrl ?? posts[i].url,
        url.hostname,
        posts[i].kind === 'resource' ? 'announcement' : 'reader'
      )
    })
    return
  }
  // Each card must lead to a page with an indexable canonical destination.
  const links: string[] = []
  new HTMLRewriter()
    .on('.card h2 > a, .card h3 > a', {
      element(link) {
        const href = link.getAttribute('href')
        if (!href?.startsWith('/resource/'))
          throw Error('Missing resource destination on ' + url.pathname)
        links.push(url.origin + href)
      }
    })
    .transform(html)
  for (const link of links) expect(sitemapUrls.has(aliases.get(link) ?? link), link).toBe(true)
  if (url.pathname.startsWith('/resource/')) {
    expect(schema['@type']).toBe('ItemPage')
    expect(schema.mainEntity['@type']).toBe('LearningResource')
    expect(schema.mainEntity.description, url.pathname).toBe(
      summaries.get(schema.mainEntity.url) ?? ''
    )
    const { addedBy, issueNumber, productRelated } = byUrl.get(schema.mainEntity.url)!
    let productNote = ''
    let credit = ''
    const attribution: { issue?: string; avatar?: string } = {}
    let outbound: string | undefined
    new HTMLRewriter()
      .on('.profile > small', {
        text(chunk) {
          productNote += chunk.text
        }
      })
      .on('.profile .identity', {
        text(chunk) {
          credit += chunk.text
        }
      })
      .on('.profile .identity a', {
        element(link) {
          attribution.issue = link.getAttribute('href') ?? undefined
        }
      })
      .on('.profile .identity img[src^="https://avatars.githubusercontent.com/"]', {
        element(image) {
          attribution.avatar = image.getAttribute('src') ?? undefined
        }
      })
      .on('a.add[target="_blank"][rel~="noopener"]', {
        element(link) {
          outbound = link.getAttribute('href') ?? undefined
        }
      })
      .transform(html)
    expect(productNote.trim(), url.pathname).toBe(
      productRelated ? 'Some articles cover the publisher’s own products.' : ''
    )
    expect(credit, url.pathname).toContain('Added by')
    expect(credit, url.pathname).toContain(issueNumber ? '@' + addedBy : addedBy)
    expect(attribution.issue, url.pathname).toBe(
      issueNumber ? repo + '/issues/' + issueNumber : undefined
    )
    expect(attribution.avatar, url.pathname).toBe(
      issueNumber ? 'https://avatars.githubusercontent.com/' + addedBy + '?s=40' : undefined
    )
    checkReferral(outbound, schema.mainEntity.url, url.hostname)
    expect(links).toStrictEqual(schema.relatedLink)
    expect(links.length <= 6 && !links.includes(url.href), url.pathname).toBeTruthy()
    const hostname = new URL(schema.mainEntity.url).hostname
    expect(
      html.includes('src="/site-icon/' + hostname + '"') ||
        /\/assets\/brands\.[a-f0-9]{16}\.svg#/.test(html),
      url.pathname
    ).toBeTruthy()
    details.set(url.href, schema.mainEntity.url)
    related.set(url.href, links)
    return
  }
  expect(schema['@type']).toBe('CollectionPage')
  expect(schema.mainEntity.itemListElement.length > 0).toBeTruthy()
  const next = head.match(/<link rel="next" href="([^"]+)"/)?.[1]
  if (next) {
    const before = html.split('<ul class="results')[0]
    expect(before, url.pathname).toContain('aria-label="Browse results"')
    expect(
      before.split('aria-label="Browse results"')[1].split('</nav>')[0],
      url.pathname
    ).toContain('href="' + new URL(next, url.origin).pathname + '"')
  }
  expect(links.length, url.pathname).toBeLessThanOrEqual(96)
  expect(links, url.pathname).toStrictEqual(
    schema.mainEntity.itemListElement.map((item) => item.url)
  )
  if (url.pathname === '/resources' || url.pathname.startsWith('/resources/page/')) {
    for (const item of schema.mainEntity.itemListElement) {
      expect(!listed.has(item.url), item.url).toBeTruthy()
      listed.add(item.url)
    }
  }
}
const pages = [...urls, ...Array.from(aliases.keys(), (link) => new URL(link))]
let nextPage = 0
let completed = 0
await Promise.all(
  Array.from({ length: Math.min(concurrency, pages.length) }, async () => {
    while (nextPage < pages.length) {
      await checkPage(pages[nextPage++])
      if (++completed % 1000 === 0) console.log('Checked', completed, 'of', pages.length, 'pages')
    }
  })
)
async function checkPicks(path: string, resources: Set<string>) {
  const html = await get(path)
  const picks: (string | undefined)[] = []
  let foundSpotlight = false
  let sponsorBeforeSpotlight = false
  new HTMLRewriter()
    .on('a.sponsor-card[href="/sponsor#resources-spot"]', {
      element() {
        sponsorBeforeSpotlight ||= !foundSpotlight
      }
    })
    .on('.spotlight', {
      element() {
        foundSpotlight = true
      }
    })
    .on('.spotlight a.pick-link', {
      element(link) {
        picks.push(details.get(urls[0].origin + link.getAttribute('href')))
      }
    })
    .transform(html)
  if (picks.length) expect(sponsorBeforeSpotlight, path).toBeTruthy()
  expect(picks.length <= 5, path).toBeTruthy()
  for (const pick of picks)
    expect(pick && resources.has(pick), path + ' contains unrelated pick ' + pick).toBeTruthy()
  expect(new Set(picks.map((pick) => host(pick!))).size, path).toBe(picks.length)
  return picks.length
}
const home = await get('/')
const footerLinks = new Set<string>()
const sidebarLinks = new Set<string>()
let hasToolbox = false
let hasSuggestion = false
let hasGitHubShortcut = false
new HTMLRewriter()
  .on('header a[href]', {
    element(link) {
      if (link.getAttribute('href')?.includes('template=resource.yml')) hasSuggestion = true
    }
  })
  .on('header a[aria-label="GitHub repository"]', {
    element() {
      hasGitHubShortcut = true
    }
  })
  .on('footer#archive-footer[tabindex="-1"] a[href]', {
    element(link) {
      footerLinks.add(link.getAttribute('href')!)
    }
  })
  .on('footer nav[aria-labelledby="footer-project"] a[href="/tools"]', {
    element() {
      hasToolbox = true
    }
  })
  .on('aside a[href]', {
    element(link) {
      sidebarLinks.add(link.getAttribute('href')!)
    }
  })
  .transform(home)
expect([...sidebarLinks].slice(0, 3)).toEqual(['/', '/resources', '/rss'])
expect(hasSuggestion, 'Missing navigation suggestion link').toBeTruthy()
expect(hasGitHubShortcut, 'Unexpected navigation GitHub link').toBeFalse()
expect(
  footerLinks.has(
    'https://github.com/sametcn99/computer-science-resources/blob/main/docs/catalog-analytics.md'
  )
).toBeTruthy()
for (const category of categories)
  expect(footerLinks.has('/resources/' + category.id), category.id).toBeTruthy()
expect(footerLinks.has('/analytics')).toBeTrue()
expect(footerLinks.has('/notices')).toBeTrue()
const oldNotices = await fetch(new URL('/start-engines/notices.txt', base), { redirect: 'manual' })
expect(oldNotices.status).toBe(308)
expect(new URL(oldNotices.headers.get('location')!, base).pathname).toBe('/notices')
expect(await get('/notices/csbuddy')).toContain('GNU AFFERO GENERAL PUBLIC LICENSE')
expect(hasToolbox).toBe(enabled('tools'))
for (const href of [
  'https://www.google.com/preferences/favorites?q=csbuddy.dev',
  'https://search.brave.com/search?q=csbuddy.dev',
  'https://kagi.com/settings/user_ranked'
]) {
  expect(footerLinks.has(href), href).toBe(urls[0].origin === 'https://csbuddy.dev')
}
expect(paths.has('/analytics')).toBeTrue()
for (const href of footerLinks) {
  if (!href.startsWith('/')) continue
  if (href === '/sitemap.xml' || href === '/llms.txt') await get(href)
  else if (href === '/tools') {
    expect(await get(href)).toContain('Developer toolbox')
    expect(sitemapUrls.has(new URL(href, urls[0]).href)).toBeFalse()
  } else expect(sitemapUrls.has(new URL(href, urls[0]).href), href).toBeTruthy()
}
const expected = new Set<string>()
await get('/resources/')
for (const category of categories) {
  const path = '/resources/' + category.id + '/'
  const categoryResources = new Set(
    category.subcategories.flatMap((t) => t.resources.map((r) => r.url))
  )
  await checkPicks(path, categoryResources)
  for (const topic of category.subcategories) {
    expect(
      sidebarLinks.has(category.subcategories.length === 1 ? path.slice(0, -1) : path + topic.id),
      'Missing sidebar link for ' + topic.id
    ).toBeTruthy()
    for (const r of topic.resources) expected.add(r.url)
    await checkPicks(path + topic.id, new Set(topic.resources.map((r) => r.url)))
    for (const price of ['free', 'freemium', 'paid']) {
      const matching = new Set(
        topic.resources.filter((row) => row.price === price).map((row) => row.url)
      )
      const pricePath = path + topic.id + '/' + price
      if (!matching.size) {
        expect((await fetch(new URL(pricePath, base))).status, pricePath).toBe(404)
        continue
      }
      const count = await checkPicks(pricePath, matching)
      if (category.id === 'interactive' && topic.id === 'coding-exercises')
        expect(count, 'Price-filtered topics include popular picks').toBeGreaterThan(0)
    }
  }
}
expect((await checkPicks('/resources', expected)) > 0, 'Missing popular picks').toBeTruthy()
const distance = new Map([['/', 0]])
for (const [path, depth] of distance) {
  for (const link of graph.get(path) ?? []) {
    if (!distance.has(link) && graph.has(link)) distance.set(link, depth + 1)
  }
}
const depths = urls
  .filter((url) => url.pathname.startsWith('/resource/'))
  .map((url) => distance.get(url.pathname) ?? Infinity)
console.log('Largest decoded HTML document', largest, maxBytes, 'bytes')
for (const url of urls)
  if (/^\/resources?\//.test(url.pathname))
    expect(distance.has(url.pathname), url.pathname).toBeTrue()
expect(Math.max(...depths)).toBeLessThanOrEqual(10)
expect(depths.every(Number.isFinite)).toBeTrue()
console.log(
  'Detail links more than ten clicks away:',
  depths.filter((depth) => depth > 10).length,
  'Maximum depth:',
  Math.max(...depths)
)
expect(listed).toStrictEqual(new Set(details.keys()))
expect(details.size).toBe(expected.size)
expect(new Set(details.values())).toStrictEqual(expected)
for (const [page, links] of related) {
  const hosts = [page, ...links].map((link) => host(details.get(link)!))
  expect(new Set(hosts).size, page).toBe(hosts.length)
}
for (const path of [
  '/resource/nonexistent-for-test',
  '/docs/missing-for-test',
  '/resources/unknown-category-for-test',
  '/missing-for-test'
]) {
  const response = await fetch(new URL(path, base))
  expect(response.status, path).toBe(404)
  const html = await response.text()
  expect(html, path).toContain('Page not found')
  expect(html, path).toContain('content="noindex"')
}
const legacySaved = await fetch(new URL('/saved?q=sql&price=free', base), { redirect: 'manual' })
expect(legacySaved.status).toBe(308)
const savedTarget = new URL(legacySaved.headers.get('location')!, base)
expect(savedTarget.pathname).toBe('/resources')
expect(savedTarget.searchParams.get('saved')).toBe('1')
expect(savedTarget.searchParams.get('q')).toBe('sql')
expect(savedTarget.searchParams.get('price')).toBe('free')
console.log(
  `Verified ${urls.length} sitemap pages, ${listed.size} unique links, popular picks and legacy routes.`
)

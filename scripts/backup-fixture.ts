import type { Library } from '../web/app/profile/backup'
const site = 'https://example.org/'
const url = site + 'course'
const article = site + 'article'
const at = Date.parse('2026-01-01T00:00:00Z')
export const library: Library = {
  settings: {
    queue: [],
    remember: true,
    recent: [{ url, name: 'Course', kind: 'resource', slug: 'course', at }],
    notes: { [url]: { name: 'Course', body: 'Başlangıç\nödevi ✅', at } },
    custom: [
      { url: site + 'mine', kind: 'link', name: 'My link', description: 'Personal link', at }
    ],
    compared: [
      {
        url,
        name: 'Course',
        kind: 'resource',
        slug: 'course',
        topic: 'Systems',
        price: 'free',
        labels: ['Practice', 'Browser'],
        checked: '2026-01-01'
      }
    ],
    items: { [url]: { url, name: 'Course', kind: 'resource', slug: 'course' } },
    snoozed: { [site + 'other']: at },
    bylines: ['Şirin · ' + site],
    quietBylines: ['Alex · ' + site],
    words: ['reklam', 'sponsor'],
    follows: [site],
    muted: [site + 'other'],
    domains: ['other.example.org'],
    hidden: [article],
    interests: ['Systems', 'Databases'],
    language: 'Turkish',
    duplicates: false,
    collections: [
      { name: 'Veri 🗂', urls: [url, site + '2'] },
      { name: 'Empty', urls: [] }
    ]
  },
  resources: [url, site + '2'],
  snapshots: {
    [url]: {
      at,
      catalog: 'catalog-id',
      row: {
        name: 'Course',
        url,
        addedAt: new Date(at).toISOString(),
        category: 'interactive',
        price: 'free',
        topic: 'Systems',
        subtopic: 'Testing',
        slug: 'course',
        canonicalSlug: 'example.org-course',
        exercise: 'Build a tool',
        description: 'A course',
        accessCheck: { status: 'reviewed', date: '2026-01-01' }
      }
    }
  },
  pins: [{ href: '/resources?q=sql&sort=newest', label: 'SQL' }],
  view: 'list',
  stacked: false,
  infinite: true,
  reader: {
    view: 'compact',
    infinite: true,
    readAt: { [article]: at },
    read: [article, site + 'read'],
    savedViews: [
      {
        id: '01234',
        name: 'Top posts',
        filters: {
          topics: ['Personal Blogs / Systems'],
          tab: 'Most Read',
          query: 'SQL',
          sources: [site],
          days: '7',
          window: '7d',
          oldest: false
        }
      }
    ],
    saved: [
      {
        title: 'Å, & “Türkçe”',
        summary: 'Example',
        url: article,
        source: { url: site, name: 'Blog', topic: 'Testing', subtopic: 'Storage' },
        published: null,
        author: 'Şirin',
        publisherUrl: site + 'permalink',
        articleId: 'article-123',
        expiresAt: at,
        tag: 'SQL',
        webOnly: false,
        discussion: { id: 1, url: site + 'comments', label: 'Comments', points: 2, comments: 3 },
        opens: 10,
        detailViews: 4,
        outboundOpens: 6,
        saves: 3,
        shares: 2
      }
    ]
  }
}

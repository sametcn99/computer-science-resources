import { all, sections } from '../catalog'
import { metadataFor, schemaPage } from '../seo'
import { pageSize, siteName } from '../shared'
import { posts, topics, updated } from './posts'
import Reader from './reader'
import './rss.css'

const title = 'RSS Feed | ' + siteName
const description =
  'Follow the latest computer science articles, engineering publications and research papers. Filter by source or topic and save posts for later.'
export const metadata = metadataFor({ path: '/rss', canonical: '/rss', title, description })
export default function Page() {
  const initial = posts.slice(0, pageSize)
  const schema = {
    ...schemaPage('/rss', '/rss', title, description, [
      { name: 'All resources', path: '/' },
      { name: 'RSS Feed', path: '/rss' }
    ]),
    '@type': 'CollectionPage',
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: initial.map((post, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: post.title,
        url: post.url
      }))
    }
  }
  return (
    <>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Escaped JSON-LD for structured data.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <Reader
        initial={initial}
        updated={updated}
        topics={topics}
        sections={sections}
        total={all.length}
        rssCount={posts.length}
      />
    </>
  )
}

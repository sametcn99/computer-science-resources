import { all, categories, sections } from '../catalog'
import { metadataFor, schemaPage } from '../seo'
import { siteName } from '../shared'
import { connection } from 'next/server'
import { current } from '../../../shared/rss/publication'
import Reader from './reader'
import './rss.css'

const topics = categories.find((c) => c.id === 'articles-research')!.topics.map((t) => t.name)
const title = 'RSS Feed | ' + siteName
const description =
  'Follow the latest computer science articles, engineering publications and research papers. Filter by source or topic and save posts for later.'
export const metadata = metadataFor({ path: '/rss', canonical: '/rss', title, description })
export default async function Page() {
  await connection()
  const { initial, updated, count, version } = await current()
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
        version={version}
        updated={updated}
        topics={topics}
        sections={sections}
        total={all.length}
        rssCount={count}
      />
    </>
  )
}

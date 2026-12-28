import { discordInvite } from '../../../shared/discord-bot'
import publications from '../../../data/catalog-settings/publications.json'
import { publisherCount, searchFeed } from './query'
import { platformTopics, topicLabel, type Post } from '../../../shared/rss/posts'
import { all, categories, sections } from '../catalog'
import { metadataFor, schemaPage } from '../seo'
import { publicChannel } from '../../../shared/telegram-channel'
import { siteName, origin } from '../shared'
import { connection } from 'next/server'
import { current } from '../../../shared/rss/publication'
import Reader from './reader'

const topics = categories
  .find((c) => c.id === publications.category)!
  .topics.flatMap((t) => [
    t.name,
    ...(t.subtopics ?? []).map((child) => topicLabel({ topic: t.name, subtopic: child.name }))
  ])
  .concat(platformTopics.map(({ name }) => name))
const title = 'Computer Science News and Engineering Blogs | ' + siteName + ' RSS'
const description =
  'Follow the latest computer science articles, engineering publications and research papers. Filter by source or topic and save posts for later.'
export const metadata = metadataFor({ path: '/rss', canonical: '/rss', title, description })
export default async function Page() {
  await connection()
  const { initial, updated, count, version } = await current()
  const sourceCount = publisherCount(version)
  const grouped =
    process.env.CSBUDDY_RSS_SEED === '0'
      ? undefined
      : searchFeed(new URLSearchParams({ version, stack: '1' }), undefined, true)
  const first: { rows: Post[]; next: number | null } | undefined = grouped?.ok
    ? await grouped.json()
    : undefined
  const seed =
    first && first.rows.length <= 96 && initial.every((post, i) => post.url === first.rows[i]?.url)
      ? { extra: first.rows.slice(initial.length), next: first.next }
      : undefined
  const schema = {
    ...schemaPage('/rss', '/rss', title, description, [
      { name: 'Home', path: '/' },
      { name: 'RSS Feed', path: '/rss' }
    ]),
    '@type': 'CollectionPage'
  }
  return (
    <Reader
      schema={schema}
      telegram={publicChannel(origin)}
      discord={discordInvite()}
      connections={
        process.env.WEBHOOK_SERVICE ? (process.env.CSBUDDY_DEMO === '1' ? 'demo' : 'enabled') : ''
      }
      initial={initial}
      seed={seed}
      sourceCount={sourceCount}
      version={version}
      updated={updated}
      topics={topics}
      sections={sections}
      total={all.length}
      rssCount={count}
    />
  )
}

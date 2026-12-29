import { existsSync } from 'node:fs'
import { openStore, publish } from '../rss/store'
import type { CatalogSource } from '../catalog'

// A local walkthrough for the five developer searches and cross-post grouping.
// Reserved domains and fictional publishers make the examples safe to share.
const publishers: CatalogSource[] = [
  {
    name: 'Index Notes',
    url: 'https://index.example/',
    topic: 'Personal Blogs',
    subtopic: 'Databases'
  },
  {
    name: 'Runtime Journal',
    url: 'https://runtime.example/',
    topic: 'Personal Blogs',
    subtopic: 'Systems'
  },
  { name: 'Packet Lab', url: 'https://packet.example/', topic: 'Engineering Publications' }
]
const feature = 'Implementing a transactional outbox in TypeScript'
const excerpt =
  'We replayed a batch of database events through a small message broker and recorded how duplicate delivery changed the observed results.'
const articles: [number, number, string][] = [
  [0, 0.01, 'PostgreSQL indexing benchmark on a large event table'],
  [1, 0.03, 'Go memory leak postmortem in a background worker'],
  [0, 0.1, feature],
  [2, 0.2, 'Comparing Redis distributed locks under contention'],
  [1, 0.3, 'Docker networking explained with network namespaces'],
  [0, 0.6, 'PostgreSQL indexing tutorial for small tables'],
  [1, 1.2, 'Following a request through the Go scheduler'],
  [2, 1.4, 'Docker networking across a multi-host cluster'],
  [0, 2.3, 'Why a queue needs an idempotency key'],
  [0, 3.2, 'Observing long transactions with PostgreSQL'],
  [2, 4.4, feature],
  [1, 5.2, 'Tracing memory growth in a Go service'],
  [0, 7.1, 'A lock-free index for append-only data'],
  [0, 7.3, 'Checking replication lag with SQL'],
  [1, 8.3, 'Reading a heap profile from a worker'],
  [2, 10.1, 'Walking through the TCP handshake'],
  [0, 13.8, 'Testing a database migration with two writers'],
  [0, 17.3, 'How a B-tree splits a page'],
  [0, 19.2, 'A reusable connection pool in TypeScript'],
  [0, 24.8, 'Comparing two cache invalidation strategies'],
  [1, 26.1, 'Building a small telemetry collector in Rust']
]

export function discoveryFixture(root: string, now = Date.now()) {
  if (!root || existsSync(root + '/csbuddy.sqlite'))
    throw Error('Choose an unused fixture directory')
  const db = openStore(root, publishers, now)
  try {
    for (const [i, source] of publishers.entries()) {
      const feed = source.url + 'feed.xml'
      const rows = articles.flatMap(([publisher, age, title], index) =>
        i === publisher
          ? [
              {
                url: source.url + 'posts/' + (index + 1),
                title,
                summary: title === feature ? excerpt : 'Local example for the CSBuddy reader.',
                author:
                  title === feature || i === 0
                    ? 'Alex Finch'
                    : i === 1
                      ? 'Robin Dale'
                      : 'Casey Reed',
                published: new Date(now - age * 86400000).toISOString()
              }
            ]
          : []
      )
      db.run('INSERT INTO feeds(url,posts,due,checked,success) VALUES(?,?,?,?,?)', [
        feed,
        JSON.stringify(rows),
        now,
        now,
        now
      ])
      db.run('UPDATE sources SET feed=? WHERE url=?', [feed, source.url])
    }
    publish(db, now)
  } finally {
    db.close()
  }
}

if (import.meta.main) {
  if (!Bun.env.CSBUDDY_STORAGE) throw Error('Set CSBUDDY_STORAGE to an unused test directory')
  discoveryFixture(Bun.env.CSBUDDY_STORAGE)
}

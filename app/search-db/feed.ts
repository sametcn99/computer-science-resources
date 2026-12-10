import type { Post } from '../rss/posts'
import { normalize } from '../search'
import { database, schema } from './common'

export function buildFeed(posts: Post[], path?: string) {
  const db = database(path)
  db.run(
    schema +
      `
    CREATE TABLE items(id INTEGER PRIMARY KEY,url TEXT,source TEXT,topic TEXT,oldest INTEGER,payload TEXT);
    CREATE TABLE sources(url TEXT PRIMARY KEY,name TEXT);
  `
  )
  const oldest = posts.toSorted((a, b) =>
    (a.published ?? '9999').localeCompare(b.published ?? '9999')
  )
  const order = new Map(oldest.map((post, index) => [post, index + 1]))
  db.transaction(() => {
    for (const [index, post] of posts.entries()) {
      const { source, title, summary, url } = post
      db.query('INSERT INTO items VALUES(?,?,?,?,?,?)').run(
        index + 1,
        url,
        source.url,
        source.topic,
        order.get(post)!,
        JSON.stringify(post)
      )
      db.query('INSERT OR IGNORE INTO sources VALUES(?,?)').run(source.url, source.name)
      db.query('INSERT INTO terms(rowid,title,subject,body,compact) VALUES(?,?,?,?,?)').run(
        index + 1,
        normalize(title),
        normalize(source.name + ' ' + source.topic),
        normalize(summary),
        ''
      )
    }
    db.run(`CREATE UNIQUE INDEX by_oldest ON items(oldest);
    CREATE INDEX by_source ON items(source);
    CREATE INDEX by_topic ON items(topic);
    INSERT INTO terms(terms) VALUES('optimize');`)
  })()
  return db
}

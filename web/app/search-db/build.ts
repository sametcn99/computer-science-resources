import { indexDiscovery, discoverySchema } from '../../../shared/discovery-index'
import { resourceEvidence } from '../../../shared/discovery'
import { facets } from '../../../shared/catalog-facets'
import { pages, sections, summaries, searchTitles } from '../../../shared/catalog'
import { ftsSchema, normalize } from '../../../shared/search'
import type { Entry } from '../shared'
import { database } from './common'

export function buildCatalog(
  path?: string,
  collections: Iterable<{
    page: number
    collection: { base: string; rows: Entry[] }
  }> = pages.values(),
  labels = new Map(sections.map((s) => [s.id, s.name]))
) {
  const db = database(path)
  db.run(
    ftsSchema +
      `
    CREATE TABLE items(id INTEGER PRIMARY KEY,url TEXT,price TEXT,compact TEXT,nameOrder INTEGER,payload TEXT);
    CREATE TABLE item_tags(tag TEXT,id INTEGER,PRIMARY KEY(tag,id)) WITHOUT ROWID;
    CREATE INDEX items_by_url ON items(url);
    CREATE TABLE membership(base TEXT,id INTEGER,position INTEGER,PRIMARY KEY(base,id)) WITHOUT ROWID;
    CREATE INDEX by_position ON membership(base,position);
    CREATE TABLE collections(base TEXT PRIMARY KEY,total INTEGER);
  `
  )
  db.run(discoverySchema('items'))
  const ids = new Map<Entry, number>()
  const names = new Intl.Collator('en')
  db.transaction(() => {
    for (const {
      page,
      collection: { base, rows }
    } of collections) {
      if (page !== 1) continue
      db.query('INSERT INTO collections VALUES(?,?)').run(base, rows.length)
      for (const [position, row] of rows.entries()) {
        if (!ids.has(row)) ids.set(row, ids.size + 1)
        db.query('INSERT INTO membership VALUES(?,?,?)').run(base, ids.get(row)!, position)
      }
    }
    const sorted = [...ids.keys()].sort((a, b) => names.compare(a.name, b.name))
    let order = 0
    for (const [i, row] of sorted.entries()) {
      if (i && names.compare(row.name, sorted[i - 1].name)) order++
      const id = ids.get(row)!
      const tags = facets(row, summaries.get(row.url))
      for (const tag of tags) db.query('INSERT INTO item_tags VALUES(?,?)').run(tag, id)
      const name = normalize(row.name)
      const compact = name.replaceAll(' ', '')
      db.query('INSERT INTO items VALUES(?,?,?,?,?,?)').run(
        id,
        row.url,
        row.price,
        compact,
        order,
        JSON.stringify({ ...row, labels: tags })
      )
      indexDiscovery(db, id, resourceEvidence(row, summaries.get(row.url)), Date.parse(row.addedAt))
      db.query('INSERT INTO terms(rowid,title,subject,body,compact) VALUES(?,?,?,?,?)').run(
        id,
        name,
        normalize(
          [
            row.topic,
            row.subtopic,
            row.category,
            labels.get(row.category),
            searchTitles.get(row.url)
          ].join(' ')
        ),
        normalize(
          [
            row.description,
            summaries.get(row.url),
            row.url.replace(/^https?:\/\/(www\.)?/, '')
          ].join(' ')
        ),
        compact
      )
    }
    db.run("INSERT INTO terms(terms) VALUES('optimize')")
  })()
  return db
}

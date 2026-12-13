import { expect } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { initial, sample } from '../shared/connections'

const root = mkdtempSync(tmpdir() + '/csbuddy-load-')
Bun.env.CSBUDDY_STORAGE = root
delete Bun.env.CONFIG_KEY_FILE
Bun.env.CSBUDDY_EPHEMERAL = '1'
Bun.env.WEBHOOK_STORAGE = root + '/subscriptions'
const { fixture } = await import('../worker/tests/rss-fixture')
const rss = await fixture(root, Date.now())
// Match the retention window even when the shared example has aged out.
const published = new Date().toISOString()
const { db, encrypt, activate, ingest } = await import('./store')
try {
  const insert = db.query("INSERT INTO connections(id,config,status) VALUES(?,?,'pending')")
  for (const size of [100, 1000, 10000]) {
    db.transaction(() => {
      db.run('DELETE FROM connections')
      for (let n = 0; n < size; n++) {
        const id = String(n)
        const config = { ...initial, topics: ['Topic ' + (n % 100)], include: 'SQLite' }
        insert.run(id, encrypt(id, config))
        activate(id, config)
      }
    })()
    const idle = performance.now()
    for (let i = 0; i < 100; i++) expect(ingest().inspected).toBe(0)
    const idleMs = (performance.now() - idle) / 100
    rss.transaction(() => {
      for (let i = 0; i < 100; i++) {
        const article = {
          ...sample,
          published,
          url: sample.url + '/' + size + '/' + i,
          source: { ...sample.source, topic: 'Topic ' + i }
        }
        rss.run('INSERT INTO rss_events(url,payload,discovered) VALUES(?,?,?)', [
          article.url,
          JSON.stringify(article),
          Date.now()
        ])
      }
    })()
    const start = performance.now()
    let inspected = 0
    while (true) {
      const batch = ingest()
      inspected += batch.inspected
      if (!batch.backlog) break
    }
    const elapsed = performance.now() - start
    expect(inspected).toBe(size)
    expect(db.query('SELECT count(*) n FROM items').get()).toEqual({ n: size })
    // All subscriptions are candidates for a single article, spanning several cursor transactions.
    db.transaction(() => {
      const config = { ...initial, include: 'SQLite' }
      for (let n = 0; n < size; n++) {
        db.run('UPDATE connections SET config=? WHERE id=?', [
          encrypt(String(n), config),
          String(n)
        ])
        activate(String(n), config)
      }
    })()
    const allPost = {
      ...sample,
      published,
      url: sample.url + '/all/' + size,
      source: { ...sample.source, topic: 'Topic 0' }
    }
    rss.run('INSERT INTO rss_events(url,payload,discovered) VALUES(?,?,?)', [
      allPost.url,
      JSON.stringify(allPost),
      Date.now()
    ])
    const burstStart = performance.now()
    let burst = 0
    while (true) {
      const batch = ingest()
      burst += batch.inspected
      if (!batch.backlog) break
    }
    expect(burst).toBe(size)
    expect(db.query('SELECT count(*) n FROM items').get()).toEqual({ n: size * 2 })
    console.log({
      wideScanMs: +(performance.now() - burstStart).toFixed(1),
      connections: size,
      articles: 100,
      inspected,
      idleMs: +idleMs.toFixed(3),
      matchAndPersistMs: +elapsed.toFixed(1)
    })
  }
} finally {
  db.close()
  rss.close()
  rmSync(root, { recursive: true, force: true })
}

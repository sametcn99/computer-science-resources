import { expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { current } from '../../shared/rss/publication'
import { openStore, publish, retention } from '../../worker/rss/store'
import { message } from '../message'
import { store } from '../store'

test('baseline is silent, later resources reach RSS and Telegram once and expire', () => {
  const root = mkdtempSync(tmpdir() + '/csbuddy-additions-')
  const start = Date.parse('2026-05-17T00:00:00Z')
  const queue = store(':memory:', '@fixture', () => start + 120000)
  const existing = {
    url: 'https://old.example/',
    slug: 'old.example',
    name: 'Existing',
    description: 'Older resource',
    topic: 'Courses',
    addedAt: '2026-05-16T12:00:00Z'
  }
  const fresh = {
    ...existing,
    url: 'https://new.example/',
    slug: 'new.example',
    name: 'New course',
    addedAt: '2026-05-17T00:01:00Z'
  }
  const historical = { ...existing, url: 'https://restored.example/', slug: 'restored.example' }
  const sources = [existing]
  let db = openStore(root, sources, start, sources)
  try {
    expect(current(db).count).toBe(0)
    queue.ingest(db)
    expect(queue.next()).toBeNull()
    db.close()
    const batch = [{ ...existing, addedAt: fresh.addedAt }, fresh, historical]
    db = openStore(root, sources, start + 120000, batch)
    const publication = current(db)
    expect(publication.count).toBe(1)
    const post = publication.initial[0]
    expect(post.kind).toBe('resource')
    expect(post.published).toBe('2026-05-17T00:01:00.000Z')
    expect(new URL(post.url).pathname).toBe('/resource/new.example')
    expect(post.source.name).toBe('CSBuddy')
    expect(db.query("SELECT count(*) FROM terms WHERE terms MATCH 'course'").values()).toEqual([
      [1]
    ])
    queue.ingest(db)
    const event = queue.next()!
    expect(JSON.parse(event.payload)).toEqual(post)
    const body = message(post, { silent: true, previews: false })
    expect(body.text).toContain('#NewResource')
    expect(body.reply_markup.inline_keyboard[0][0]).toMatchObject({
      url: post.url,
      text: 'View resource'
    })
    queue.finish(event.id, 12)
    db.close()
    db = openStore(root, sources, start + 180000, batch)
    expect(current(db).version).toBe(publication.version)
    expect(db.query('SELECT count(*) FROM rss_events').values()).toEqual([[1]])
    queue.ingest(db)
    expect(queue.next()).toBeNull()
    publish(db, start + retention + 180000)
    expect(current(db).count).toBe(0)
    db.close()
    db = openStore(root, sources, start + retention + 240000, batch)
    expect(current(db).count).toBe(0)
    expect(db.query('SELECT count(*) FROM rss_events').values()).toEqual([[0]])
    expect(db.query('SELECT count(*) FROM resource_history').values()).toEqual([[3]])
  } finally {
    db.close()
    queue.db.close()
    rmSync(root, { recursive: true, force: true })
  }
})

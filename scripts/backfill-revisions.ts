import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { $ } from 'bun'
import { legacyDates, legacyCommit } from '../worker/legacy-dates'
import { catalogRevisions, syncRevisions } from '../worker/page-revisions'
import { startingArticles } from '../shared/reading'
import { openRuntime } from '../worker/runtime'

// Reconstruct the last editorial state of each day before the SQLite cutover.
// Read only catalog JSON from Git. Never run code from historical commits.
const baseline = 'c570017ecee79102cb77e47a3ef69a6dc67c8045'
const log = await $`git log --first-parent --format=%H,%ct ${baseline} -- data/resources`.text()
const daily = new Map<string, string>()
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' })
for (const line of log.trim().split('\n')) {
  const [commit, time] = line.split(',')
  const date = day.format(Number(time) * 1000)
  if (!daily.has(date)) daily.set(date, commit)
}
const current = await catalogRevisions()
const dates = legacyDates(
  (await $`git show ${legacyCommit + ':data/page-updates.json'}`.quiet()).stdout,
  current
)
console.log('Matched', dates.size, 'legacy sitemap records.')
const remaining = new Map(current)
const { all } = await import('../shared/catalog')
for (const row of all)
  if (startingArticles(row.url).length) remaining.delete('/resource/' + row.slug)
for (const path of dates.keys()) remaining.delete(path)
for (const [date, commit] of daily) {
  const dir = mkdtempSync(tmpdir() + '/csbuddy-history-')
  try {
    await $`git archive ${commit} data/resources | tar -x -C ${dir}`
    // Exercises lived outside the resource rows on the last day of the old catalog.
    if (commit === daily.values().next().value) {
      const tasks = await $`git show ${baseline + ':data/practice-tasks.json'}`.json()
      await Bun.write(dir + '/exercises', JSON.stringify(tasks))
    }
    const script = `
      import {all,pages,summaries,searchTitles,detailMetadata} from './shared/catalog'
      import {revisions} from './shared/page-revisions'
      const file=Bun.file(process.env.CSBUDDY_RESOURCE_ROOT+'/../../exercises')
      if(await file.exists()){
        const tasks=await file.json()
        for(const row of all) row.exercise=tasks[row.url]
      }
      // Historical JSON cannot prove when a current guide or reading list was added.
      const hashes = revisions(all,pages,summaries,searchTitles,detailMetadata)
      for(const [path,entry] of pages)
        if(entry.page===1 && entry.collection.guide) hashes.delete(path)
      console.log(JSON.stringify([...hashes]))
    `
    const rows = await $`CSBUDDY_RESOURCE_ROOT=${dir + '/data/resources'} bun -e ${script}`.json()
    const previous = new Map<string, string>(rows)
    for (const [path, hash] of remaining) {
      if (previous.get(path) !== hash) remaining.delete(path)
      else dates.set(path, Date.parse(date))
    }
  } finally {
    rmSync(dir, { recursive: true })
  }
}
const db = openRuntime()
try {
  if (!db.query('SELECT 1 FROM page_revisions LIMIT 1').get()) syncRevisions(db, current)
  const update = db.query(
    'UPDATE page_revisions SET updated_at=? WHERE path=? AND content_hash=? AND updated_at IS NULL'
  )
  const count = db
    .transaction(() => {
      let changed = 0
      for (const [path, time] of dates)
        changed += update.run(time, path, current.get(path)!).changes
      return changed
    })
    .immediate()
  console.log('Backfilled', count, 'dates from Git without replacing known dates.')
} finally {
  db.close()
}

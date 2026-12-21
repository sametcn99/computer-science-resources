import { chromium, type Page } from 'playwright'
import { expect } from 'bun:test'
import { depths, times, validId } from '../web/app/metrics/schema'
import moves from '../data/resource-moves.json'
import { reportLinks } from '../web/app/issue-links'
import { library } from './backup-fixture'
import { contents, revision, type Library } from '../web/app/profile/backup'

const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const browser = await chromium.launch()
const errors: string[] = []
const requests: string[] = []
const url = '/profile#transfer'
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).first()
function anonymous(body: string | null) {
  try {
    const { v, eventId, event, ...fields } = JSON.parse(body ?? '')
    if (v !== '1' || typeof eventId !== 'string' || !validId(eventId)) return false
    const keys = Object.keys(fields).sort().join(',')
    if (event === 'page_view')
      return (
        keys === 'campaign,mode,path,source' &&
        fields.path === '/profile' &&
        fields.campaign === '' &&
        ['document', 'spa'].includes(fields.mode) &&
        ['Direct / unknown', 'Internal'].includes(fields.source)
      )
    if (event === 'engagement')
      return (
        keys === 'depth,duration' &&
        depths.includes(fields.depth) &&
        times.includes(fields.duration)
      )
    return !keys && ['profile_import', 'profile_export', 'opml_export'].includes(event)
  } catch {
    return false
  }
}
async function open() {
  const p = await browser.newPage({ baseURL, viewport: { width: 1240, height: 900 } })
  p.setDefaultTimeout(7000)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('**/*', (route) => {
    const req = route.request()
    if (
      req.method() === 'POST' &&
      req.url() === new URL('/api/metrics', baseURL).href &&
      anonymous(req.postData())
    )
      return route.continue()
    if (req.method() !== 'GET' || req.url().includes('example.org'))
      requests.push(req.method() + ' ' + new URL(req.url()).pathname)
    return new URL(req.url()).origin === new URL(baseURL).origin ? route.continue() : route.abort()
  })
  await p.goto(url)
  await btn(p, 'Export library').waitFor()
  return p
}
async function seed(p: Page, data: Library) {
  await p.evaluate(({ settings, reader, resources, ...rest }) => {
    localStorage.setItem('csbuddy-profile-v1', JSON.stringify(settings))
    localStorage.setItem(
      'cs-resources',
      JSON.stringify({ state: { saved: resources, ...rest }, version: 2 })
    )
    localStorage.setItem('cs-resources-rss', JSON.stringify({ state: reader, version: 0 }))
    localStorage.setItem('csbuddy.connections.v1', JSON.stringify({ test: 'excluded-placeholder' }))
    localStorage.setItem('other-app', 'excluded-placeholder')
  }, data)
  await p.reload()
  await btn(p, 'Export library').waitFor()
}
const stored = (p: Page) =>
  p.evaluate(() => {
    const { saved, ...rest } = JSON.parse(localStorage.getItem('cs-resources')!).state
    return {
      settings: JSON.parse(localStorage.getItem('csbuddy-profile-v1')!),
      reader: JSON.parse(localStorage.getItem('cs-resources-rss')!).state,
      resources: saved,
      ...rest
    }
  })
async function take(p: Page, button = 'Export library') {
  const download = p.waitForEvent('download')
  await btn(p, button).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^csbuddy-library-v4-.*\.json$/)
  const raw = await Bun.file(await file.path()).text()
  expect(raw).not.toContain('excluded-placeholder')
  return JSON.parse(raw)
}
async function select(p: Page, data: unknown) {
  await p.locator('.portable input[type=file]').setInputFiles({
    name: 'restore.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data))
  })
}
const message = (p: Page, part: string) =>
  p.locator('.portable [role=status]').filter({ hasText: part }).waitFor()
async function confirm(p: Page) {
  await btn(p, 'Confirm import').click()
  await message(p, 'Import complete.')
}

try {
  // Check hydration at the latest store version and import with a valid checksum.
  {
    const moved = await open()
    const { previous, current, toSlug } = moves[0]
    const legacy = JSON.parse(JSON.stringify(library).replaceAll(library.resources[0], previous))
    await seed(moved, legacy)
    expect(await moved.getByRole('link', { name: /Report a backup/ }).getAttribute('href')).toBe(
      reportLinks.backup
    )
    const normalized = contents(await take(moved))
    expect(normalized.resources[0]).toBe(current)
    expect(normalized.settings.collections[0].urls[0]).toBe(current)
    expect(normalized.settings.notes[current]).toEqual(legacy.settings.notes[previous])
    expect(normalized.snapshots[current].row.slug).toBe(toSlug)
    await select(moved, revision(legacy))
    await confirm(moved)
    expect(await stored(moved)).toEqual(normalized)
    await moved.close()
  }
  const source = await open()
  await seed(source, library)
  const file = await take(source)
  expect(file).toEqual(revision(library, file.exportedAt))
  await message(source, 'Backup created.')
  // A damaged local version must not be offered as a healthy download.
  await source.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('csbuddy-library')
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          const db = req.result
          const tx = db.transaction('versions', 'readwrite')
          const versions = tx.objectStore('versions')
          const get = versions.get(1)
          get.onsuccess = () => {
            const copy = get.result
            copy.file.checksum = '0'.repeat(64)
            versions.put(copy)
          }
          tx.onabort = () => reject(tx.error)
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
        }
      })
  )
  await source.reload()
  const downloads: string[] = []
  source.on('download', (d) => downloads.push(d.suggestedFilename()))
  await btn(source, 'Download version 1').click()
  await message(source, 'Checksum mismatch')
  await btn(source, 'Restore').click()
  await message(source, 'Checksum mismatch')
  expect(downloads).toEqual([])
  expect(await btn(source, 'Confirm import').count()).toBe(0)
  expect(await stored(source)).toEqual(library)
  await source.close()
  for (const key of ['csbuddy-profile-v1', 'cs-resources', 'cs-resources-rss']) {
    const page = await open()
    await seed(page, library)
    await btn(page, 'Save version').click()
    await message(page, 'Version saved')
    for (const damaged of ['{', JSON.stringify({ version: 0, state: { saved: 'not a list' } })]) {
      await page.evaluate(({ key, damaged }) => localStorage.setItem(key, damaged), {
        key,
        damaged
      })
      await page.reload()
      await btn(page, 'Restore').waitFor()
      const snapshot = () =>
        page.evaluate(() =>
          JSON.stringify(
            Object.fromEntries(
              Object.entries(localStorage).filter(([k]) =>
                ['csbuddy-profile-v1', 'cs-resources', 'cs-resources-rss'].includes(k)
              )
            )
          )
        )
      const before = await snapshot()
      await select(page, { ...file, checksum: '0'.repeat(64) })
      await message(page, 'Checksum mismatch')
      await select(page, { version: 1, resources: [], posts: [] })
      await message(page, 'Recovery requires')
      if (damaged === '{') await select(page, file)
      else await btn(page, 'Restore').click()
      await btn(page, 'Confirm recovery').waitFor()
      await btn(page, 'Cancel').click()
      expect(await snapshot()).toBe(before)
      if (damaged === '{') await select(page, file)
      else await btn(page, 'Restore').click()
      const pending = page.waitForEvent('download')
      await btn(page, 'Download damaged records').click()
      const raw = await Bun.file(await (await pending).path()).json()
      expect(raw.raw[key]).toBe(damaged)
      expect(Object.keys(raw.raw).sort()).toEqual([
        'cs-resources',
        'cs-resources-rss',
        'csbuddy-discover-v1',
        'csbuddy-profile-v1'
      ])
      await btn(page, 'Confirm recovery').click()
      await message(page, 'Import complete.')
      await page.reload()
      await page
        .getByText(/Before import .* Damaged records/)
        .first()
        .waitFor()
      expect(await stored(page)).toEqual(library)
    }
    await page.close()
  }
  const dest = await open()
  const start: Library = {
    ...library,
    settings: { ...library.settings, language: 'English', collections: [], follows: [] },
    resources: [],
    pins: [],
    snapshots: {},
    reader: { ...library.reader, read: [], readAt: {}, saved: [], view: 'list' }
  }
  await seed(dest, start)
  for (const [value, warning] of [
    [{ ...file, version: 99 }, 'Unsupported backup version'],
    [{ ...file, view: 'grid' }, 'Checksum mismatch'],
    [{ ...file, settings: {} }, 'Invalid file']
  ] as const) {
    await select(dest, value)
    await message(dest, warning)
    expect(await btn(dest, 'Confirm import').count()).toBe(0)
    expect(await stored(dest)).toEqual(start)
  }
  await select(dest, file)
  await btn(dest, 'Cancel').click()
  expect(await stored(dest)).toEqual(start)
  expect(await btn(dest, 'Restore').count()).toBe(0)

  // A concurrent settings change must invalidate the preview.
  await select(dest, file)
  await btn(dest, 'Confirm import').waitFor()
  await dest.evaluate(() => {
    const key = 'csbuddy-profile-v1'
    const val = JSON.parse(localStorage.getItem(key)!)
    localStorage.setItem(key, JSON.stringify({ ...val, language: 'French' }))
    window.dispatchEvent(new StorageEvent('storage', { key }))
  })
  await btn(dest, 'Confirm import').click()
  await message(dest, 'changed since preview')
  expect((await stored(dest)).settings.language).toBe('French')
  await seed(dest, start)

  // The last store fails after earlier writes. Verify persisted and in-memory data.
  await dest.evaluate(() => {
    const set = Storage.prototype.setItem
    let n = 0
    Storage.prototype.setItem = function (k, v) {
      if (['cs-resources', 'cs-resources-rss', 'csbuddy-profile-v1'].includes(k) && ++n === 3)
        throw new DOMException('full', 'QuotaExceededError')
      return set.call(this, k, v)
    }
  })
  await select(dest, file)
  await btn(dest, 'Confirm import').click()
  await message(dest, 'unchanged')
  expect(await stored(dest)).toEqual(start)
  expect(contents(await take(dest))).toEqual(start)
  await message(dest, 'Backup created.')
  await select(dest, file)
  await confirm(dest)
  expect(await stored(dest)).toEqual(library)
  expect(await dest.evaluate(() => localStorage.getItem('other-app'))).toBe('excluded-placeholder')
  expect(
    await dest.evaluate(() => JSON.parse(localStorage.getItem('csbuddy.connections.v1')!).test)
  ).toBe('excluded-placeholder')
  await dest.reload()
  await btn(dest, 'Restore').waitFor()
  expect(contents(await take(dest, 'Download version 3'))).toEqual(start)
  expect(await stored(dest)).toEqual(library)
  await btn(dest, 'Restore').click()
  await confirm(dest)
  expect(await stored(dest)).toEqual(start)
  await btn(dest, 'Restore').click()
  await confirm(dest)
  expect(await stored(dest)).toEqual(library)
  expect(contents(await take(dest))).toEqual(library)
  await message(dest, 'Backup created.')
  await btn(dest, 'Save version').click()
  await message(dest, 'Version saved')
  await dest.reload()
  await btn(dest, 'Download version 7').waitFor()
  expect(await dest.getByRole('button', { name: 'Restore', exact: true }).count()).toBe(5)
  expect(await btn(dest, 'Download version 2').count()).toBe(0)
  await btn(dest, 'Delete version 7').click()
  await btn(dest, 'Confirm deletion').click()
  await message(dest, 'Version deleted')
  expect(await dest.getByRole('button', { name: 'Restore', exact: true }).count()).toBe(4)
  const {
    snapshots,
    reader: { readAt, ...reader },
    ...old
  } = library
  await select(dest, {
    ...old,
    settings: { ...old.settings, language: 'English', done: [] },
    version: 2,
    reader: { ...reader, read: undefined }
  })
  await confirm(dest)
  expect(await stored(dest)).toEqual({
    ...library,
    settings: { ...library.settings, language: 'English' }
  })
  const newUrl = 'https://new.example.org/'
  await select(dest, { version: 1, resources: [newUrl, newUrl], posts: [] })
  await confirm(dest)
  expect(await stored(dest)).toEqual({
    ...library,
    resources: [...library.resources, newUrl],
    settings: { ...library.settings, language: 'English' }
  })
  await dest.setViewportSize({ width: 320, height: 770 })
  expect(
    await dest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  ).toBeTrue()
  // Bookmark-only dialog and OPML must preserve every unrelated setting.
  const previous = await stored(dest)
  await btn(dest, 'Import & export').click()
  const mergedUrl = 'https://legacy.example.org/'
  await dest
    .getByRole('dialog')
    .locator('input[type=file]')
    .setInputFiles({
      name: 'bookmarks.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ version: 1, resources: [mergedUrl], posts: [] }))
    })
  await btn(dest, 'Merge').click()
  await dest.getByRole('dialog').waitFor({ state: 'detached' })
  const merged = { ...previous, resources: [...previous.resources, mergedUrl] }
  expect(await stored(dest)).toEqual(merged)
  const xml = async (text: string) =>
    dest.locator('.portable input[type=file]').setInputFiles({
      name: 'feeds.opml',
      mimeType: 'application/xml',
      buffer: Buffer.from(text)
    })
  await xml('<!DOCTYPE opml><opml/>')
  await message(dest, 'Invalid file')
  expect(await btn(dest, 'Confirm import').count()).toBe(0)
  await xml(
    '<opml><body><outline text="Nested"><outline xmlUrl="https://discord.com/blog/rss.xml"/><outline xmlUrl="https://discord.com/blog/rss.xml"/></outline><outline xmlUrl="https://unknown.example.org/feed"/></body></opml>'
  )
  await dest
    .getByText(/1 new subscriptions .*1 unsupported .*1 already followed or repeated/)
    .waitFor()
  await confirm(dest)
  expect(await stored(dest)).toEqual({
    ...merged,
    settings: {
      ...merged.settings,
      follows: [...merged.settings.follows, 'https://discord.com/blog/']
    }
  })

  const opmlDownload = dest.waitForEvent('download')
  await dest.getByRole('button', { name: /Export OPML/ }).click()
  const opmlFile = await opmlDownload
  expect(opmlFile.suggestedFilename()).toBe('csbuddy.opml')
  const xmlText = await Bun.file(await opmlFile.path()).text()
  expect(xmlText.match(/discord.com\/blog\/rss.xml/g)).toHaveLength(1)
  expect(xmlText).not.toContain('unknown.example.org')
  await xml(xmlText)
  await dest.getByText(/0 new subscriptions/).waitFor()
  await btn(dest, 'Cancel').click()
  // Browser policy can disable IndexedDB. Never replace data without a recovery point.
  const intact = await stored(dest)
  await dest.evaluate(() => {
    IDBFactory.prototype.open = () => {
      throw new Error('Storage unavailable')
    }
  })
  await select(dest, file)
  await btn(dest, 'Confirm import').click()
  await message(dest, 'Nothing was replaced')
  expect(await stored(dest)).toEqual(intact)
  expect(contents(await take(dest))).toEqual(intact)
  await message(dest, 'No local copy')
  expect(errors).toEqual([])
  expect(requests).toEqual([])
  console.log(
    'Verified full transfer across browser contexts, privacy, failure recovery, cancellation, version retention, rollback, v1 and v2.'
  )
} finally {
  await browser.close()
}

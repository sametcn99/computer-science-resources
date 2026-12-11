import { all, pages, summaries, searchTitles } from '../shared/catalog'
import { revisions } from '../shared/page-revisions'
import { origin } from '../web/app/shared'
import { mkdir } from 'node:fs/promises'
const current = Object.fromEntries(revisions(all, pages, summaries, searchTitles))
const root = '.performance/search'
await mkdir(root, { recursive: true })
const baseline = Bun.file(root + '/published.json')
const [action, ...selection] = Bun.argv.slice(2)
if (action === 'snapshot') {
  await Bun.write(baseline, JSON.stringify(current))
  console.log('Saved catalog snapshot for', Object.keys(current).length, 'paths.')
} else {
  if (!(await baseline.exists()))
    throw Error('Run seo:changes snapshot on the published revision first.')
  const prev: Record<string, string> = await baseline.json()
  const changes = Object.keys({ ...prev, ...current }).filter(
    (path) => prev[path] !== current[path]
  )
  if (action === 'dates') {
    const dates: Record<string, { date: string; hash: string }> =
      await Bun.file('data/page-updates.json').json()
    for (const path of changes) {
      if (!current[path]) delete dates[path]
      else if (dates[path]?.hash !== current[path])
        dates[path] = {
          date: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(
            new Date()
          ),
          hash: current[path]
        }
    }
    await Bun.write('data/page-updates.json', JSON.stringify(dates, null, 2) + '\n')
  } else if (action === 'submit') {
    const key = Bun.env.INDEXNOW_KEY
    if (!key || !/^[a-zA-Z0-9-]{8,128}$/.test(key)) throw Error('Missing or invalid INDEXNOW_KEY')
    const urlList = [...new Set(selection)].map((path) => {
      if (!changes.includes(path) || !/^\/resource\/[a-z0-9.-]+$/.test(path))
        throw Error('Select only changed detail paths')
      return origin + path
    })
    if (!urlList.length || urlList.length > 10) throw Error('Choose 1 to 10 reviewed details')
    const keyLocation = origin + '/' + key + '.txt'
    const check = await fetch(keyLocation, { redirect: 'error' })
    if (!check.ok || (await check.text()).trim() !== key)
      throw Error('Publish the verification file first.')
    const xml = await (await fetch(origin + '/sitemap.xml', { redirect: 'error' })).text()
    for (const url of urlList) {
      const response = await fetch(url, { redirect: 'manual' })
      const path = new URL(url).pathname
      if (current[path]) {
        if (
          !response.ok ||
          !xml.includes('<loc>' + url + '</loc>') ||
          !(await response.text()).includes(
            'name="csbuddy-revision" content="' + current[path] + '"'
          )
        )
          throw Error('Revision not live at ' + url)
      } else if (
        ![301, 308, 404, 410].includes(response.status) ||
        xml.includes('<loc>' + url + '</loc>')
      )
        throw Error('Removal not live at ' + url)
    }
    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ host: new URL(origin).hostname, key, keyLocation, urlList })
    })
    if (!response.ok) throw Error('IndexNow status ' + response.status)
    console.log('IndexNow request status', response.status)
  } else if (action) throw Error('Expected snapshot, dates, submit or no action for a dry run.')
  await Bun.write(root + '/changes.json', JSON.stringify(changes, null, 2) + '\n')
  console.log(changes.length, 'changed paths in', root + '/changes.json')
}

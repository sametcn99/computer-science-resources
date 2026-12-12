import guideData from '../data/catalog-settings/study-guides.json'
import type { Entry } from './resources'

type Guide = { title: string; description: string; steps: string[][] }
const guides: Record<string, Guide> = guideData
export function studyGuide(base: string, rows: Entry[]) {
  const guide = guides[base]
  if (!guide) return
  return {
    ...guide,
    steps: guide.steps.map(([url, task]) => {
      const row = rows.find((row) => row.url === url)
      if (!row) throw Error('Missing study guide resource ' + url + ' in ' + base)
      return { name: row.name, slug: row.slug, price: row.price, task }
    })
  }
}

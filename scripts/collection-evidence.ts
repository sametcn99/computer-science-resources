import { appendFileSync, readFileSync } from 'node:fs'
import { YAML } from 'bun'
import { readCatalog } from '../data/catalog'

type Issue = {
  number: number
  title: string
  body: string | null
  labels: { name: string }[]
  state: string
  pull_request?: unknown
}

type Field = {
  id: string
  attributes: { label: string; options?: { label: string; required: boolean }[] }
}

const template = YAML.parse(readFileSync('.github/ISSUE_TEMPLATE/resource.yml', 'utf8')) as {
  body: Field[]
}
const fields = new Map<string, Field>()
for (const field of template.body) if (field.id) fields.set(field.id, field)

function answers(body: string | null) {
  const sections = new Map<string, string>()
  let heading = ''
  for (const line of (body ?? '').replaceAll('\r', '').split('\n')) {
    const match = /^#{1,6}\s+(.+)$/.exec(line)
    if (match) heading = match[1].trim().toLowerCase()
    else if (heading && line.trim())
      sections.set(heading, (sections.get(heading) ?? '') + line.trim() + '\n')
  }
  return (id: string) => {
    const label = fields.get(id)?.attributes.label ?? id
    const text = sections.get(label.toLowerCase())?.trim() ?? ''
    return /^(?:_?no response_?|n\/?a|none given|unknown|tbd|[-.]+)$/i.test(text) ? '' : text
  }
}

function proposal(issue: Issue) {
  if (issue.pull_request) return false
  const labels = issue.labels.map((l) => l.name)
  if (labels.some((l) => l === 'resource: correction' || l === 'resource: removal')) return false
  return (
    labels.includes('resource: suggestion') ||
    /^\[(?:resource|resource suggestion|learning collection)\]/i.test(issue.title.trim()) ||
    /^#{1,6}\s+(?:Collection eligibility|Collection URL|Direct URL to the learning material)\s*$/im.test(
      issue.body ?? ''
    )
  )
}

// Compare submitted strings offline. Never request the supplied URL or print it in Actions.
function address(value: string) {
  const match = value.match(/https?:\/\/[^\s<>]+/i)
  if (!match) return ''
  try {
    const url = new URL(match[0].replace(/\)$/, ''))
    if (url.username || url.password) return ''
    for (const key of [...url.searchParams.keys()])
      if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key)
    url.searchParams.sort()
    return url.host.replace(/^www\./, '') + url.pathname.replace(/\/$/, '') + url.search + url.hash
  } catch {
    return ''
  }
}

function words(text: string) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function example(text: string) {
  if (/https?:\/\//i.test(text)) return address(text)
  return words(text)
}

function collectionURL(issue: Issue) {
  const get = answers(issue.body)
  return address(get('url') || get('Direct URL to the learning material'))
}

export function evidence(body: string | null) {
  const get = answers(body)
  const gaps: string[] = []
  const checked = new Set(
    get('eligibility')
      .split('\n')
      .filter((s) => /^- \[x\] /i.test(s))
      .map((s) => s.slice(6).trim())
  )
  if (
    fields.get('eligibility')!.attributes.options!.some((o) => o.required && !checked.has(o.label))
  )
    gaps.push('Confirm all collection eligibility checks.')
  for (const field of ['name', 'format', 'price', 'access'])
    if (!get(field))
      gaps.push('Supply the required field “' + fields.get(field)!.attributes.label + '”.')
  const url = address(get('url'))
  if (!url) gaps.push('Supply the main collection URL.')
  const first = example(get('example1'))
  const second = example(get('example2'))
  if (!first || !second || first === second || first === url || second === url)
    gaps.push('Give two distinct example links or lesson names apart from the main URL.')
  const goal = words(get('goal1'))
  const other = words(get('goal2'))
  if (!goal || !other || goal === other) gaps.push('Explain two different learning goals.')
  if (!get('affiliation'))
    gaps.push('Disclose publisher affiliation or state that you are unaffiliated.')
  if (!get('method')) gaps.push('Disclose the submission method and AI assistance.')
  return { url, gaps }
}

type GitHub = (path: string, labels?: string[]) => Promise<unknown>

export async function review(number: number, api: GitHub, catalog: () => Promise<string[]>) {
  if (!Number.isSafeInteger(number) || number <= 7) return
  const issue = (await api('/issues/' + number)) as Issue
  if (issue.state !== 'open' || !proposal(issue)) return
  const { url, gaps } = evidence(issue.body)
  if (url) {
    if ((await catalog()).some((link) => address(link) === url))
      gaps.push('Check the matching catalog address.')
    for (let page = 1; ; page++) {
      const previous = (await api('/issues?state=all&per_page=100&page=' + page)) as Issue[]
      const match = previous.find(
        (row) => row.number < number && proposal(row) && collectionURL(row) === url
      )
      if (match) {
        gaps.push('Compare the previous proposal in #' + match.number + '.')
        break
      }
      if (previous.length < 100) break
    }
  }
  // Only add a label. Reviewers may be waiting for other evidence even after a body edit.
  if (gaps.length && !issue.labels.some((l) => l.name === 'needs evidence'))
    await api('/issues/' + number + '/labels', ['needs evidence'])
  return gaps
}

if (import.meta.main) {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_EVENT_PATH, GITHUB_STEP_SUMMARY } = process.env
  if (
    !GITHUB_TOKEN ||
    !GITHUB_EVENT_PATH ||
    !GITHUB_STEP_SUMMARY ||
    GITHUB_REPOSITORY !== 'sametcn99/computer-science-resources'
  )
    throw Error('Expected a repository issue event')
  const event = await Bun.file(GITHUB_EVENT_PATH).json()
  const gaps = await review(
    event.issue.number,
    async (path, labels) => {
      const response = await fetch('https://api.github.com/repos/' + GITHUB_REPOSITORY + path, {
        method: labels ? 'POST' : 'GET',
        redirect: 'error',
        headers: {
          Authorization: 'Bearer ' + GITHUB_TOKEN,
          'Content-Type': 'application/json',
          'User-Agent': 'CSBuddy-collection-evidence'
        },
        body: labels ? JSON.stringify({ labels }) : undefined
      })
      if (!response.ok) throw Error('GitHub issue API returned ' + response.status)
      return response.json()
    },
    async () =>
      (await readCatalog()).flatMap((c) =>
        c.subcategories.flatMap((t) => t.resources.map((r) => r.url))
      )
  )
  if (gaps)
    appendFileSync(
      GITHUB_STEP_SUMMARY,
      gaps.length
        ? gaps.map((g) => '- ' + g).join('\n')
        : 'Evidence supplied. Editorial review is still required.'
    )
}

import { appendFileSync, readFileSync } from 'node:fs'
import { YAML } from 'bun'
import { readCatalog } from '../data/catalog'
import { inspectionUrl } from '../shared/inspection'
import { prices } from '../shared/resources'

export type Issue = {
  type?: { name: string } | null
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
  labels: string[]
  type: string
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
  if (issue.pull_request || /^\[(?:correction|resource removal)\]/i.test(issue.title.trim()))
    return false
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
function link(value: string) {
  const raw = value.match(/https?:\/\/[^\s<>]+/i)?.[0]
  return raw && value.includes('](' + raw) ? raw.replace(/\)$/, '') : raw
}

function address(value: string) {
  const raw = link(value)
  if (!raw) return ''
  try {
    const url = new URL(raw)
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
  const submitted = get('url') || get('Direct URL to the learning material')
  const raw = link(submitted)
  const destination = raw && inspectionUrl(raw)
  const url = destination ? address(destination.href) : ''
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
  return { url, gaps, destination: destination ? destination.href : undefined }
}

type Catalog = Awaited<ReturnType<typeof readCatalog>>

// Match the same catalog keys that editors use, including leaf subjects of grouped topics.
export function topicKey(input: string, catalog: Catalog) {
  const query = words(input.replace(/^https:\/\/csbuddy\.dev\/resources\//i, ''))
  if (!query) return
  const matches = new Set<string>()
  for (const category of catalog) {
    for (const topic of category.subcategories) {
      for (const leaf of topic.subtopics ?? [topic]) {
        const parts = topic === leaf ? [category, topic] : [category, topic, leaf]
        let names = ['']
        for (const part of parts) {
          const aliases = [part.id, part.name]
          if (part === category && category.label) aliases.push(category.label)
          names = names.flatMap((prefix) => aliases.map((alias) => prefix + ' ' + alias))
        }
        if ([...names, leaf.name, leaf.id].some((name) => words(name) === query))
          matches.add(parts.map((part) => part.id).join('/'))
      }
    }
  }
  if (matches.size === 1) return [...matches][0]
}

// Repository owner's issue field IDs. GitHub takes option names, not option IDs.
const ids = { Decision: 51378966, Topic: 51378991, URL: 51379012, Price: 51379021 }
type FieldValue = {
  issue_field_id: number
  issue_field_name: string
  value: string | number
  single_select_option?: { name: string }
}
type Write =
  | { type: string }
  | { labels: string[] }
  | { issue_field_values: { field_id: number; value: string }[] }
export type GitHub = (path: string, body?: Write) => Promise<unknown>

function fieldValue(row: FieldValue) {
  return row.single_select_option?.name ?? row.value
}

async function initialize(
  issue: Issue,
  api: GitHub,
  catalog: Catalog,
  destination: string | undefined,
  gaps: string[]
) {
  const path = '/issues/' + issue.number
  const existing = new Set(issue.labels.map((label) => label.name))
  const labels = template.labels.filter((label) => !existing.has(label))
  if (!issue.type) {
    const result = (await api(path, { type: template.type })) as Issue
    if (result.type?.name !== template.type) throw Error('GitHub did not set the issue type')
  }
  const endpoint = path + '/issue-field-values'
  const current = (await api(endpoint)) as FieldValue[]
  const byID = new Map(current.map((row) => [row.issue_field_id, fieldValue(row)]))
  const decision = byID.get(ids.Decision)
  const needsEvidence =
    decision === 'Needs evidence' ||
    ((!decision || decision === 'Needs review') &&
      (gaps.length > 0 || existing.has('needs evidence')))
  if (needsEvidence && !existing.has('needs evidence')) labels.push('needs evidence')
  if (labels.length) {
    const result = (await api(path + '/labels', { labels })) as Issue['labels']
    if (!labels.every((name) => result.some((label) => label.name === name)))
      throw Error('Could not verify the new issue labels')
  }

  // Never replace an editorial decision or re-populate fields on accepted/closed-out proposals.
  if (decision && decision !== 'Needs review' && decision !== 'Needs evidence') return
  const get = answers(issue.body)
  const price = prices.find((p) => p === (get('price') || get('Price')).toLowerCase())
  const proposed = {
    Decision: needsEvidence ? 'Needs evidence' : 'Needs review',
    URL: destination,
    Price: price && price[0].toUpperCase() + price.slice(1),
    Topic: topicKey(
      (get('topic') || get('Suggested category, topic and subtopic') || get('Topic')).split(
        '\n'
      )[0],
      catalog
    )
  }
  const additions = []
  for (const key of Object.keys(ids) as (keyof typeof ids)[]) {
    const value = proposed[key]
    if (value && !byID.has(ids[key])) additions.push({ field_id: ids[key], value })
  }
  // POST merges nonempty updates. An empty array would clear all issue fields.
  if (!additions.length) return
  await api(endpoint, { issue_field_values: additions })
  const saved = (await api(endpoint)) as FieldValue[]
  if (
    !additions.every((item) =>
      saved.some((row) => row.issue_field_id === item.field_id && fieldValue(row) === item.value)
    )
  )
    throw Error('Could not verify the new issue field values')
}

export async function review(number: number, api: GitHub, load = readCatalog) {
  if (!Number.isSafeInteger(number) || number <= 7) return
  const issue = (await api('/issues/' + number)) as Issue
  if (issue.number !== number || issue.state !== 'open' || !proposal(issue)) return
  const { url, gaps, destination } = evidence(issue.body)
  const catalog = await load()
  if (url) {
    if (
      catalog.some((c) =>
        c.subcategories.some((t) => t.resources.some((row) => address(row.url) === url))
      )
    )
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
  await initialize(issue, api, catalog, destination, gaps)
  return gaps
}

// A manual run checks the Actions identity, not the local editor's permissions.
async function checkAccess(token: string) {
  const query = `query {
    repository(owner:"sametcn99", name:"computer-science-resources") {
      viewerCanSeeIssueFields
      issue(number:7) { viewerCanSetFields }
      issueFields(first:100) { nodes {
        ... on IssueFieldText { name fullDatabaseId }
        ... on IssueFieldSingleSelect { name fullDatabaseId options { name } }
      }}
    }
  }`
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      'User-Agent': 'CSBuddy-collection-evidence'
    },
    body: JSON.stringify({ query })
  })
  if (!response.ok) throw Error('GitHub permissions query returned ' + response.status)
  const { data, errors } = await response.json()
  const repo = data?.repository
  if (errors || !repo?.viewerCanSeeIssueFields || !repo.issue?.viewerCanSetFields)
    throw Error('Check Actions access to restricted issue fields')
  const available = new Map<string, { name: string; options?: { name: string }[] }>()
  for (const field of repo.issueFields.nodes) available.set(field.fullDatabaseId, field)
  for (const [key, id] of Object.entries(ids)) {
    const field = available.get(String(id))
    if (field?.name !== key) throw Error('Check the configured issue field IDs')
    const options =
      key === 'Decision'
        ? ['Needs evidence', 'Needs review']
        : key === 'Price'
          ? ['Free', 'Freemium', 'Paid']
          : []
    if (!options.every((option) => field.options?.some((row) => row.name === option)))
      throw Error('Check issue field choices')
  }
}

if (import.meta.main) {
  const {
    GITHUB_TOKEN,
    GITHUB_REPOSITORY,
    GITHUB_EVENT_PATH,
    GITHUB_STEP_SUMMARY,
    GITHUB_EVENT_NAME
  } = process.env
  if (
    !GITHUB_TOKEN ||
    !GITHUB_EVENT_PATH ||
    !GITHUB_STEP_SUMMARY ||
    GITHUB_REPOSITORY !== 'sametcn99/computer-science-resources'
  )
    throw Error('Expected a repository workflow event')

  const api: GitHub = async (path, body) => {
    const response = await fetch('https://api.github.com/repos/' + GITHUB_REPOSITORY + path, {
      method: !body ? 'GET' : 'type' in body ? 'PATCH' : 'POST',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + GITHUB_TOKEN,
        'Content-Type': 'application/json',
        'User-Agent': 'CSBuddy-collection-evidence'
      },
      body: body && JSON.stringify(body)
    })
    if (!response.ok) throw Error('GitHub issue API returned ' + response.status + ' for ' + path)
    return response.json()
  }
  if (GITHUB_EVENT_NAME === 'workflow_dispatch') {
    await checkAccess(GITHUB_TOKEN)
    appendFileSync(
      GITHUB_STEP_SUMMARY,
      'Verified field definitions, choices and the Actions identity’s reported write permission. No changes made.'
    )
  } else if (GITHUB_EVENT_NAME === 'issues') {
    const event = await Bun.file(GITHUB_EVENT_PATH).json()
    if (!['opened', 'edited'].includes(event.action)) throw Error('Unexpected issue event')
    const gaps = await review(event.issue.number, api)
    if (gaps)
      appendFileSync(
        GITHUB_STEP_SUMMARY,
        gaps.length
          ? gaps.map((g) => '- ' + g).join('\n')
          : 'Evidence supplied. Editorial review is still required.'
      )
  }
}

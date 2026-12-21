import { expect, test } from 'bun:test'
import { YAML } from 'bun'
import { evidence, review } from './collection-evidence'

const form = YAML.parse(await Bun.file('.github/ISSUE_TEMPLATE/resource.yml').text()) as {
  body: { id: string; attributes: { label: string; options: { label: string }[] } }[]
}
const answers: Record<string, string> = {
  name: 'Example Academy',
  format: 'Structured course or university course collection',
  price: 'Free',
  access: 'Fully accessible without an account',
  url: 'https://learn.example.org/course/',
  example1: 'https://learn.example.org/course/joins',
  goal1: 'Join two tables.',
  example2: 'https://learn.example.org/course/transactions',
  goal2: 'Roll back a transfer.',
  affiliation: 'Unaffiliated',
  method: 'Human without AI assistance'
}

function submission(changes: Record<string, string> = {}) {
  const values = { ...answers, ...changes }
  return form.body
    .filter((f) => f.id)
    .map((f) => {
      const result =
        f.id === 'eligibility'
          ? f.attributes.options.map((o) => '- [x] ' + o.label).join('\n')
          : (values[f.id] ?? '_No response_')
      return '### ' + f.attributes.label + '\n\n' + result
    })
    .join('\n\n')
}

test('two lessons can share a page, including a one-page syllabus with named sections', () => {
  for (const values of [
    { ...answers },
    { example1: 'Joins', example2: 'Transactions' },
    { example1: answers.url + '#joins', example2: answers.url + '#rollback' }
  ])
    expect(evidence(submission(values).replaceAll('\n', '\r\n')).gaps).toEqual([])
})

test('one example, repeated activity, missing affiliation or missing disclosure need review', () => {
  for (const changes of [
    { price: '' },
    { url: 'bad' },
    { example1: '_No response_' },
    { example2: answers.example1 + '/?utm_source=test' },
    { example1: answers.url },
    { goal2: 'JOIN two tables!' },
    { goal1: '' },
    { affiliation: '' },
    { method: '' }
  ] as Record<string, string>[])
    expect(evidence(submission(changes)).gaps.length).toBeGreaterThan(0)
  expect(evidence(submission().replace('[x]', '[ ]')).gaps.length).toBe(1)
  expect(
    evidence('### Direct URL to the learning material\n\nhttps://example.org/one-guide').gaps.length
  ).toBeGreaterThan(0)
})

const current = {
  number: 8,
  title: '[Resource] Database course',
  body: submission() as string | null,
  labels: [] as { name: string }[],
  state: 'open'
}

async function run(issue = current, previous: (typeof current)[] = [], catalog: string[] = []) {
  const writes: string[][] = []
  const result = await review(
    issue.number,
    async (path, labels) => {
      if (labels) {
        expect(path).toBe('/issues/8/labels')
        writes.push(labels)
        return []
      }
      if (path === '/issues/8') return issue
      if (path.startsWith('/issues?state=all&per_page=100&page=')) {
        const start = (Number(path.split('=').at(-1)) - 1) * 100
        return previous.slice(start, start + 100)
      }
      throw Error(path)
    },
    async () => catalog
  )
  return { result, writes }
}

test('the old issue boundary also applies to the Actions trigger', async () => {
  const workflow = YAML.parse(
    await Bun.file('.github/workflows/collection-evidence.yml').text()
  ) as {
    on: { issues: { types: string[] } }
    jobs: { review: { if: string } }
    permissions: Record<string, string>
  }
  expect(workflow.on.issues.types).toEqual(['opened', 'edited'])
  expect(workflow.jobs.review.if).toContain('github.event.issue.number > 7')
  expect(workflow.permissions).toEqual({ contents: 'read', issues: 'write' })
})

test('old issues, unrelated reports, closed and complete proposals get no writes', async () => {
  for (const issue of [
    { ...current, number: 7, body: null },
    { ...current, title: '[Bug] broken page', body: null },
    { ...current, state: 'closed', body: null },
    { ...current, title: '[Resource removal] Old page', body: 'Remove this' },
    current
  ])
    expect((await run(issue)).writes).toEqual([])
})

test('title, form and label each identify suggestions, without replacing labels or writing twice', async () => {
  for (const issue of [
    { ...current, body: null },
    { ...current, title: 'Course', body: '### Collection URL\nhttps://example.org' },
    { ...current, title: 'Course', body: null, labels: [{ name: 'resource: suggestion' }] }
  ])
    expect((await run(issue)).writes).toEqual([['needs evidence']])
  expect(
    (await run({ ...current, body: null, labels: [{ name: 'needs evidence' }] })).writes
  ).toEqual([])
})

test('compare canonical collection addresses in the catalog and prior open or closed suggestions', async () => {
  const url = 'https://www.learn.example.org/course?utm_campaign=spring'
  const old = {
    ...current,
    number: 5,
    state: 'closed',
    body: '### Direct URL to the learning material\n\n' + url
  }
  const earlier = await run(current, [...Array(100).fill(current), old])
  expect(earlier.writes).toEqual([['needs evidence']])
  expect(earlier.result?.join(' ')).toContain('#5')
  expect((await run(current, [], [url])).writes).toEqual([['needs evidence']])
  expect(
    (await run(current, [current], [answers.url + 'different', answers.example1])).writes
  ).toEqual([])
})

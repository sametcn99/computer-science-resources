import { expect, test } from 'bun:test'
import { YAML } from 'bun'
import { readCatalog } from '../data/catalog'
import { evidence, review, topicKey, type Issue, type GitHub } from './collection-evidence'

const form = YAML.parse(await Bun.file('.github/ISSUE_TEMPLATE/resource.yml').text()) as {
  body: { id: string; attributes: { label: string; options: { label: string }[] } }[]
}
const answers: Record<string, string> = {
  name: 'Example Academy',
  topic: 'Coding practice → SQL & Database Practice',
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

const catalog = await readCatalog()
const baseLabels = ['catalog', 'resource: suggestion']
const decision = 51378966,
  topic = 51378991,
  url = 51379012,
  price = 51379021

function mock(input: Issue = current, previous: Issue[] = [], values: Record<number, string> = {}) {
  const issue = structuredClone(input)
  const saved = new Map(Object.entries(values).map(([id, value]) => [Number(id), value]))
  const writes: unknown[] = []
  const api: GitHub = async (path, body) => {
    if (body) writes.push(body)
    if (path === '/issues/8') {
      if (body && 'type' in body) issue.type = { name: body.type }
      return issue
    }
    if (path === '/issues/8/labels' && body && 'labels' in body) {
      issue.labels.push(...body.labels.map((name) => ({ name })))
      return issue.labels
    }
    if (path === '/issues/8/issue-field-values') {
      if (body && 'issue_field_values' in body) {
        expect(body.issue_field_values.length).toBeGreaterThan(0)
        for (const row of body.issue_field_values) {
          expect(saved.has(row.field_id)).toBeFalse()
          saved.set(row.field_id, row.value)
        }
      }
      return [...saved].map(([id, value]) => ({
        issue_field_id: id,
        ...(id === decision || id === price
          ? { value: 42, single_select_option: { name: value } }
          : { value })
      }))
    }
    if (path.startsWith('/issues?state=all&per_page=100&page=')) {
      const start = (Number(path.split('=').at(-1)) - 1) * 100
      return previous.slice(start, start + 100)
    }
    throw Error(path)
  }
  return { issue, writes, saved, run: () => review(issue.number, api, async () => catalog) }
}

test('old issues, unrelated reports, closed issues, corrections, removals and PRs get no writes', async () => {
  for (const issue of [
    { ...current, number: 7, body: null },
    { ...current, title: '[Bug] broken page', body: null },
    { ...current, state: 'closed', body: null },
    { ...current, title: '[Resource removal] Old page' },
    { ...current, labels: [{ name: 'resource: correction' }] },
    { ...current, pull_request: {} }
  ]) {
    const state = mock(issue)
    await state.run()
    expect(state.writes).toEqual([])
  }
})

test('complete API proposal gets Task, missing labels and all four fields exactly once', async () => {
  const state = mock({ ...current, labels: [{ name: 'catalog' }, { name: 'help wanted' }] })
  expect(await state.run()).toEqual([])
  expect(state.issue.type?.name).toBe('Task')
  expect(state.issue.labels.map((l) => l.name)).toEqual([
    'catalog',
    'help wanted',
    'resource: suggestion'
  ])
  expect(Object.fromEntries(state.saved)).toEqual({
    [decision]: 'Needs review',
    [url]: answers.url,
    [price]: 'Free',
    [topic]: 'interactive/sql-practice'
  })
  expect(state.writes.length).toBe(3)
  await state.run()
  expect(state.writes.length).toBe(3)
})

test('new suggestions using the previous guide format get the same metadata as issue 7', async () => {
  const state = mock({
    ...current,
    body: [
      '### Direct URL to the learning material',
      'https://learn.example.org/wifi/?utm_source=lab',
      '### Pricing',
      'Free',
      '### Suggested category, topic and subtopic (optional)',
      'Networking → Network Labs & Simulation'
    ].join('\n\n')
  })
  await state.run()
  expect(state.issue.labels.map((l) => l.name)).toEqual([...baseLabels, 'needs evidence'])
  expect(Object.fromEntries(state.saved)).toEqual({
    [decision]: 'Needs evidence',
    [url]: 'https://learn.example.org/wifi/',
    [price]: 'Free',
    [topic]: 'network/network-labs'
  })
})

test('missing answers, signed links, unknown prices and unmatched topics leave the corresponding fields empty', async () => {
  for (const issue of [
    { ...current, body: null },
    { ...current, title: 'Course', body: '### Collection URL\nhttps://example.org/?token=private' },
    { ...current, title: 'Course', labels: [{ name: 'resource: suggestion' }], body: null },
    {
      ...current,
      body: submission({ url: 'https://127.0.0.1/admin', topic: 'No such topic', price: 'Unsure' })
    }
  ]) {
    const state = mock(issue)
    await state.run()
    expect(Object.fromEntries(state.saved)).toEqual({ [decision]: 'Needs evidence' })
    expect(state.issue.labels.some((l) => l.name === 'needs evidence')).toBeTrue()
  }
})

test('topic paths must identify a real leaf, including personal blog subjects', () => {
  expect(topicKey('Articles & Research → Personal Blogs → Systems Programming', catalog)).toBe(
    'articles-research/personal-blogs/systems'
  )
  expect(topicKey('articles-research/personal-blogs/systems', catalog)).toBe(
    'articles-research/personal-blogs/systems'
  )
  expect(topicKey('Interview Preparation → Technical Interview', catalog)).toBe(
    'interview/technical-interview'
  )
  expect(topicKey('network/network-labs', catalog)).toBe('network/network-labs')
  expect(topicKey('Articles & Research → Personal Blogs', catalog)).toBeUndefined()
  expect(topicKey('Networking → Technical Interview', catalog)).toBeUndefined()
})

test('edits fill newly supplied information without overwriting manual fields or removing labels', async () => {
  const state = mock(
    {
      ...current,
      type: { name: 'Feature' },
      labels: [...baseLabels, 'needs evidence'].map((name) => ({ name })),
      body: submission({ price: 'Unsure', topic: '' })
    },
    [],
    { [url]: 'https://learn.example.org/archive', [decision]: 'Needs evidence' }
  )
  await state.run()
  expect(state.writes).toEqual([])
  state.issue.body = submission({ price: 'Freemium' })
  await state.run()
  expect(state.writes.length).toBe(1)
  expect(state.saved.get(price)).toBe('Freemium')
  expect(state.saved.get(topic)).toBe('interactive/sql-practice')
  expect(state.saved.get(url)).toBe('https://learn.example.org/archive')
  expect(state.saved.get(decision)).toBe('Needs evidence')
  expect(state.issue.type?.name).toBe('Feature')
})

test('terminal editorial decisions are never reopened by an edit', async () => {
  for (const value of ['Accepted', 'Declined', 'Duplicate']) {
    const state = mock(
      {
        ...current,
        type: { name: 'Task' },
        labels: baseLabels.map((name) => ({ name })),
        body: null
      },
      [],
      { [decision]: value }
    )
    await state.run()
    expect(state.writes).toEqual([])
  }
})

test('catalog and older suggestions flag possible duplicates, including later pages of closed issues', async () => {
  const old = {
    ...current,
    number: 5,
    state: 'closed',
    body: '### Direct URL to the learning material\n\nhttps://www.learn.example.org/course?utm_campaign=spring'
  }
  const earlier = mock(current, [...Array(100).fill(current), old])
  expect((await earlier.run())?.join(' ')).toContain('#5')
  expect(earlier.saved.get(decision)).toBe('Needs evidence')
  const listed = mock({
    ...current,
    body: submission({ url: 'https://packetmentor.com/exam/labs/', price: 'Paid' })
  })
  expect((await listed.run())?.join(' ')).toContain('matching catalog')
  expect(listed.saved.get(decision)).toBe('Needs evidence')
  expect(listed.saved.get(price)).toBe('Paid')
})

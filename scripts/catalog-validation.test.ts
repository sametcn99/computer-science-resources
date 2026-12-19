import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { expect, test } from 'bun:test'
import {
  editorialWarnings,
  validateFile,
  validateSummaries,
  validateFacts,
  validateMoves
} from './catalog-validation'
import { slugFor } from '../shared/resource-slug'
import type { AccessCheck } from '../shared/resources'

function topic(url: string, id = 'video-courses') {
  validateFile(
    'topic',
    {
      name: 'Example courses',
      resources: [
        {
          name: 'Introduction to programming',
          url,
          addedBy: 'csbuddy',
          addedAt: '2026-05-16T21:47:34Z',
          description: 'Learn programming through guided lessons.',
          summary:
            'Follow a course about writing your first program, then use variables, loops and functions to build a small project.',
          price: 'free'
        }
      ]
    },
    `data/resources/courses/topics/${id}.json`
  )
}

test('direct collections and channel profiles can be reviewed in video topics', () => {
  for (const url of [
    'https://www.youtube.com/playlist?list=PL_example-123',
    'https://www.youtube.com/@example',
    'https://youtube.com/channel/UCexample',
    'https://vimeo.com/showcase/123',
    'https://vimeo.com/channels/123',
    'https://www.dailymotion.com/playlist/example'
  ]) {
    topic(url)
    expect(() => topic(url, 'course-platforms')).toThrow('video-*')
  }
})

test('single videos and invalid playlist links are rejected', () => {
  for (const url of [
    'https://youtu.be/example',
    'https://m.youtube.com/watch?v=example&list=PLexample',
    'https://www.youtube.com/shorts/example',
    'https://www.youtube.com/live/example',
    'https://youtube.com/embed/example',
    'https://www.youtube-nocookie.com/embed/example',
    'https://youtube.com/playlist?list=',
    'https://youtube.com/playlist?list=one&list=two',
    'https://vimeo.com/12345',
    'https://vimeo.com/channels/example/12345',
    'https://vimeo.com/showcase/123/video/12345',
    'https://player.vimeo.com/video/12345',
    'https://www.dailymotion.com/video/example',
    'https://www.twitch.tv/videos/12345',
    'https://example.org/lecture.mp4'
  ])
    expect(() => topic(url)).toThrow()
})

test('written resources and coding projects about video stay in their subject', () => {
  topic('https://example.org/learn/video-player', 'coding-exercises')
  topic('https://example.org/system-design/youtube', 'system-design')
})

test('require a real UTC addition time shared by repeated listings', () => {
  const row = {
    url: 'https://example.org/',
    summary: 'Example',
    description: 'Learn',
    addedBy: 'csbuddy',
    addedAt: '2026-05-16T21:47:34Z'
  }
  expect(validateSummaries([row, row]).size).toBe(1)
  for (const addedAt of ['2026-02-30T00:00:00Z', '2999-01-01T00:00:00Z', '2026-01-01', 'invalid'])
    expect(() => validateSummaries([{ ...row, addedAt }])).toThrow('addedAt')
  expect(() => validateSummaries([row, { ...row, addedAt: '2026-05-16T21:47:35Z' }])).toThrow(
    'Conflicting addedAt'
  )
  expect(() =>
    validateFile(
      'topic',
      { name: 'Examples', resources: [{ ...row, addedAt: undefined }] },
      'example.json'
    )
  ).toThrow('addedAt')
})

test('prices and dated access checks agree across all listings', () => {
  const row = {
    url: 'https://example.org/',
    addedBy: 'csbuddy',
    addedAt: '2026-05-16T21:47:34Z',
    summary: 'Summary',
    description: 'Learn',
    price: 'free'
  }
  const checked = { ...row, accessCheck: { status: 'reviewed' as const, date: '2026-05-17' } }
  expect(validateSummaries([checked, checked]).size).toBe(1)
  for (const date of ['2026-02-29', '2999-01-01', '2026-2-10', 'not a date'])
    expect(() =>
      validateSummaries([{ ...checked, accessCheck: { ...checked.accessCheck, date } }])
    ).toThrow('Invalid accessCheck date')
  for (const other of [
    row,
    { ...row, accessCheck: { ...checked.accessCheck, date: '2026-05-18' } },
    { ...row, accessCheck: { ...checked.accessCheck, status: 'unconfirmed' as const } }
  ]) {
    expect(() => validateSummaries([checked, other])).toThrow('Conflicting accessCheck')
    expect(() => validateSummaries([other, checked])).toThrow('Conflicting accessCheck')
  }
  expect(() => validateSummaries([row, { ...row, price: 'paid' }])).toThrow('Conflicting price')
})

test('an optional exercise must agree across every topic for one URL', () => {
  const row = {
    url: 'https://example.org/',
    addedBy: 'csbuddy',
    addedAt: '2026-05-16T21:47:34Z',
    summary: 'Summary',
    description: 'Learn'
  }
  const withTask = { ...row, exercise: 'Predict the number of rows before running the query.' }
  expect(validateSummaries([withTask, withTask]).size).toBe(1)
  expect(() => validateSummaries([row, withTask])).toThrow('Conflicting exercises')
  expect(() =>
    validateSummaries([withTask, { ...withTask, exercise: 'Compare the results.' }])
  ).toThrow('Conflicting exercises')
})

test('resource and feed product reviews are independent optional booleans shared across topics', () => {
  const row = {
    name: 'Example',
    url: 'https://example.org/',
    addedBy: 'csbuddy',
    addedAt: '2026-05-16T21:47:34Z',
    description: 'Read engineering updates.',
    summary:
      'Compare two approaches to deployment and trace how the team diagnosed a regression before rolling out the fix.',
    price: 'free'
  }
  const check = (fields: object) =>
    validateFile('topic', { name: 'Test', resources: [{ ...row, ...fields }] }, 'test.json')
  check({ productRelated: true, productRelatedFeed: false })
  check({ productRelated: false, productRelatedFeed: true })
  for (const key of ['productRelated', 'productRelatedFeed'] as const) {
    check({ [key]: true })
    check({ [key]: false })
    for (const bad of ['true', 1, null]) expect(() => check({ [key]: bad })).toThrow()
    const flagged = { ...row, [key]: true }
    expect(validateSummaries([flagged, flagged]).size).toBe(1)
    for (const other of [row, { ...row, [key]: false }]) {
      expect(() => validateSummaries([other, flagged])).toThrow('Conflicting ' + key + ' values')
    }
  }
})

test('credit identifies an editorial addition or a GitHub suggestion across topics', () => {
  const row = {
    name: 'Example',
    url: 'https://example.org/',
    addedAt: '2026-05-16T21:47:34Z',
    description: 'Study a worked example.',
    summary:
      'Read a worked example and compare the output of each step with your own solution before moving to the next exercise.',
    price: 'free'
  }
  const check = (fields: object) =>
    validateFile('topic', { name: 'Test', resources: [{ ...row, ...fields }] }, 'test.json')
  const manual = { addedBy: 'csbuddy' }
  const issue = { addedBy: 'user-1', issueNumber: 42, addedByName: 'Example User' }
  check(manual)
  check(issue)
  check({ addedBy: 'user-1', issueNumber: 42 })
  for (const invalid of [
    {},
    { ...manual, issueNumber: 42 },
    { ...manual, addedByName: 'Name' },
    { addedBy: 'user' },
    { ...issue, addedBy: '../user' },
    { ...issue, issueNumber: 0 },
    { ...issue, issueNumber: 1.1 },
    { ...issue, addedByName: ' ' }
  ])
    expect(() => check(invalid)).toThrow()
  const entry = { ...row, ...issue }
  expect(validateSummaries([entry, entry]).size).toBe(1)
  for (const fields of [
    manual,
    { ...issue, issueNumber: 9 },
    { ...issue, addedBy: 'someone' },
    { ...issue, addedByName: undefined }
  ])
    expect(() => validateSummaries([entry, { ...row, ...fields }])).toThrow(
      'Conflicting attribution'
    )
})

test('grouped imports write only to the selected leaf and reject URL conflicts', async () => {
  const temp = mkdtempSync(tmpdir() + '/catalog-')
  const root = temp + '/resources'
  const dir = root + '/articles/topics/blogs'
  const batch = temp + '/batch.json'
  const row = (id: string) => ({
    name: 'Example ' + id,
    url: 'https://example.org/' + id,
    addedBy: 'csbuddy',
    addedAt: '2026-05-16T21:47:34Z',
    description: 'Learn programming through guided lessons.',
    summary:
      'Follow a course about writing your first program, then use variables, loops and functions to build a small project.',
    price: 'free'
  })
  async function merge(key: string, dry = false) {
    await Bun.write(batch, JSON.stringify({ [key]: [row('new')] }))
    return Bun.spawnSync(
      [process.execPath, 'scripts/merge_resources.ts', ...(dry ? ['--dry-run'] : []), batch],
      {
        env: { ...process.env, CSBUDDY_RESOURCE_ROOT: root }
      }
    )
  }
  try {
    mkdirSync(dir, { recursive: true })
    await Bun.write(
      root + '/articles/category.json',
      JSON.stringify({ name: 'Articles', description: 'Read articles', icon: 'Book' })
    )
    await Bun.write(
      dir + '/index.json',
      JSON.stringify({ name: 'Blogs', description: 'Read blogs' })
    )
    for (const name of ['web', 'systems'])
      await Bun.write(dir + '/' + name + '.json', JSON.stringify({ name, resources: [row(name)] }))
    const web = Bun.file(dir + '/web.json')
    const target = 'articles/blogs/web'
    expect((await merge(target, true)).exitCode).toBe(0)
    expect((await web.json()).resources).toHaveLength(1)
    expect((await merge('articles/blogs')).exitCode).not.toBe(0)
    expect((await merge(target)).exitCode).toBe(0)
    expect(await web.json()).toEqual({ name: 'web', resources: [row('web'), row('new')] })
    expect((await merge('articles/blogs/systems')).stderr.toString()).toContain(
      'already listed in another subtopic'
    )
    expect((await Bun.file(dir + '/systems.json').json()).resources).toHaveLength(1)
    await Bun.write(dir + '/paid.json', JSON.stringify({ name: 'Paid', resources: [row('paid')] }))
    expect((await merge(target)).stderr.toString()).toContain('Reserved price path')
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})

test('editorial triage counts unique URLs without rejecting claims', () => {
  const rows = Array.from({ length: 5 }, (_, i) => ({
    url: 'https://example.org/' + i,
    summary: 'An example. Which assumptions would change in a different environment?',
    description: i ? 'A lesson' : 'The latest version with 100 lessons for $12.'
  }))
  const warnings = editorialWarnings([...rows, rows[0]])
  expect(warnings.claims).toEqual([rows[0].url])
  expect(warnings.repeated[0].urls.length).toBe(5)
  expect(editorialWarnings([...rows.slice(1), rows[1]]).repeated).toHaveLength(0)
})

test('account labels require a reviewed listing, even for a free resource', () => {
  const url = 'https://example.org/public-demo'
  const catalog = new Map<string, AccessCheck | undefined>([[url, undefined]])
  const run = () => validateFacts({ [url]: { access: 'Account required' } }, catalog)
  expect(run).toThrow('reviewed accessCheck')
  catalog.set(url, { status: 'unconfirmed', date: '2026-05-17' })
  expect(run).toThrow('reviewed accessCheck')
  validateFacts({ [url]: { format: ['Course'] } }, catalog)
  catalog.set(url, { status: 'reviewed', date: '2026-05-17' })
  run()
})

test('resource moves must connect exact paths directly to an active catalog entry', () => {
  const previous = 'https://example.org/old?id=first'
  const current = 'https://example.org/'
  const pair = { previous, current, fromSlug: slugFor(previous), toSlug: 'example.org' }
  const urls = new Set([current])
  validateMoves([pair], urls)
  expect(() => validateMoves([pair, pair], urls)).toThrow('Duplicate resource')
  expect(() =>
    validateMoves([{ ...pair, previous: 'https://example.org/old?id=second' }], urls)
  ).toThrow('slug')
  expect(() => validateMoves([{ ...pair, toSlug: 'example.com' }], urls)).toThrow('slug')
  expect(() => validateMoves([pair], new Set([previous, current]))).toThrow('Invalid resource move')
  expect(() => validateMoves([pair], new Set())).toThrow('Invalid resource move')
})

test('editorial review groups renamed summaries and ignores duplicate memberships', () => {
  const lesson = (name: string) => ({
    name,
    url: 'https://example.org/' + name,
    description: 'Exercise',
    summary: name + ' introduces tables. Read “Keys” and compare it with “Keys”.'
  })
  const first = lesson('First')
  const second = lesson('Second')
  const review = editorialWarnings([
    first,
    first,
    second,
    { ...lesson('Third'), summary: 'Read “Rows” and “Columns”.' }
  ])
  expect(review.templates).toEqual([[first.url, second.url]])
  expect(review.repeatedTitles).toEqual([first.url, second.url])
})

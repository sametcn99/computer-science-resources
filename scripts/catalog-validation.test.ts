import { expect, test } from 'bun:test'
import { validateFile, validateSummaries } from './catalog-validation'

function topic(url: string, id = 'video-courses') {
  validateFile(
    'topic',
    {
      name: 'Example courses',
      resources: [
        {
          name: 'Introduction to programming',
          url,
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

test('an optional exercise must agree across every topic for one URL', () => {
  const row = {
    url: 'https://example.org/',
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

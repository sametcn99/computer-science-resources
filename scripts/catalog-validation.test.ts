import { expect, test } from 'bun:test'
import { validateFile } from './catalog-validation'

function topic(url: string, id = 'video-courses') {
  validateFile(
    'topic',
    {
      name: 'Example courses',
      resources: [
        {
          name: 'Introduction to programming',
          url,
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

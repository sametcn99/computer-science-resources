import { expect, spyOn } from 'bun:test'
import { download } from '../download'
import { checkRobots } from '../robots'

// Mocked transport has no wall-clock delay. check-pacing.ts exercises the real queue.
const pause = spyOn(Bun, 'sleep').mockResolvedValue(undefined)
const dns = spyOn(Bun.dns, 'lookup').mockResolvedValue([{ address: '8.8.8.8', family: 4, ttl: 60 }])
const request = spyOn(globalThis, 'fetch').mockRejectedValue(Error('Unexpected request'))
const url = (path: string) => new URL(path, 'https://example.org')
const redirect = (location: string) => new Response(null, { status: 302, headers: { location } })
try {
  request.mockResolvedValueOnce(
    new Response(`User-agent: *
Disallow: /
User-agent: OtherBot
User-Agent: csbuddybot
Disallow: /private
Allow: /private/public$
Disallow: /feed*?draft=*
Disallow: /café
Disallow: /part%2Ftwo
User-agent: CSBuddyBot
Disallow: /other # second group
Disallow: /tie
Allow: /tie
Disallow:
`)
  )
  await Promise.all(
    (['feed', 'discovery', true, false] as const).map((mode) =>
      expect(download(url('/private'), mode)).rejects.toThrow('Disallowed by robots.txt')
    )
  )
  for (const path of [
    '/private/public?q=1',
    '/other',
    '/feed.xml?draft=1',
    '/caf%C3%A9',
    '/part%2ftwo',
    '/%70rivate'
  ])
    await expect(download(url(path))).rejects.toThrow('Disallowed by robots.txt')
  expect(request).toHaveBeenCalledTimes(1)
  expect(String(request.mock.calls[0][0])).toBe('https://8.8.8.8/robots.txt')
  const headers = new Headers(request.mock.calls[0][1]?.headers)
  expect(headers.get('host')).toBe('example.org')
  expect(headers.get('user-agent')).toBe('CSBuddyBot/1.0 (+https://csbuddy.dev/bot)')
  for (const path of ['/private/public#fragment', '/tie', '/feed.xml', '/part/two']) {
    request.mockResolvedValueOnce(new Response('ok'))
    expect((await download(url(path))).bytes.length).toBe(2)
  }
  request.mockClear()
  request
    .mockResolvedValueOnce(redirect('https://blog.example.org/feed'))
    .mockResolvedValueOnce(redirect('/policy.txt'))
    .mockResolvedValueOnce(new Response('User-agent: *\nDisallow: /'))
  await expect(download(url('/start'), 'feed')).rejects.toThrow('Disallowed by robots.txt')
  expect(request.mock.calls.map(([addr]) => new URL(String(addr)).pathname)).toEqual([
    '/start',
    '/robots.txt',
    '/policy.txt'
  ])
  for (const status of [403, 429, 503]) {
    request.mockClear()
    request.mockResolvedValueOnce(new Response(null, { status }))
    for (let i = 0; i < 2; i++)
      await expect(download(url('https://s' + status + '.example.org/feed'))).rejects.toThrow(
        'HTTP ' + status
      )
    expect(request).toHaveBeenCalledTimes(1)
  }
  request.mockClear()
  request.mockResolvedValueOnce(redirect('http://127.0.0.1/'))
  await expect(download(url('https://bad.example.org/feed'))).rejects.toThrow('Invalid destination')
  expect(request).toHaveBeenCalledTimes(1)
  request.mockResolvedValueOnce(new Response('x'.repeat(512 * 1024 + 1)))
  await expect(download(url('https://large.example.org/feed'))).rejects.toThrow('Large robots.txt')
  const now = Date.now()
  const clock = spyOn(Date, 'now').mockReturnValue(now)
  try {
    const target = url('https://cache.example.org/feed')
    await checkRobots(target, async () => '')
    clock.mockReturnValue(now + 3600001)
    await expect(checkRobots(target, async () => 'User-agent: *\nDisallow: /')).rejects.toThrow(
      'Disallowed by robots.txt'
    )
  } finally {
    clock.mockRestore()
  }
} finally {
  request.mockRestore()
  dns.mockRestore()
  pause.mockRestore()
}
console.log('Verified CSBuddyBot rules, cache, redirects and failed lookups.')

const { inspector } = await import('../inspector')
const { parseRobots } = await import('../robots')
let reads = 0
const handle = inspector(async (target) => {
  reads++
  expect(target.href).toBe('https://publisher.example.org/robots.txt')
  return parseRobots(
    'User-agent: *\nDisallow: /\nUser-agent: CSBuddyBot\nDisallow: /draft\nAllow: /draft/public$\nCSBuddy-Previews: no\nCSBuddy-Excerpts: no\nCrawl-delay: 4'
  )
})
const check = (body: string) =>
  handle(new Request('http://localhost/inspect', { method: 'POST', body }))
for (const value of [
  'http://example.org',
  'localhost',
  '127.0.0.1',
  'https://[::1]/',
  'file:///tmp',
  'https://example.org:3000',
  'https://a:b@example.org',
  'https://example.org/?token=x'
])
  expect((await check(value)).status).toBe(400)
expect(reads).toBe(0)
expect(await (await check('publisher.example.org/draft/public')).json()).toMatchObject({
  rss: true,
  previews: false,
  links: true,
  delay: 4000,
  match: 'Allow: /draft/public$'
})
expect(await (await check('publisher.example.org/draft/secret')).json()).toMatchObject({
  rss: false,
  match: 'Disallow: /draft'
})
expect(reads).toBe(1)

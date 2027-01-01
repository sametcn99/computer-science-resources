import type { Shortcut } from './preferences'
const link = (name: string, domain: string) => ({ name, url: 'https://' + domain })
export const packs: Record<string, Shortcut[]> = {
  Backend: [
    link('GitHub', 'github.com/'),
    link('Docker', 'hub.docker.com/'),
    link('PostgreSQL', 'www.postgresql.org/docs/'),
    link('Redis', 'redis.io/docs/latest/'),
    link('Postman', 'www.postman.com/')
  ],
  Frontend: [
    link('MDN', 'developer.mozilla.org/en-US/'),
    link('Can I use', 'caniuse.com/'),
    link('React', 'react.dev/'),
    link('Tailwind', 'tailwindcss.com/'),
    link('Figma', 'www.figma.com/')
  ],
  DevOps: [
    link('GitHub Actions', 'docs.github.com/en/actions'),
    link('Kubernetes', 'kubernetes.io/docs/'),
    link('Grafana', 'grafana.com/'),
    link('Cloudflare', 'dash.cloudflare.com/')
  ],
  'Computer Science': [
    link('MIT OCW', 'ocw.mit.edu/'),
    link('arXiv', 'arxiv.org/'),
    link('CS50', 'cs50.harvard.edu/'),
    link('VisuAlgo', 'visualgo.net/en')
  ],
  'Competitive Programming': [
    link('LeetCode', 'leetcode.com/'),
    link('Codeforces', 'codeforces.com/'),
    link('AtCoder', 'atcoder.jp/'),
    link('CSES', 'cses.fi/problemset/')
  ]
}
export function mergeLinks(a: Shortcut[], b: Shortcut[]) {
  const next = [...a]
  const urls = new Set(a.map((item) => new URL(item.url).href))
  for (const item of b) {
    const href = new URL(item.url).href
    if (!urls.has(href)) {
      next.push(item)
      urls.add(href)
    }
  }
  return next
}
export function suggest(interests: string[]) {
  for (const subject of interests) {
    if (subject === 'Web' || subject === 'Mobile') return 'Frontend'
    if (subject === 'Infrastructure' || subject === 'Systems') return 'DevOps'
    if (subject === 'Programming') return 'Competitive Programming'
    if (subject === 'Backend' || subject === 'Databases') return 'Backend'
  }
  return 'Computer Science'
}

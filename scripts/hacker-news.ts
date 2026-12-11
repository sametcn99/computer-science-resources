// Section pages advertise the same front-page feed. Pin each stream independently.
export const hackerNews = new Map([
  ['https://news.ycombinator.com/', 'https://news.ycombinator.com/rss'],
  ...['newest', 'ask', 'show', 'jobs', 'newcomments'].map((section): [string, string] => [
    'https://news.ycombinator.com/' + section,
    'https://hnrss.org/' + section
  ])
])

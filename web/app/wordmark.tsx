import { siteName } from './shared'

export function Wordmark() {
  return <span className="csbuddy-wordmark">{siteName}</span>
}

// Only format product copy. Keep the underlying strings intact for copy actions and metadata.
export function brandText(text: string) {
  const parts = []
  let start = 0
  for (const match of text.matchAll(/\bCSBuddy\b/g)) {
    parts.push(text.slice(start, match.index), <Wordmark key={match.index} />)
    start = match.index + siteName.length
  }
  return start ? [...parts, text.slice(start)] : text
}

import { normalize, wholeWord } from '../search'
import type { Post } from './posts'

export function keywords(
  c: { fields: string[]; include: string; exclude: string; all: boolean; query?: string },
  p: Post
) {
  const fields: Record<string, string> = {
    title: p.title,
    summary: p.summary,
    source: p.source.name,
    topic: p.source.topic,
    subtopic: p.source.subtopic ?? ''
  }
  const text = ' ' + normalize(c.fields.map((k) => fields[k]).join(' ')) + ' '
  const contains = (word: string) => text.includes(wholeWord(word) ? ' ' + word + ' ' : word)
  const words = (value: string) => value.split(',').map(normalize).filter(Boolean)
  const include = words(c.include)
  return (
    normalize(c.query ?? '')
      .split(' ')
      .filter(Boolean)
      .every(contains) &&
    !words(c.exclude).some(contains) &&
    (!include.length || (c.all ? include.every(contains) : include.some(contains)))
  )
}

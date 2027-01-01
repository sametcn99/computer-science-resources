import { type Operation, requireInput, Invalid } from './operation'
export const run: Operation = ({ text, other, flags }) => {
  requireInput(
    text.length <= 1000 && other.length <= 100000,
    'Use up to 1,000 pattern characters and 100,000 text characters.'
  )
  let regex: RegExp
  try {
    regex = new RegExp(text, flags)
  } catch {
    throw new Invalid('Invalid JavaScript pattern or flags.')
  }
  const matches = regex.global ? other.matchAll(regex) : [regex.exec(other)]
  const lines = []
  let size = 0
  for (const match of matches) {
    if (!match) break
    if (lines.length >= 250 || size >= 250000) {
      lines.push('Results truncated.')
      break
    }
    const line = 'Index ' + match.index + '  ' + JSON.stringify(Array.from(match))
    lines.push(line)
    size += line.length
  }
  return lines.join('\n') || 'No matches'
}

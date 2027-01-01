import { type Operation, Invalid } from './operation'
export const run: Operation = ({ text, mode }) => {
  try {
    JSON.parse(text)
  } catch (e) {
    const match = e instanceof Error ? e.message.match(/position (\d+)/) : null
    throw new Invalid(
      'Invalid JSON' +
        (match ? ' near character ' + (Number(match[1]) + 1) : '') +
        '. Check quotes and commas.'
    )
  }
  if (mode === 'Validate') return 'Valid JSON'
  // Preserve literal number tokens, duplicate keys and escape sequences.
  const tokens = text.match(/"(?:\\[\s\S]|[^"\\])*"|[^\s"{}[\],:]+|[{}[\],:]/g) ?? []
  if (mode === 'Minify') return tokens.join('')
  const step = mode === '4 spaces' ? 4 : 2
  let depth = 0
  const newline = () => '\n' + ' '.repeat(depth * step)
  let out = ''
  for (const [i, t] of tokens.entries()) {
    if (t === '{' || t === '[') {
      depth++
      if (depth > 256) throw new Invalid('Use at most 256 levels for indentation.')
      out += t + ('}]'.includes(tokens[i + 1]) ? '' : newline())
    } else if (t === '}' || t === ']') {
      depth--
      out += ('{['.includes(tokens[i - 1]) ? '' : newline()) + t
    } else if (t === ',') out += t + newline()
    else out += t === ':' ? ': ' : t
    if (out.length > 1_000_000) throw new Invalid('Use a smaller document or minify it.')
  }
  return out
}

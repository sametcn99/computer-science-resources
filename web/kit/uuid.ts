import { type Operation, requireInput } from './operation'
export const run: Operation = ({ text, options }) => {
  const n = Number(text)
  requireInput(Number.isInteger(n) && n >= 1 && n <= 100, 'Choose between 1 and 100 identifiers.')
  return Array.from({ length: n }, () => {
    const v = crypto.randomUUID()
    return options?.format === 'Compact'
      ? v.replaceAll('-', '')
      : options?.format === 'Uppercase'
        ? v.toUpperCase()
        : v
  }).join('\n')
}

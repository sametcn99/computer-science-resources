import { type Operation, requireInput } from './operation'
export const run: Operation = ({ text }) => {
  const n = Number(text)
  requireInput(Number.isInteger(n) && n >= 1 && n <= 100, 'Choose between 1 and 100 identifiers.')
  return Array.from({ length: n }, () => crypto.randomUUID()).join('\n')
}

import { type Operation, requireInput } from './operation'
export const run: Operation = ({ text, mode }) => {
  const input = text.trim().toLowerCase()
  const radix = Number(mode)
  requireInput(
    /^[+-]?[a-z0-9]{1,4096}$/.test(input) && Number.isInteger(radix) && radix >= 2 && radix <= 36,
    'Use up to 4,096 digits and a base from 2 through 36.'
  )
  let value = 0n
  for (const digit of input.replace(/^[+-]/, '')) {
    const n = Number.parseInt(digit, 36)
    requireInput(n < radix, 'A digit is outside the selected base.')
    value = value * BigInt(radix) + BigInt(n)
  }
  if (input.startsWith('-')) value = -value
  return [2, 8, 10, 16, 36].map((base) => 'Base ' + base + '  ' + value.toString(base)).join('\n')
}

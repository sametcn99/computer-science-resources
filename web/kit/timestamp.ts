import { type Operation, requireInput } from './operation'
export const run: Operation = ({ text, mode }) => {
  const s = text.trim()
  const date = mode === 'ISO date'
  if (date) {
    requireInput(
      /^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/.test(
        s
      ),
      'Use YYYY-MM-DD or an ISO timestamp with Z or an offset.'
    )
    const check = new Date(s.slice(0, 10))
    requireInput(
      Number.isFinite(+check) && check.toISOString().slice(0, 10) === s.slice(0, 10),
      'Invalid calendar date.'
    )
  } else requireInput(/^-?\d+(?:\.\d{1,3})?$/.test(s), 'Enter a numeric Unix timestamp.')
  const ms = date ? Date.parse(s) : mode === 'Seconds' ? Math.round(Number(s) * 1000) : Number(s)
  const value = new Date(ms)
  requireInput(
    Number.isSafeInteger(ms) && Number.isFinite(+value),
    'Invalid timestamp or unsupported precision.'
  )
  return [
    'Seconds  ' + ms / 1000,
    'Milliseconds  ' + ms,
    'UTC  ' + value.toISOString(),
    'Local  ' + value.toString()
  ].join('\n')
}

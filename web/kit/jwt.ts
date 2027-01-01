import { decode } from './base64'
import { type Operation, Invalid, requireInput } from './operation'
function segment(s: string) {
  try {
    const row = JSON.parse(decode(s.replaceAll('-', '+').replaceAll('_', '/')))
    if (!row || Array.isArray(row) || typeof row !== 'object') throw new Invalid()
    return JSON.stringify(row, null, 2)
  } catch {
    throw new Invalid('Expected a Base64url encoded JSON object in both header and payload.')
  }
}
export const run: Operation = ({ text }) => {
  const parts = text.trim().split('.')
  requireInput(
    parts.length === 3 && parts.every((part) => /^[a-zA-Z0-9_-]*$/.test(part)),
    'Expected a compact three-part JWT.'
  )
  return (
    'Signature unverified\n\nHeader\n' + segment(parts[0]) + '\n\nPayload\n' + segment(parts[1])
  )
}

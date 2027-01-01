import { type Operation, Invalid } from './operation'
export const run: Operation = ({ text, mode }) => {
  try {
    return mode === 'Decode' ? decodeURIComponent(text) : encodeURIComponent(text)
  } catch {
    throw new Invalid('Invalid percent encoding or incomplete Unicode sequence.')
  }
}

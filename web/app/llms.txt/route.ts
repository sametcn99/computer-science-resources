import { indexText } from '../agent-content'
export const dynamic = 'force-static'
export function GET() {
  return new Response(indexText() + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  })
}

import { archive, indexText, links } from '../agent-content'
export const dynamic = 'force-static'
export function GET() {
  return new Response(indexText() + '\n\n## All resources\n\n' + links(archive.rows) + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  })
}

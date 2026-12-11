import { cards } from '../../social'
import { renderCard } from '../render'

export const dynamic = 'force-static'
// Render on first share, then reuse the generated PNG for this content hash.
export function generateStaticParams() {
  return []
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const card = cards.get((await params).id)
  if (!card) return new Response(null, { status: 404 })
  return renderCard(card)
}

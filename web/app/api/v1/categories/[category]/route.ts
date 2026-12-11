import { categoryRecord } from '../../../../category-record'
import { sections } from '../../../../catalog'
export async function GET(
  _request: Request,
  context: RouteContext<'/api/v1/categories/[category]'>
) {
  const { category } = await context.params
  const section = sections.find((s) => s.id === category)
  if (!section) return Response.json({ error: 'Unknown category.' }, { status: 404 })
  return Response.json(categoryRecord(section))
}

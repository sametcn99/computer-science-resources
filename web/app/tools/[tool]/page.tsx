import { notFound } from 'next/navigation'
import { enabled } from '../../discovery/features'
import Directory from '../directory'
import { isTool, toolIds, tools } from '../registry'
type Props = { params: Promise<{ tool: string }> }
export const dynamicParams = false
export function generateStaticParams() {
  return toolIds.map((tool) => ({ tool }))
}
export async function generateMetadata({ params }: Props) {
  const { tool } = await params
  const item = tools.find((t) => t[0] === tool)
  return {
    title: (item?.[1] ?? 'Tool') + ' | CSBuddy',
    description: item?.[2],
    robots: { index: false, follow: false }
  }
}
export default async function Page({ params }: Props) {
  const { tool } = await params
  if (!enabled('tools') || !isTool(tool)) notFound()
  return <Directory id={tool} />
}

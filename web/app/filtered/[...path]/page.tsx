import { CatalogPage, resolve } from '../../catalog-page'
import { metadataFor } from '../../seo'
import { notFound } from 'next/navigation'

export const dynamic = 'force-dynamic'
type Props = {
  params: Promise<{ path: string[] }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}
export async function generateMetadata(props: Props) {
  const entry = await resolve(props)
  if (!entry) notFound()
  const privateList = (await props.searchParams).__private === '1'
  const meta = metadataFor({ ...entry, noindex: privateList })
  return { ...meta, alternates: undefined, robots: undefined }
}
export default async function Page({ params, searchParams }: Props) {
  const key = (await searchParams).__private
  if (key !== '1' && key !== '0') notFound()
  return <CatalogPage params={params} variant={key === '1' ? 'private' : 'sorted'} />
}

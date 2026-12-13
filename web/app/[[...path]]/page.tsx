import type { Metadata } from 'next'
import { pages, legacyPages } from '../catalog'
import { CatalogPage, resolve } from '../catalog-page'
import { homeInfo } from '../home'
import { metadataFor } from '../seo'

type Props = { params: Promise<{ path?: string[] }> }
export const revalidate = 300
export const dynamicParams = false
export function generateStaticParams() {
  return ['/resources', ...pages.keys(), ...legacyPages.keys()].map((path) => ({
    path: path.split('/').filter(Boolean)
  }))
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const entry = await resolve(props)
  if (!entry) return metadataFor(homeInfo)
  // Archive owns these two tags across client-side filter and history changes.
  return { ...metadataFor(entry), alternates: undefined, robots: undefined }
}
export default function Page(props: Props) {
  return <CatalogPage {...props} />
}

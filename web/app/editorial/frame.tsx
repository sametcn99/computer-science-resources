import type { ReactNode } from 'react'
import { all, sections } from '../catalog'
import { Shell } from '../library'
import { schemaPage } from '../seo'

export const heading = 'text-[clamp(30px,4vw,56px)] leading-[1.05] tracking-[-.055em] font-[570]'
export const overline = 'font-mono text-[11px] font-semibold uppercase tracking-[.17em]'
export const action =
  'inline-flex w-fit gap-2 rounded-full px-5 py-3 font-semibold motion-safe:transition-transform hover:-translate-y-0.5'
export function EditorialPage({
  path,
  title,
  description,
  children
}: {
  path: string
  title: string
  description: string
  children: ReactNode
}) {
  const schema = {
    ...schemaPage(path, path, title, description, [
      { name: 'All resources', path: '/' },
      { name: title, path }
    ]),
    '@type': path === '/about' ? 'AboutPage' : 'WebPage'
  }
  return (
    <Shell fullWidth collection={{ base: path }} sections={sections} total={all.length}>
      <div className="mx-auto max-w-[1440px] px-[clamp(16px,4.5vw,72px)] pb-16 [&_[id]]:scroll-mt-[145px]">
        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Escaped JSON-LD.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
        />
        <nav
          aria-label="Project pages"
          className="flex gap-5 py-4 font-mono text-xs text-(--soft) [&_a]:py-1 [&_a:hover]:text-white [&_[aria-current]]:text-(--slate-12)"
        >
          {[
            ['/about', 'About'],
            ['/agents', 'Agent guide'],
            ['/api-reference', 'API reference'],
            ['/sponsor', 'Sponsorship']
          ].map(([href, label]) => (
            <a key={href} href={href} aria-current={path === href ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </nav>
        {children}
      </div>
    </Shell>
  )
}

import { ChevronRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function Panel({
  icon: Icon,
  title,
  href,
  tone = 'mint',
  children
}: {
  icon: LucideIcon
  title: string
  href?: string
  tone?: string
  children: ReactNode
}) {
  return (
    <section className={'shelf ' + tone}>
      <div className="shelf-top">
        <h2>
          <span className="tile">
            <Icon />
          </span>
          {title}
        </h2>
        {href && (
          <a className="see" href={href} aria-label={'View all ' + title.toLowerCase()}>
            View all <ChevronRight />
          </a>
        )}
      </div>
      {children}
    </section>
  )
}

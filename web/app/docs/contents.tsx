'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'
import { brandText } from '../wordmark'

export function Contents({
  sections,
  children
}: {
  sections: { id: string; label: string }[]
  children: ReactNode
}) {
  const sidebar = useRef<HTMLElement>(null)
  const [active, setActive] = useState('')

  useEffect(() => {
    const headings = Array.from(document.querySelectorAll<HTMLElement>('article h2[id]'))
    if (!headings.length) return
    let frame = 0
    function update() {
      frame = 0
      // Match the anchor offset used by EditorialPage, including subpixel rounding.
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      const line = padding + parseFloat(getComputedStyle(headings[0]).scrollMarginTop) + 2
      const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      let current = headings[0]
      for (const heading of headings) {
        if (!end && heading.getBoundingClientRect().top > line) break
        current = heading
      }
      setActive(current.id)
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(document.body)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    update()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])

  useEffect(() => {
    // Keep long outlines in view without scrolling the article itself.
    const panel = sidebar.current
    const link = panel?.querySelector<HTMLElement>(`a[href="#${CSS.escape(active)}"]`)
    if (!panel || !link || !panel.clientHeight) return
    const top = link.offsetTop - panel.scrollTop
    if (top < 0) panel.scrollTop += top
    else if (top + link.offsetHeight > panel.clientHeight)
      panel.scrollTop += top + link.offsetHeight - panel.clientHeight
  }, [active])

  const links = (
    <nav aria-label="On this page" className="grid gap-3 text-sm leading-snug text-(--slate-11)">
      {sections.map(({ id, label }) => (
        <a
          key={id}
          href={'#' + id}
          aria-current={active === id ? 'location' : undefined}
          className="hover:text-(--mint-11) aria-[current=location]:text-(--mint-11) motion-safe:transition-colors"
        >
          <span>{brandText(label)}</span>
        </a>
      ))}
    </nav>
  )
  return (
    <>
      <details className="mt-5 lg:hidden rounded-xl bg-(--slate-3) p-4">
        <summary className="cursor-pointer text-sm open:mb-4">On this page</summary>
        <div className="pt-4">{links}</div>
      </details>
      <aside
        ref={sidebar}
        className="hidden lg:block col-start-2 row-start-1 sticky top-[140px] max-h-[calc(100vh-170px)] overflow-y-auto mt-8 border-0 border-l border-solid border-(--slate-6) pl-5"
      >
        {children}
        {links}
      </aside>
    </>
  )
}

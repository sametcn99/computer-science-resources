import { ArrowRight, BookOpen, LibraryBig, Rss } from 'lucide-react'
import { all, sections } from './catalog'
import { Shell } from './library'
import { SiteLink } from './navigation'
import { siteLogoPath, siteName } from './shared'

export const metadata = {
  title: 'Page not found | ' + siteName,
  description:
    'Search the CSBuddy archive or browse resources by subject to find courses, labs and exercises.'
}

function MissingIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 520 230"
      className="w-full! max-w-[480px] h-auto! stroke-none! motion-safe:animate-art-arrive"
    >
      <defs>
        <radialGradient id="missing-glow">
          <stop stopColor="#52eaca" stopOpacity=".16" />
          <stop offset="1" stopColor="#52eaca" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="missing-ink" x2="0" y2="1">
          <stop stopColor="#c4faee" />
          <stop offset="1" stopColor="#6ddac2" />
        </linearGradient>
        <linearGradient id="missing-lens" x2="1" y2="1">
          <stop stopColor="#31534d" />
          <stop offset="1" stopColor="#102523" />
        </linearGradient>
        <pattern id="missing-grid" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" fill="#91e3ce" opacity=".24" />
        </pattern>
        <path
          id="missing-four"
          fillRule="evenodd"
          d="M0 91 61 0H99V85H117V111H99V139H67V111H0ZM33 85H67V33Z"
        />
        <path id="missing-star" d="M0 -10Q1 -1 10 0Q1 1 0 10Q-1 1 -10 0Q-1 -1 0 -10" />
      </defs>
      <ellipse cx="260" cy="114" rx="258" ry="115" fill="url(#missing-glow)" />
      <ellipse cx="260" cy="114" rx="242" ry="105" fill="url(#missing-grid)" />
      <g fill="#25574f">
        <use href="#missing-four" x="54" y="54" />
        <use href="#missing-four" x="350" y="54" />
      </g>
      <g fill="url(#missing-ink)">
        <use href="#missing-four" x="54" y="48" />
        <use href="#missing-four" x="350" y="48" />
      </g>
      <g strokeLinecap="round">
        <path d="M304 165 342 204" stroke="#235c50" strokeWidth="23" />
        <path d="M304 161 342 200" stroke="#7ee3cb" strokeWidth="21" />
        <path d="M320 172 342 194" stroke="#bcfae9" strokeWidth="4" />
        <circle cx="258" cy="119" r="64" fill="#183831" stroke="#265951" strokeWidth="14" />
        <circle
          cx="258"
          cy="113"
          r="64"
          fill="url(#missing-lens)"
          stroke="url(#missing-ink)"
          strokeWidth="14"
        />
        <path
          d="M212 99a49 49 0 0 1 34-33"
          stroke="#b4f7ea"
          strokeWidth="4"
          fill="none"
          opacity=".5"
        />
        <g transform="translate(219.6 74.6) scale(1.6)">
          <use href={siteLogoPath + '#shelf'} />
          <g transform="translate(23 36) rotate(-90)" className="motion-safe:animate-book-teal">
            <use href={siteLogoPath + '#book-teal'} x="-8" y="-24.5" />
          </g>
          <g transform="translate(24 25.5) rotate(-90)" className="motion-safe:animate-book-mint">
            <use href={siteLogoPath + '#book-mint'} x="-21.5" y="-20.5" />
          </g>
          <g transform="translate(26 15) rotate(-74)" className="motion-safe:animate-book-violet">
            <use href={siteLogoPath + '#book-violet'} x="-37" y="-24" />
          </g>
        </g>
      </g>
      <g fill="#f2c786">
        <use href="#missing-star" transform="translate(73 64) scale(1.35)" />
        <use href="#missing-star" x="344" y="40" />
        <use href="#missing-star" x="460" y="185" />
      </g>
    </svg>
  )
}

export default function Missing() {
  return (
    <Shell fullWidth collection={{ base: '/404' }} sections={sections} total={all.length}>
      <section
        aria-labelledby="missing-title"
        className="mx-auto flex min-h-[calc(100svh-75px)] max-700:min-h-[calc(100svh-114px)] max-w-[660px] flex-col items-center justify-center px-5 pt-10 pb-[clamp(60px,10vh,130px)] text-center"
      >
        <MissingIllustration />
        <h1
          id="missing-title"
          className="mt-4! text-[clamp(32px,5vw,56px)]! tracking-[-.055em]! leading-[1.1]!"
        >
          <span className="sr-only">404 — </span>Page not found
        </h1>
        <p className="mt-4! max-w-[43ch] text-[clamp(15px,1.6vw,17px)] leading-relaxed text-(--slate-11)">
          This page may have moved or the link may be out of date. Search above or browse the
          archive by subject.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3 max-480:w-full max-480:flex-col [&_a]:min-h-12 [&_a]:justify-center [&_a]:gap-2.5 [&_a]:rounded-xl [&_a]:px-5 [&_a]:font-semibold [&_a]:motion-safe:transition-colors">
          <SiteLink
            href="/resources"
            className="bg-(--mint-9) text-[#092c26]! hover:bg-(--mint-10)"
          >
            Browse all resources <ArrowRight />
          </SiteLink>
          <a
            href="/about#catalog"
            className="bg-(--slate-3) border border-solid border-(--slate-6) hover:bg-(--slate-4)"
          >
            <LibraryBig /> Subject index
          </a>
        </div>
        <nav
          aria-label="More destinations"
          className="mt-6 flex items-center gap-5 text-sm text-(--slate-11) [&_a]:min-h-10 [&_a]:gap-2 [&_a:hover]:text-(--mint-11) [&_svg]:size-4"
        >
          <SiteLink href="/rss">
            <Rss /> RSS Feed
          </SiteLink>
          <span aria-hidden="true" className="size-1 rounded-full bg-(--slate-7)" />
          <a href="/docs">
            <BookOpen /> Documentation
          </a>
        </nav>
      </section>
    </Shell>
  )
}

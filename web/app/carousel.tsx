'use client'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, TrendingUp } from 'lucide-react'
import { animate } from 'motion/mini'
import { Mark } from './mark'
import { label } from './library'
import { SiteLink } from './navigation'
import { resourcePath, type Entry } from './shared'
import './carousel.css'

const slideInterval = 4000
const colors = ['#76aaff', '#ffc16a', '#9e92ff', '#67deb5', '#ff8989']
const tints: Record<string, string> = {
  leetcode: '#ffaf46',
  hackerrank: '#55dd90',
  coursera: '#669eff',
  freecodecamp: '#ab9bff',
  tryhackme: '#ff8581',
  w3schools: '#56d899',
  owasp: '#a9acff'
}

function Wave() {
  return (
    <svg
      className="wave"
      aria-hidden="true"
      viewBox="0 0 640 240"
      preserveAspectRatio="none"
      fill="none"
    >
      {Array.from({ length: 30 }, (_, i) => {
        const path = `M0 ${125 + i * 4} C 152 ${245 + i * 2}, 182 ${-65 + i * 5}, 355 ${89 + i * 3} S 528 ${241 - i * 6}, 665 ${30 + i * 4}`
        return <path key={path} d={path} />
      })}
    </svg>
  )
}

export default function Carousel({ picks }: { picks: Entry[] }) {
  const [{ index, direction }, setSlide] = useState({ index: 0, direction: 0 })
  const [running, setRunning] = useState(false)
  const [hover, setHover] = useState(false)
  const slides = useRef<HTMLDivElement>(null)
  const emblem = useRef<HTMLDivElement>(null)
  const activeLink = useRef<HTMLAnchorElement>(null)
  const refocus = useRef(false)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const multiple = picks.length > 1
  const [visible, setVisible] = useState(true)
  const playing = running && !hover && multiple && visible
  const current = picks[index]
  const domain = new URL(current.url).hostname.replace(/^www\./, '').split('.')[0]
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setRunning(!motion.matches)
    sync()
    motion.addEventListener('change', sync)
    return () => motion.removeEventListener('change', sync)
  }, [])
  useEffect(() => {
    const sync = () => setVisible(!document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])
  useLayoutEffect(() => {
    const slide = slides.current?.children[index]
    const mark = emblem.current
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!direction || preference.matches || !slide?.animate || !mark) return

    const text = animate(
      slide.querySelectorAll('.pick-title, p, .pick-meta'),
      { opacity: [0.55, 1], transform: [`translateX(${direction * 15}px)`, 'translateX(0)'] },
      { duration: 0.24, ease: [0.2, 0.7, 0.3, 1] }
    )
    const logo = animate(
      mark,
      {
        opacity: [0.6, 1],
        transform: [
          `translateX(${direction * 12}px) rotate(${direction * 6}deg) scale(0.88)`,
          'translateX(0) rotate(0deg) scale(1)'
        ]
      },
      { duration: 0.31, ease: [0.16, 1, 0.3, 1] }
    )
    function cancel() {
      text.cancel()
      logo.cancel()
    }
    preference.addEventListener('change', cancel)
    return () => {
      preference.removeEventListener('change', cancel)
      cancel()
    }
  }, [index, direction])
  // biome-ignore lint/correctness/useExhaustiveDependencies: Restore focus after the active slide changes.
  useEffect(() => {
    if (refocus.current) activeLink.current?.focus({ preventScroll: true })
    refocus.current = false
  }, [index])
  function select(n: number) {
    setRunning(false)
    setSlide((slide) => {
      const next = (n + picks.length) % picks.length
      return next === slide.index ? slide : { index: next, direction: n < slide.index ? -1 : 1 }
    })
  }
  return (
    <section
      className="spotlight"
      aria-label="Popular resources"
      aria-roledescription="carousel"
      style={{ '--tint': tints[domain] ?? colors[index % colors.length] } as CSSProperties}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHover(true)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') setHover(false)
      }}
      onFocus={(e) => {
        if (e.target.matches(':focus-visible')) setRunning(false)
      }}
      onKeyDown={(e) => {
        if (multiple && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
          e.preventDefault()
          refocus.current = e.target === activeLink.current
          select(index + (e.key === 'ArrowLeft' ? -1 : 1))
        }
      }}
      onTouchStart={(e) => {
        const t = e.touches[0]
        touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return
        const dx = e.changedTouches[0].clientX - touch.current.x
        const dy = e.changedTouches[0].clientY - touch.current.y
        touch.current = null
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5)
          select(index + (dx < 0 ? 1 : -1))
      }}
    >
      <div className="spotlight-art" aria-hidden="true">
        <Wave />
        <div className="emblem" key={current.slug} ref={emblem}>
          <Mark row={current} />
        </div>
      </div>
      <div className="spotlight-label">
        <TrendingUp />
        Popular picks
      </div>
      <div
        className="slides"
        ref={slides}
        aria-live={playing ? 'off' : 'polite'}
        aria-atomic="true"
      >
        {picks.map((row, i) => (
          <div
            className="slide"
            key={row.slug}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${picks.length}`}
            aria-hidden={i !== index}
          >
            <h2>
              <SiteLink
                ref={i === index ? activeLink : undefined}
                className="pick-link"
                href={resourcePath(row)}
                tabIndex={i === index ? 0 : -1}
              >
                <span className="pick-title">
                  {row.name}
                  <ArrowRight aria-hidden="true" />
                </span>
              </SiteLink>
            </h2>
            <p>{row.description}</p>
            <div className="pick-meta">
              <span className={'badge ' + row.price}>{label(row.price)}</span>
              {row.topic}
            </div>
          </div>
        ))}
      </div>
      {multiple && (
        <div className="slide-controls">
          <button type="button" aria-label="Previous resource" onClick={() => select(index - 1)}>
            <ChevronLeft />
          </button>
          <div className="slide-dots">
            {picks.map((row, i) => (
              <button
                key={row.slug}
                type="button"
                aria-label={'Show ' + row.name}
                aria-current={i === index ? 'true' : undefined}
                onClick={() => select(i)}
              >
                {i === index && (
                  <span className="pick-track" aria-hidden="true">
                    <span
                      className="pick-progress"
                      style={{
                        animationDuration: slideInterval + 'ms',
                        animationPlayState: playing ? 'running' : 'paused'
                      }}
                      onAnimationEnd={() =>
                        setSlide({ index: (i + 1) % picks.length, direction: 1 })
                      }
                    />
                  </span>
                )}
              </button>
            ))}
          </div>
          <button type="button" aria-label="Next resource" onClick={() => select(index + 1)}>
            <ChevronRight />
          </button>
          <button
            className="rotate"
            type="button"
            aria-label={running ? 'Pause slideshow' : 'Play slideshow'}
            onClick={() => setRunning(!running)}
          >
            {running ? <Pause /> : <Play />}
          </button>
        </div>
      )}
    </section>
  )
}

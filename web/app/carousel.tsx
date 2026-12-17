'use client'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, TrendingUp } from 'lucide-react'
import { animate } from 'motion/mini'
import { featureBanner } from './feature-banner'
import { SpotlightWave } from './spotlight-wave'
import { Mark } from './mark'
import { PriceBadge } from './library'
import { SiteLink } from './navigation'
import { resourcePath, type Entry } from './shared'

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
      className={`spotlight ${featureBanner}
        [border:1px_solid_color-mix(in_srgb,var(--tint)_22%,var(--slate-3))]
        [background:radial-gradient(ellipse_45%_150%_at_78%_35%,color-mix(in_srgb,var(--tint)_18%,transparent),transparent),linear-gradient(105deg,var(--slate-2)_14%,color-mix(in_srgb,var(--tint)_6%,var(--slate-1)))]
        overflow-hidden [touch-action:pan-y_pinch-zoom]
        motion-safe:[transition:--tint_260ms_ease-out]`}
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
      <div
        className="spotlight-art absolute inset-[0_0_0_39%] pointer-events-none z-[-1] [&::before]:[content:''] [&::before]:absolute
          [&::before]:inset-0
          [&::before]:[background:radial-gradient(circle,color-mix(in_srgb,var(--tint)_23%,transparent)_0.85px,transparent_1px)_0_0/16px_16px]
          [&::before]:mask-[linear-gradient(90deg,transparent,#000_58%)] @max-[680px]:left-[61%]"
        aria-hidden="true"
      >
        <SpotlightWave />
        <div
          className="emblem absolute left-[62%] top-[42%] w-[clamp(86px,10cqw,110px)] aspect-[1] [translate:-50%_-50%] rotate-[9deg] grid
            place-items-center rounded-[24%]
            [background:linear-gradient(135deg,color-mix(in_srgb,var(--tint)_16%,#16181d),#121418)]
            [border:1px_solid_color-mix(in_srgb,var(--tint)_52%,#202227)]
            [box-shadow:inset_0_2px_2px_#ffffff15,0_5px_0_-1px_#17191d,0_6px_0_0_color-mix(in_srgb,var(--tint)_34%,#131518),0_16px_30px_#0007,0_0_48px_color-mix(in_srgb,var(--tint)_20%,transparent)]
            [&_:is(.brand,.initial)]:text-[42px] [&_:is(.brand,.initial)]:text-(--tint)
            [&_:is(.brand,.initial)]:[background:none] [&_:is(.brand,.initial)]:leading-none [&_:is(.brand,.initial)]:size-[57%]
            @max-[680px]:left-[60%] @max-[680px]:top-[36%] @max-[680px]:w-[clamp(56px,17cqw,85px)]"
          key={current.slug}
          ref={emblem}
        >
          <Mark row={current} />
        </div>
      </div>
      <div
        className="spotlight-label flex items-center text-(--tint) gap-[8px] text-[11px] tracking-[1.3px] uppercase font-[670]
          min-h-[25px] mb-[5px] @max-[680px]:min-h-0 [&_svg]:stroke-[2.2] [&_svg]:size-[16px] @max-[680px]:mb-[6px]"
      >
        <TrendingUp />
        Popular picks
      </div>
      <div
        className="slides grid flex-1"
        ref={slides}
        aria-live={playing ? 'off' : 'polite'}
        aria-atomic="true"
      >
        {picks.map((row, i) => (
          <div
            className="slide [grid-area:1/1] min-w-0 w-[59%] max-w-[570px] flex flex-col wrap-anywhere [&[aria-hidden=true]]:invisible
              [&[aria-hidden=true]]:pointer-events-none [&_h2]:text-[clamp(22px,2.6cqw,28px)] [&_h2]:font-[660]
              [&_h2]:leading-[1.22] [&_h2]:tracking-[-0.85px]
              @max-[680px]:w-full @max-[680px]:[&_h2]:max-w-[74%] @max-[680px]:[&_h2]:text-[clamp(19px,6cqw,22px)]"
            key={row.slug}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${picks.length}`}
            aria-hidden={i !== index}
          >
            <h2>
              <SiteLink
                ref={i === index ? activeLink : undefined}
                className="pick-link inline [&::after]:[content:''] [&::after]:absolute [&::after]:inset-0 [&::after]:rounded-[18px]
                  focus-visible:[outline:0] [&:focus-visible::after]:[outline:2px_solid_var(--accent)]
                  [&:focus-visible::after]:-outline-offset-4 [&_svg]:inline-block [&_svg]:align-[-1px] [&_svg]:ml-[9px]
                  [&_svg]:text-(--tint) [&_svg]:size-[20px]"
                href={resourcePath(row)}
                tabIndex={i === index ? 0 : -1}
              >
                <span className="pick-title line-clamp-2 max-w-full" title={row.name}>
                  {row.name}
                  <ArrowRight aria-hidden="true" />
                </span>
              </SiteLink>
            </h2>
            {/* Reserve one line, then show a second when the title leaves enough space. */}
            <div className="flex-1 [container-type:size] min-h-[1.45em] my-[5px] text-[14px] text-[#c5c9d0] pointer-events-none @max-[680px]:max-w-[74%] @max-[680px]:text-[13px] @max-[680px]:my-[2px]">
              <p className="line-clamp-2 leading-[1.45] [@container(height<2.9em)]:line-clamp-1">
                {row.description}
              </p>
            </div>
            <div className="pick-meta flex items-center mt-auto gap-[11px] text-[12px] text-(--soft)">
              <PriceBadge price={row.price} />
              <span className="truncate" title={row.topic}>
                {row.topic}
              </span>
            </div>
          </div>
        ))}
      </div>
      {multiple && (
        <div
          className="slide-controls flex items-center absolute right-[20px] bottom-[16px] gap-[5px] [&_button]:text-(--slate-12)
            [&_button]:rounded-[7px] [&_button]:size-[32px] [&_button:hover]:[background:#ffffff12]
            [&_button:focus-visible]:outline-offset-0 motion-safe:[&>button_svg]:[transition:transform_180ms_ease-out]
            motion-safe:[&>button:is(:hover,:focus-visible)_svg]:transform-[scale(1.14)] @max-[680px]:relative
            @max-[680px]:bottom-auto @max-[680px]:right-auto @max-[680px]:justify-center @max-[680px]:mt-[3px]
            @max-[680px]:[&_button]:h-[36px]"
        >
          <button type="button" aria-label="Previous resource" onClick={() => select(index - 1)}>
            <ChevronLeft />
          </button>
          <div
            className="slide-dots flex items-center [&_button]:w-[24px] [&_button::after]:[content:''] [&_button::after]:w-[19px]
              [&_button::after]:transform-[scaleX(0.37)] [&_button::after]:h-[7px] [&_button::after]:rounded-[10px]
              [&_button::after]:[background:#ffffff80] [&_[aria-current]::after]:hidden
              motion-safe:[&_button::after]:[transition:transform_180ms_ease-out,background-color_180ms_ease]"
          >
            {picks.map((row, i) => (
              <button
                key={row.slug}
                type="button"
                aria-label={'Show ' + row.name}
                aria-current={i === index ? 'true' : undefined}
                onClick={() => select(i)}
              >
                {i === index && (
                  <span
                    className="pick-track w-[19px] h-[7px] overflow-hidden rounded-[10px] [background:color-mix(in_srgb,var(--tint)_45%,transparent)]"
                    aria-hidden="true"
                  >
                    <span
                      className="pick-progress block h-full [background:var(--tint)] origin-[left] animate-pick-progress"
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
            className="rotate [.slide-controls_&_svg]:fill-[currentColor] [.slide-controls_&_svg]:size-[14px]
              @max-[680px]:[.slide-controls_&]:absolute @max-[680px]:[.slide-controls_&]:right-0"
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

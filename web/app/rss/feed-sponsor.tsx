'use client'

import { useId } from 'react'
import { brandText } from '../wordmark'
import { usePreviewRotation } from '../source-stacks'
import { ArrowUpRight, Megaphone, Sparkles } from 'lucide-react'
import { SiteLink } from '../navigation'
import { rssSponsorPath } from '../shared'
import { SpotlightWave } from '../spotlight-wave'

const slogans = [
  'Invite developers to your next workshop.',
  'Help developers discover your tool.',
  'Find readers for your engineering blog.',
  'Open applications for a CS scholarship.',
  'Find contributors for an open source project.'
]

function SponsorSlogan() {
  const { element, active } = usePreviewRotation<HTMLParagraphElement>(slogans.length)
  return (
    <p ref={element} className="grid">
      {slogans.map((text, index) => (
        <span
          key={text}
          className={`[grid-area:1/1] ${index === active ? 'motion-safe:animate-stack-preview-in' : 'invisible'}`}
        >
          {brandText(text)}
        </span>
      ))}
    </p>
  )
}

export function FeedSponsor({
  view,
  example
}: {
  view: 'grid' | 'list' | 'compact'
  example?: { title: string; description?: string }
}) {
  const titleId = useId()
  const Title = example ? 'strong' : 'h2'
  return (
    <li
      className="feed-sponsor [--sponsor-accent:#ba9cf9] [--sponsor-ink:#f7f0ff] [--sponsor-tile:48px] [--sponsor-art-inset:12%]
        [--sponsor-clearance:74px] flex min-w-0 [&[data-density=list]]:[--sponsor-tile:55px]
        [&[data-density=list]]:[--sponsor-art-inset:24%] [&[data-density=list]]:[--sponsor-clearance:95px]
        [&[data-density=compact]]:[--sponsor-tile:29px] [&[data-density=compact]]:[--sponsor-art-inset:55px]
        [&[data-density=compact]]:[--sponsor-clearance:78px]"
      data-density={view}
    >
      <SiteLink
        className="feed-sponsor-link relative isolate flex flex-1 items-center min-w-0 min-h-[188px] overflow-hidden
          p-[18px_16px_18px_20px] [border:1px_solid_#593f7f] rounded-[13px] text-(--sponsor-ink)
          [background:radial-gradient(ellipse_at_85%_38%,#6945a34f,transparent_62%),linear-gradient(115deg,#171422_24%,#231735_100%)]
          [&:is(:hover,:focus-visible)]:border-(--sponsor-accent) [&:is(:hover,:focus-visible)]:[text-decoration:none]
          focus-visible:[outline:2px_solid_var(--sponsor-accent)] focus-visible:outline-offset-2
          [.feed-sponsor[data-density=list]_&]:min-h-[112px] [.feed-sponsor[data-density=list]_&]:py-[12px]
          [.feed-sponsor[data-density=compact]_&]:min-h-[52px] [.feed-sponsor[data-density=compact]_&]:p-[6px_14px]
          [.feed-sponsor[data-density=compact]_&]:rounded-[9px] motion-safe:[transition:border-color_200ms_ease]"
        href={example ? '#request' : rssSponsorPath}
        aria-labelledby={titleId}
        aria-describedby={example ? 'preview-note' : undefined}
      >
        <div
          className="feed-sponsor-copy z-1 max-w-[calc(100%-var(--sponsor-clearance))] [&_.feed-sponsor-title]:m-[8px_0_0] [&_.feed-sponsor-title]:text-(--sponsor-ink)
            [&_.feed-sponsor-title]:text-[21px] [&_.feed-sponsor-title]:font-[680] [&_.feed-sponsor-title]:tracking-[-0.035em] [&_.feed-sponsor-title]:leading-[1.15] [&_p]:max-w-[48ch]
            [&_p]:m-[6px_0_0] [&_p]:text-[#d0c1e9] [&_p]:text-[13px] [&_p]:leading-[1.45]
            [.feed-sponsor[data-density=list]_&_.feed-sponsor-title]:text-[19px] [.feed-sponsor[data-density=compact]_&_.feed-sponsor-title]:mt-[3px]
            [.feed-sponsor[data-density=compact]_&_.feed-sponsor-title]:text-[14px]"
        >
          <span
            className="feed-sponsor-label inline-flex items-center gap-[5px] p-[3px_7px] [border:1px_solid_#7856a97a] rounded-[5px]
              [background:#291d3d] text-[#e1d1fc] text-[10px] font-[680] tracking-[0.035em] leading-[1.2]
              [&_svg]:text-(--sponsor-accent) [&_svg]:size-[12px] [.feed-sponsor[data-density=compact]_&]:p-0
              [.feed-sponsor[data-density=compact]_&]:[border:0] [.feed-sponsor[data-density=compact]_&]:[background:transparent]"
          >
            <Sparkles aria-hidden="true" /> Sponsored
          </span>
          <Title className="feed-sponsor-title block" id={titleId}>
            {example?.title ?? 'Sponsor this spot'}
          </Title>
          {view !== 'compact' && (example ? <p>{example.description}</p> : <SponsorSlogan />)}
        </div>
        <span
          className="feed-sponsor-art absolute z-[-1] inset-[0_0_0_39%] pointer-events-none
            [background:radial-gradient(circle,#c7aafa48_1px,transparent_1.35px)_center/12px_12px]
            mask-[linear-gradient(90deg,transparent,#000_35%)]"
          aria-hidden="true"
        >
          <SpotlightWave />
          <span
            className="feed-sponsor-emblem absolute top-[46%] right-(--sponsor-art-inset) grid w-(--sponsor-tile) aspect-[1]
              place-items-center transform-[translateY(-50%)_rotate(-12deg)] [border:1px_solid_#aa84e4] rounded-[25%]
              [background:linear-gradient(145deg,#62448b,#211632)] text-[#e9d8ff]
              [box-shadow:inset_0_1px_0_#ffffff36,2px_3px_0_#281b3b,3px_4px_0_#8466ac,5px_6px_0_#281b3b,6px_7px_0_#634b82,0_13px_22px_#0c061977,0_0_35px_#aa7ef84a]
              [&_svg]:size-[54%] [.feed-sponsor[data-density=compact]_&]:top-[48%]
              [.feed-sponsor[data-density=compact]_&]:[box-shadow:inset_0_1px_#ffffff30,2px_2px_#72529a]
              motion-safe:[transition:transform_360ms_cubic-bezier(0.2,0.75,0.2,1)]
              motion-safe:[.feed-sponsor-link:is(:hover,:focus-visible)_&]:transform-[translateY(-55%)_rotate(3deg)_scale(1.07)]"
          >
            <Megaphone />
          </span>
        </span>
        <span
          className="feed-sponsor-arrow absolute right-[12px] bottom-[12px] grid place-items-center [border:1px_solid_#c5a8ff3d]
            rounded-[8px] [background:#231632] text-[#e7d8ff] size-[30px] [&_svg]:size-[15px]
            [.feed-sponsor-link:is(:hover,:focus-visible)_&]:border-[#cfb2ff]
            [.feed-sponsor-link:is(:hover,:focus-visible)_&]:[background:#e1cdfd]
            [.feed-sponsor-link:is(:hover,:focus-visible)_&]:text-[#2b1940] [.feed-sponsor[data-density=compact]_&]:top-[50%]
            [.feed-sponsor[data-density=compact]_&]:bottom-auto
            [.feed-sponsor[data-density=compact]_&]:transform-[translateY(-50%)]
            motion-safe:[&_svg]:[transition:transform_220ms_ease]
            motion-safe:[.feed-sponsor-link:is(:hover,:focus-visible)_&_svg]:transform-[translate(1px,-1px)]"
          aria-hidden="true"
        >
          <ArrowUpRight />
        </span>
      </SiteLink>
    </li>
  )
}

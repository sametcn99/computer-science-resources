import { ArrowUpRight, Database, Terminal } from 'lucide-react'
import { featureBanner } from '../feature-banner'
import { SiteLink } from '../navigation'
import { resourcesSponsorPath } from '../shared'
import { Wordmark } from '../wordmark'

export function ResourceSponsor({ preview = false }: { preview?: boolean }) {
  return (
    <SiteLink
      className={`sponsor-card ${featureBanner} items-start! justify-between gap-2
              [border:1px_solid_#46375f] [background:linear-gradient(105deg,#191623_30%,#252039_100%)]
              [&::before]:[content:''] [&::before]:absolute [&::before]:inset-0 [&::before]:z-[-1] [&::before]:rounded-[inherit]
              [&::before]:[background:radial-gradient(ellipse_at_78%_45%,#9169c640,transparent_77%)] [&::before]:opacity-[0]
              [&::before]:pointer-events-none [&:is(:hover,:focus-visible)]:border-[#9a7dc9]
              [&:is(:hover,:focus-visible)::before]:opacity-[1]
              motion-safe:[transition:border-color_200ms_ease]
              motion-safe:[&::before]:[transition:opacity_230ms_ease-out]`}
      href={preview ? '#request' : resourcesSponsorPath}
    >
      <span
        className="sponsor-copy grid gap-[5px] w-[61%] @max-[680px]:w-full min-w-0 [&_strong]:w-fit [&_strong]:text-[#fbf7ff]
                [&_strong]:text-[clamp(22px,2.6cqw,28px)] [&_strong]:font-[650] [&_strong]:tracking-[-0.035em] @max-[680px]:[&_strong]:text-[clamp(17px,5.5cqw,22px)]
                [&_strong]:leading-[1.2]"
      >
        <span className="sponsor-byline flex flex-wrap items-center gap-[6px_8px] text-[#ede5fb] text-[12px] font-semibold">
          <span
            className="sponsor-mark grid place-items-center flex-none [border:1px_solid_#685687] rounded-[6px] [background:#362a4d]
                    text-[#e1ccff] size-[25px] [&_svg]:size-[15px]"
          >
            <Terminal aria-hidden="true" />
          </span>
          <span>
            <Wordmark /> Labs
          </span>
          <span className="sponsor-label p-[2px_7px] [border:1px_solid_#534667] rounded-[4px] text-[#cabbdf] text-[10.5px] font-[550]">
            Sponsored preview
          </span>
        </span>
        <strong>Build a Redis clone from scratch</strong>
        <span className="sponsor-description max-w-[62ch] @max-[680px]:max-w-[73%] @max-[680px]:text-[13px] text-pretty text-[#c8bfd7] text-[14px] leading-[1.4]">
          Put networking, protocol design, and persistence into practice in one project.
        </span>
      </span>
      <span
        className="sponsor-art absolute z-[-1] inset-[0_0_0_54%] grid @max-[680px]:inset-[28%_0_0_69%]
                place-items-center overflow-hidden pointer-events-none
                [background:radial-gradient(ellipse_at_center,#9169c642,transparent_64%),radial-gradient(circle,#d7b6ff52_1px,transparent_1.3px)_center/13px_13px]
                mask-[linear-gradient(90deg,transparent,#000_30%,#000_70%,transparent)]"
        aria-hidden="true"
      >
        <span
          className="sponsor-art-tile grid place-items-center -rotate-12 [border:1px_solid_#aa89d7] rounded-[16px]
                  [background:linear-gradient(145deg,#5b467a,#282037)] text-[#e9d5ff]
                  [box-shadow:inset_0_1px_#ffffff35,3px_4px_#302441,4px_5px_#745c95,7px_8px_#302441,8px_9px_#60497b,0_15px_24px_#130b24aa]
                  size-[clamp(86px,10cqw,110px)] @max-[680px]:size-[clamp(48px,15cqw,80px)] [&_svg]:size-[54%] motion-safe:[transition:transform_300ms_cubic-bezier(0.16,1,0.3,1)]
                  motion-safe:[.sponsor-card:is(:hover,:focus-visible)_&]:transform-[translateY(-3px)_rotate(8deg)_scale(1.09)]"
        >
          <Database />
        </span>
      </span>
      <span
        className="sponsor-cta inline-flex items-center gap-[6px] p-[8px_11px] [border:1px_solid_#d9c3fb]
                rounded-[7px] [background:#d9c3fb] text-[#26143c] text-[13px] font-[650]
                [.sponsor-card:is(:hover,:focus-visible)_&]:[background:#ede0ff] [&_svg]:size-[15px]
                motion-safe:[transition:background-color_180ms_ease] motion-safe:[&_svg]:[transition:transform_180ms_ease-out]
                motion-safe:[.sponsor-card:is(:hover,:focus-visible)_&_svg]:transform-[translate(2px,-2px)]
                motion-safe:[.sponsor-card:active_&_svg]:transform-[scale(0.9)]"
      >
        Sponsor this spot <ArrowUpRight aria-hidden="true" />
      </span>
    </SiteLink>
  )
}

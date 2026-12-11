import { ArrowUpRight, Megaphone, Sparkles } from 'lucide-react'
import { SiteLink } from '../navigation'
import { rssSponsorPath } from '../shared'
import { SpotlightWave } from '../spotlight-wave'
import './feed-sponsor.css'

export function FeedSponsor({ view }: { view: 'grid' | 'list' | 'compact' }) {
  return (
    <li className="feed-sponsor" data-density={view}>
      <SiteLink
        className="feed-sponsor-link"
        href={rssSponsorPath}
        aria-labelledby="feed-sponsor-title"
      >
        <div className="feed-sponsor-copy">
          <span className="feed-sponsor-label">
            <Sparkles aria-hidden="true" /> Sponsored
          </span>
          <h2 id="feed-sponsor-title">Sponsor this spot</h2>
          {view !== 'compact' && <p>Feature your project in the CSBuddy feed.</p>}
        </div>
        <span className="feed-sponsor-art" aria-hidden="true">
          <SpotlightWave />
          <span className="feed-sponsor-emblem">
            <Megaphone />
          </span>
        </span>
        <span className="feed-sponsor-arrow" aria-hidden="true">
          <ArrowUpRight />
        </span>
      </SiteLink>
    </li>
  )
}

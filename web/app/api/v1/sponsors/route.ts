import sponsors from '../../../sponsor/github-sponsors.json'
import {
  githubSponsorsUrl,
  origin,
  resourcesSponsorPath,
  rssSponsorPath,
  sponsorshipUrl
} from '../../../shared'
export const dynamic = 'force-static'
export function GET() {
  return Response.json({
    sponsors,
    githubSponsorsUrl,
    contact: sponsorshipUrl,
    placements: [
      { name: 'Resources spotlight', url: origin + resourcesSponsorPath },
      { name: 'RSS Feed card', url: origin + rssSponsorPath }
    ]
  })
}

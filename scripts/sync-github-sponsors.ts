import { z } from 'zod'
import type { GitHubSponsor } from '../web/app/sponsor/directory'

const profile = z.object({
  __typename: z.enum(['User', 'Organization']),
  login: z.string().regex(/^[a-zd-]+$/i),
  name: z.string().nullable(),
  avatarUrl: z
    .url()
    .refine((value) => new URL(value).origin === 'https://avatars.githubusercontent.com')
})
const result = z.object({
  sponsorshipsAsMaintainer: z.object({
    nodes: z.array(z.object({ sponsorEntity: profile.nullable() }).nullable()),
    pageInfo: z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullable() })
  })
})
const query = `
  query PublicSponsors($cursor: String) {
    user(login: "sametcn99") {
      sponsorshipsAsMaintainer(first: 100, after: $cursor, includePrivate: false, activeOnly: true) {
        nodes {
          sponsorEntity {
            __typename
            ... on User { login name avatarUrl(size: 96) }
            ... on Organization { login name avatarUrl(size: 96) }
          }
        }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
`
const token = Bun.env.GH_TOKEN
if (!token) throw Error('Set GH_TOKEN for the GitHub GraphQL API')
const sponsors = new Map<string, GitHubSponsor>()
let cursor: string | null = null
do {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { cursor } }),
    signal: AbortSignal.timeout(15000)
  })
  if (!response.ok) throw Error('GitHub returned HTTP ' + response.status)
  const body = await response.json()
  if (body.errors?.length)
    throw Error(body.errors.map((error: { message: string }) => error.message).join('; '))
  const { sponsorshipsAsMaintainer } = result.parse(body.data?.user)
  for (const row of sponsorshipsAsMaintainer.nodes) {
    if (!row?.sponsorEntity) continue
    const { __typename: kind, login, name, avatarUrl } = row.sponsorEntity
    sponsors.set(login.toLowerCase(), { login, name, avatarUrl, kind })
  }
  const { hasNextPage, endCursor } = sponsorshipsAsMaintainer.pageInfo
  if (hasNextPage && (!endCursor || endCursor === cursor))
    throw Error('Invalid sponsors page cursor')
  cursor = hasNextPage ? endCursor : null
} while (cursor)
const output = [...sponsors.values()].sort((a, b) => a.login.localeCompare(b.login, 'en'))
await Bun.write('web/app/sponsor/github-sponsors.json', JSON.stringify(output, null, 2) + '\n')
console.log('Fetched', output.length, 'public GitHub sponsors.')

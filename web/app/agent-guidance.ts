import { origin } from './shared'
import type { ToolName } from './webmcp/schema'

export type AgentArea = 'archive' | 'rss'

type Guide = {
  title: string
  description: string
  url: string
  urlLabel: string
  tools: [ToolName, string][]
  prompts: { label: string; text: string }[]
  fallback: { label: string; href: string }
}

export const agentGuides: Record<AgentArea, Guide> = {
  archive: {
    title: 'Ask your AI agent',
    description:
      'Open CSBuddy in a browser that supports WebMCP, then paste one of these prompts into your browser agent. Add your skill level, budget and preferred format to narrow the results.',
    url: origin + '/',
    urlLabel: 'Copy archive URL',
    tools: [
      ['list_resource_categories', 'Find the right topic and its collection path.'],
      ['browse_collection', 'Search by keyword, price or topic and browse matching resources.'],
      ['get_resource_details', 'Read the full summary, pricing and original link for a result.'],
      ['find_related_resources', 'Find alternatives for a resource using its slug.']
    ],
    prompts: [
      {
        label: 'Compare beginner SQL courses',
        text: `Open ${origin}/ in your browser. Use CSBuddy’s WebMCP tools. Call list_resource_categories to find a topic for SQL practice. Use browse_collection to find three free beginner SQL resources with exercises, then verify the matches with get_resource_details. Compare the level, exercises and access requirements, and include the original links.`
      },
      {
        label: 'Build a practice plan',
        text: `Open ${origin}/ in your browser. Use CSBuddy’s WebMCP browse_collection tool to find a hands-on Docker lab. Use get_resource_details to check the prerequisites and find_related_resources to find suitable follow-ups. Turn the results into a three-session practice plan with an exercise and a link for each session.`
      }
    ],
    fallback: { label: 'Read the public archive index', href: '/llms.txt' }
  },
  rss: {
    title: 'Use RSS with an AI agent',
    description:
      'Open the RSS Feed in a browser that supports WebMCP and paste the prompt into your browser agent. The tools read the public feed. Bookmarks and read history stay in your browser.',
    url: origin + '/rss',
    urlLabel: 'Copy RSS Feed URL',
    tools: [
      ['list_rss_sources', 'Look up a publisher and get its source URL.'],
      ['search_rss_posts', 'Find recent articles by keyword, publisher, topic or date.']
    ],
    prompts: [
      {
        label: 'Summarize a publisher’s recent articles',
        text: `Open ${origin}/rss in your browser. Use CSBuddy’s WebMCP tools. Call list_rss_sources to look up The New Stack, then pass its source URL to search_rss_posts. Find up to five articles published in the last seven days, newest first. Give me the title, publication date, a one-sentence takeaway and the original link for each article. If you find fewer than five, return the matches you found.`
      }
    ],
    fallback: { label: 'Read the public RSS feed as JSON', href: '/rss/posts.json' }
  }
}

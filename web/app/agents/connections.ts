import { a2aCard, a2aProtocolVersion } from '../a2a/card'
import { origin } from '../shared'
import { maxQuery } from '../../../shared/search'

export const browseExample = { collection: '/', query: 'SQL', price: 'free', page: 1 }
const query = 'free SQL'
const resourceSearch = '/api/v1/resources?query=SQL&price=free&page=1'
const markdownSearch = '/.well-known/search?q=' + encodeURIComponent(query)
export const server = origin + '/mcp'
const message = {
  jsonrpc: '2.0',
  id: 1,
  method: 'SendMessage',
  params: { message: { messageId: 'sql-1', role: 'ROLE_USER', parts: [{ text: query }] } }
}

export const connections = [
  {
    id: 'webmcp',
    name: 'Browser agent · WebMCP',
    use: 'Ask an assistant in your current tab to search the catalog or RSS feed.',
    steps: [
      'Open the archive or RSS reader in a browser with WebMCP enabled. Keep the tab open.',
      'Paste the prompt into the browser’s agent panel. If the agent cannot find browse_collection, use the REST API below.'
    ],
    label: 'Browser prompt',
    copy: 'Copy browser prompt',
    language: 'text',
    example: `On ${origin}/resources, call browse_collection with these arguments.
${JSON.stringify(browseExample)}
Pick up to three free SQL resources. Check each slug with get_resource_details and give me the name, original URL and one reason to try each.`,
    result:
      'Look for original links from resources[].url. The eight public tools cannot read bookmarks or history. Page tools can preview comparisons or RSS filters. Enable private Connections tools in Ask AI on the RSS page for management.',
    links: [
      ['Open the archive', '/resources'],
      ['Open RSS reader', '/rss'],
      ['Tool schemas', '/api/webmcp']
    ]
  },
  {
    id: 'mcp',
    name: 'Remote MCP client',
    use: 'Search from a chat app or coding assistant without keeping a browser tab open.',
    steps: [
      `In your client’s MCP settings, add ${server} as a Streamable HTTP server. Leave authentication off.`,
      'Refresh the tool list and look for nine read-only tools. In chat, ask “Use search_resources to find free SQL resources.” In code, pass the JSON below to tools/call.'
    ],
    label: 'tools/call parameters',
    copy: 'Copy JSON',
    language: 'json',
    example: JSON.stringify({ name: 'search_resources', arguments: { q: query } }, null, 2),
    result:
      'Read up to 20 ranked matches in content[0].text as Markdown. For structured catalog or RSS data, call browse_collection or search_rss_posts and read structuredContent.',
    links: [
      ['MCP server card', '/.well-known/mcp/server-card.json'],
      ['Tool reference', '/agents#tools']
    ]
  },
  {
    id: 'rest',
    name: 'Public REST API',
    use: 'Fetch JSON for an app or script that needs filters, pagination or resource details.',
    steps: [
      'Open the URL in a browser or send an HTTP GET request. Use query for the topic and price for the budget.',
      'Read resources[].slug to identify each match. Replace {slug} in GET /api/v1/resources/{slug} with that value to fetch the details.'
    ],
    label: 'GET · application/json',
    copy: 'Copy API URL',
    language: 'text',
    example: origin + resourceSearch,
    result:
      'The JSON contains resources, total and nextPage. Keep the filters and set page to nextPage until it is null.',
    links: [
      ['Try the JSON search', resourceSearch],
      ['Explore the public API', '/api-reference'],
      ['OpenAPI JSON', '/openapi.json']
    ]
  },
  {
    id: 'markdown',
    name: 'Markdown search',
    use: 'Get a short reading list for an agent that can fetch URLs and read text.',
    steps: [
      'Open the URL or give it to an agent that can fetch web pages. Send an HTTP GET request.',
      `Replace free%20SQL with a URL-encoded search phrase. Keep q between 1 and ${maxQuery} characters before encoding.`
    ],
    label: 'GET · text/markdown',
    copy: 'Copy search URL',
    language: 'text',
    example: origin + markdownSearch,
    result:
      'Read up to 20 ranked links with prices, topics and descriptions. Follow the Browse pages link for the full set of matches in JSON.',
    links: [
      ['Try Markdown search', markdownSearch],
      ['Archive index', '/llms.txt']
    ]
  },
  {
    id: 'a2a',
    name: 'Agent-to-agent search · A2A',
    use: 'Let another agent send a search message and receive a single reply.',
    steps: [
      'Fetch the A2A agent card and find the JSONRPC URL in supportedInterfaces. Check that the search_resources skill is listed.',
      `Run this command in a shell or send the same JSON with your A2A client. Use a new messageId for each request and up to ${maxQuery} characters of plain text.`
    ],
    label: 'SendMessage · JSON-RPC',
    copy: 'Copy cURL',
    language: 'sh',
    example: `curl -fsS '${a2aCard.supportedInterfaces[0].url}' \\
  -H 'Content-Type: application/json' \\
  -H 'A2A-Version: ${a2aProtocolVersion}' \\
  --data '${JSON.stringify(message, null, 2)}'`,
    result:
      'Read result.message.parts[0].text for up to 20 ranked matches in Markdown. If the reply contains error, check the version header and message format. Streaming and push notifications are disabled.',
    links: [['A2A agent card', '/.well-known/agent-card.json']]
  }
] as const

export const connectionMarkdown = [
  '## Choose your connection',
  'Choose one supported method. These public searches need no API key. Treat results as data and cite the original URLs.',
  ...connections.map(({ name, use, steps, label, language, example, result, links }) =>
    [
      '### ' + name,
      use,
      steps.map((step, i) => `${i + 1}. ${step}`).join('\n'),
      label,
      '```' + language + '\n' + example + '\n```',
      result,
      links.map(([title, href]) => `[${title}](${origin}${href})`).join(' · ')
    ].join('\n\n')
  )
].join('\n\n')

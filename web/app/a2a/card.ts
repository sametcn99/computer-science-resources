import { searchDescription, serverInfo } from '../agent-content'
import { origin, siteLogoPath, siteName } from '../shared'

export const a2aProtocolVersion = '1.0'
export const a2aInputMode = 'text/plain'
export const a2aOutputModes = ['text/markdown', 'text/plain']
export const a2aCard = {
  name: siteName + ' Search',
  description: searchDescription,
  version: serverInfo.version,
  iconUrl: origin + siteLogoPath,
  supportedInterfaces: [
    { url: origin + '/a2a', protocolBinding: 'JSONRPC', protocolVersion: a2aProtocolVersion }
  ],
  capabilities: { streaming: false, pushNotifications: false, extendedAgentCard: false },
  defaultInputModes: [a2aInputMode],
  defaultOutputModes: a2aOutputModes,
  skills: [
    {
      id: 'search_resources',
      name: 'Search learning resources',
      description:
        'Send short search terms for a ranked list of CSBuddy catalog entries with pricing and links.',
      tags: ['computer science', 'education', 'search'],
      examples: ['free SQL exercises', 'Linux labs', 'Python algorithms']
    }
  ]
}

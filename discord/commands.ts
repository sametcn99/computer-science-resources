import {
  SlashCommandBuilder,
  ApplicationIntegrationType,
  InteractionContextType,
  PermissionFlagsBits,
  ChannelType,
  type GuildBasedChannel
} from 'discord.js'
export const descriptions = {
  subscribe: 'Set up automatic posts in this channel',
  settings: 'Change filters and delivery settings',
  unsubscribe: 'Remove this subscription',
  pause: 'Stop delivery and clear the queue',
  resume: 'Resume with new posts',
  status: 'Check delivery and filters',
  channels: 'List configured channels',
  preview: 'Preview matching posts privately',
  help: 'Learn how to use CSBuddy',
  invite: 'Add CSBuddy to another server'
}
export const command = new SlashCommandBuilder()
  .setName('csbuddy')
  .setDescription('Manage CSBuddy feeds')
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
  .setContexts(InteractionContextType.Guild)
for (const [name, description] of Object.entries(descriptions))
  command.addSubcommand((c) => c.setName(name).setDescription(description))
export const required =
  PermissionFlagsBits.ViewChannel |
  PermissionFlagsBits.SendMessages |
  PermissionFlagsBits.EmbedLinks
export function writable(ch: GuildBasedChannel | undefined) {
  return (
    !!ch &&
    (ch.type === ChannelType.GuildText || ch.type === ChannelType.GuildAnnouncement) &&
    !!ch.guild.members.me?.permissionsIn(ch).has(required)
  )
}

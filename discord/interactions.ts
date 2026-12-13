import { type Interaction, PermissionFlagsBits, type MessageFlags, ChannelType } from 'discord.js'
import { InteractionResponseFlags } from 'discord-interactions'
import type { Database } from 'bun:sqlite'
import { runtime } from '../shared/runtime/database'
import { snapshot } from '../shared/rss/snapshot'
import { webOrigin } from '../shared/rss/links'
import { invite } from './config'
import { required, descriptions } from './commands'
import { Draft, drafts, summary, panel, modal, change } from './panels'
import { preview, schema } from './filters'
import { card, colors, clip, icon } from './messages'
import type { Store } from './store'

const flags: MessageFlags.Ephemeral = Number(
  InteractionResponseFlags.EPHEMERAL
) as MessageFlags.Ephemeral
export async function interact(
  i: Interaction,
  store: Store,
  busy: Set<string>,
  database: () => Database | undefined = runtime
) {
  if (
    !i.inCachedGuild() ||
    !(i.isChatInputCommand() || i.isButton() || i.isStringSelectMenu() || i.isModalSubmit())
  )
    return
  if (i.isChatInputCommand() ? i.commandName !== 'csbuddy' : !i.customId.startsWith('cs:')) return
  const guild = i.guildId,
    channel = i.channelId,
    user = i.user.id
  if (!channel) return
  const reply = (title: string, body: string, color: number = colors.mint) =>
    i.reply({ flags, embeds: [card(title, body, color)], allowedMentions: { parse: [] } })
  const error = (message: string) => reply('CSBuddy', message, colors.warning)
  const action = i.isChatInputCommand() ? i.options.getSubcommand() : i.customId
  if (action === 'help' || action === 'cs:help')
    return reply(
      icon('logo') + ' CSBuddy',
      'Run `/csbuddy subscribe` in each channel to receive articles, resources and rankings.\n\n' +
        Object.entries(descriptions)
          .map(([k, v]) => '`/csbuddy ' + k + '` · ' + v)
          .join('\n') +
        '\n\n[Setup guide](' +
        webOrigin +
        '/docs/discord)'
    )
  if (action === 'invite')
    return reply(
      'Add CSBuddy',
      invite
        ? '[Add CSBuddy to your server](' + invite + ')'
        : 'Ask the operator to enable Guild Install.'
    )
  if (!i.memberPermissions.has(PermissionFlagsBits.ManageChannels))
    return error('You need Manage Channels in this channel.')
  const c = store.catalog
  if (action === 'channels') {
    const names = store
      .list()
      .filter(
        (s) =>
          s.guild === guild &&
          i.guild.channels.cache
            .get(s.channel)
            ?.permissionsFor(i.member)
            ?.has(PermissionFlagsBits.ViewChannel)
      )
      .map((s) => '<#' + s.channel + '>' + (s.paused ? ' · Paused' : ''))
    return reply(
      'Configured channels',
      names.slice(0, 100).join('\n') +
        (names.length > 100 ? '\nAnd ' + (names.length - 100) + ' more.' : '') ||
        'No configured channels.'
    )
  }
  if (
    i.channel?.type !== ChannelType.GuildText &&
    i.channel?.type !== ChannelType.GuildAnnouncement
  )
    return error('Choose a server text or announcement channel.')
  const old = store.get(channel)
  if (old && old.guild !== guild) return error('Channel mismatch.')
  const source = database()
  const ready = i.appPermissions.has(required)
  const matching = (d: Draft) => {
    if (!source) return []
    const posts = preview(source, c, d.filters)
    for (const period of ['24h', '7d'] as const) {
      if (posts.length >= 3 || !d.filters.types.includes(period)) continue
      for (const p of snapshot(period, Date.now()) ?? []) {
        if (posts.length >= 3) break
        if (!p.kind && !posts.some((item) => item.url === p.url) && c.accepts(d.filters, p, period))
          posts.push(p)
      }
    }
    return posts.map((p) =>
      card(
        clip(p.title, 190),
        clip(p.source.name + ' · ' + p.source.topic, 120) + '\n' + clip(p.summary, 120)
      )
    )
  }
  if (i.isChatInputCommand() || action === 'cs:setup') {
    if (!old && action !== 'subscribe' && action !== 'cs:setup')
      return error('Use `/csbuddy subscribe` here first.')
    if (old && action === 'status')
      return reply(
        old.paused ? 'Paused' : old.error !== null ? 'Retrying' : 'Subscribed',
        summary(old.filters, c) +
          '\n\nPending · ' +
          store.pending(channel) +
          '\nPosts · ' +
          old.count +
          '\nLast sent · ' +
          (old.last ? '<t:' + Math.floor(old.last / 1000) + ':R>' : 'Never') +
          '\nDelivery · ' +
          (!ready
            ? 'Missing channel permissions'
            : old.error !== null
              ? 'Retry after error ' + old.error
              : 'Ready')
      )
    if (action === 'resume' || action === 'pause') {
      if (!old || !source || busy.has(channel)) return error('Delivery is busy. Try again shortly.')
      if (action === 'resume' && !ready)
        return error('Grant View Channel, Send Messages and Embed Links.')
      store.save(guild, channel, old.filters, source, old.revision, action === 'pause')
      return reply(
        'CSBuddy',
        action === 'pause' ? 'Paused and cleared pending posts.' : 'Following new posts.',
        colors.success
      )
    }
    if (!ready && action !== 'unsubscribe')
      return error('Grant View Channel, Send Messages and Embed Links.')
    const d = new Draft(user, guild, channel, old ?? undefined)
    if (action === 'preview') {
      await i.deferReply({ flags })
      const embeds = matching(d)
      return i.editReply({
        embeds: embeds.length ? embeds : [card('Preview', 'No matching posts yet.')]
      })
    }
    if (action === 'unsubscribe') d.page = 'remove'
    if (action === 'settings' || (old && action !== 'unsubscribe')) d.page = 'review'
    drafts.set(d.key, d)
    return i.reply({ ...panel(d, c), flags })
  }
  const [, key, op] = action.split(':')
  const d = drafts.get(key)
  if (!d?.valid(user, guild, channel) || d.revision !== old?.revision)
    return error('This editor expired or the settings changed. Open a new one.')
  if (i.isModalSubmit() && !i.isFromMessage()) return error('Open a new settings panel.')
  if ((op === 'keywords' || op === 'sources' || op === 'excludedSources') && !i.isModalSubmit())
    return i.showModal(modal(d, op))
  const finish = (message: string) => {
    drafts.delete(key)
    return i.update({
      embeds: [card(icon('success') + ' CSBuddy', message, colors.success)],
      components: []
    })
  }
  if (op === 'cancel') return finish('No changes saved.')
  if (op === 'confirm' && d.page === 'remove') {
    store.remove(channel)
    return finish('Subscription removed. A delivery already in flight may still arrive.')
  }
  if (op === 'save' && d.page === 'review') {
    if (!source || busy.has(channel)) return error('Delivery is busy. Try again shortly.')
    if (!ready) return error('Grant View Channel, Send Messages and Embed Links.')
    if (!schema.safeParse(d.filters).success)
      return error('Check content types and keyword fields.')
    if (!store.save(guild, channel, d.filters, source, d.revision, !!old?.paused))
      return error('Settings changed. Open a new panel.')
    return finish(
      'Saved settings for <#' +
        channel +
        '>. ' +
        (old?.paused ? 'Delivery remains paused.' : 'Use `/csbuddy settings` to edit them.')
    )
  }
  await i.deferUpdate()
  if (op === 'preview') {
    const examples = matching(d)
    return i.editReply(panel(d, c, examples.length ? '' : 'No matching posts yet.', examples))
  }
  const values = i.isStringSelectMenu()
    ? i.values
    : i.isModalSubmit()
      ? (op === 'form-keywords' ? ['include', 'exclude'] : ['query']).map((k) =>
          i.fields.getTextInputValue(k).trim()
        )
      : []
  const notice = change(d, c, op, values)
  return i.editReply(panel(d, c, notice))
}

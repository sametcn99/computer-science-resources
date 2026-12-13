import { Client, GatewayIntentBits, REST, Routes, type Guild, ChannelType } from 'discord.js'
import { application, animated, invite, welcomeEnabled } from './config'
import { emojiIds, icons, outgoing, welcome } from './messages'
import { writable } from './commands'
import type { Store } from './store'
export function client() {
  return new Client({
    intents: [GatewayIntentBits.Guilds],
    allowedMentions: { parse: [] },
    rest: { timeout: 12000, retries: 1 }
  })
}
export function credentials() {
  const token = Bun.env.DISCORD_BOT_TOKEN?.trim()
  if (!application || !invite || !token || !/^\S{30,200}$/.test(token)) return
  return { id: application, token }
}
export async function verify(id: string, token: string) {
  const api = new REST({ timeout: 12000 }).setToken(token)
  const app = (await api.get(Routes.currentApplication())) as {
    id: string
    interactions_endpoint_url?: string
  }
  if (app.id !== id || app.interactions_endpoint_url)
    throw Error('Check application ID and Gateway settings')
  return api
}
export type Emoji = { id: string; name: string; animated: boolean }
export async function emojis(api: REST, id: string) {
  const { items } = (await api.get(Routes.applicationEmojis(id))) as { items: Emoji[] }
  emojiIds.clear()
  if (animated)
    for (const key of Object.keys(icons)) {
      const item = items.find((e) => e.name === 'csbuddy_' + key && e.animated)
      if (item) emojiIds.set(key, item.id)
    }
  return items
}
export async function joined(g: Guild, store: Store, fresh: boolean) {
  if (!g.available || !g.joinedTimestamp) return
  if (!store.join(g.id, g.joinedTimestamp) || !fresh || !welcomeEnabled) return
  const ch = writable(g.systemChannel ?? undefined)
    ? g.systemChannel
    : g.channels.cache
        .filter((c) => c.type === ChannelType.GuildText && writable(c))
        .sort(
          (a, b) =>
            ('rawPosition' in a ? a.rawPosition : 0) - ('rawPosition' in b ? b.rawPosition : 0)
        )
        .first()
  if (!ch) return
  await g.client.rest.post(Routes.channelMessages(ch.id), {
    body: { ...welcome(), ...outgoing(g.id + '/' + g.joinedTimestamp) }
  })
  store.db.run('UPDATE guilds SET welcome=1 WHERE guild=?', [g.id])
}

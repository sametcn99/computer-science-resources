import { channelName, officialChannel } from '../shared/telegram-channel'
export const stateDir = process.env.TELEGRAM_STORAGE || '.storage/telegram'

function flag(value: string | undefined, fallback: boolean) {
  if (!value) return fallback
  if (value !== 'true' && value !== 'false')
    throw Error('Expected true or false for Telegram flags')
  return value === 'true'
}

export function config(env: Record<string, string | undefined> = process.env) {
  const token = env.TELEGRAM_BOT_TOKEN?.trim()
  const channel = env.TELEGRAM_CHANNEL?.trim() || officialChannel
  if (!token) return
  if (!/^\d+:[A-Za-z0-9_-]+$/.test(token)) {
    console.warn('Invalid TELEGRAM_BOT_TOKEN format')
    return
  }
  if (!channelName(channel)) throw Error('Expected TELEGRAM_CHANNEL=@username')
  return {
    token,
    channel,
    reports: flag(env.TELEGRAM_REPORTS, channel.toLowerCase() === officialChannel.toLowerCase()),
    directory: flag(env.TELEGRAM_CATALOG, false),
    silent: flag(env.TELEGRAM_SILENT, true),
    previews: flag(env.TELEGRAM_PREVIEWS, false)
  }
}
export type Settings = NonNullable<ReturnType<typeof config>>

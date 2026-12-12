export const officialChannel = '@CSBuddy_feed'

export function channelName(handle: string | undefined) {
  if (handle && /^@[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(handle)) return handle.slice(1)
}

export function publicChannel(origin: string) {
  return channelName(
    process.env.TELEGRAM_CHANNEL || (origin === 'https://csbuddy.dev' ? officialChannel : undefined)
  )
}

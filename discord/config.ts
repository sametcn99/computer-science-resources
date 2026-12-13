import { discordInvite } from '../shared/discord-bot'
const env = Bun.env
export const directory = env.DISCORD_STORAGE || '.storage/discord'
export const application = env.DISCORD_APPLICATION_ID
export const invite = discordInvite(application)
export const silent = env.DISCORD_SILENT !== 'false'
export const welcomeEnabled = env.DISCORD_WELCOME !== 'false'
export const reports = env.DISCORD_REPORTS !== 'false'
export const animated = env.DISCORD_ANIMATED_EMOJIS !== 'false'
const interval = Number(env.DISCORD_INVITE_INTERVAL ?? 10)
export const inviteEvery = Number.isSafeInteger(interval) && interval >= 0 ? interval : 10

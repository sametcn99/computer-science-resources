import { Api, GrammyError } from 'grammy'
import type { Settings } from './config'
import type { message } from './message'

export class TelegramError extends Error {
  constructor(
    readonly code: number,
    readonly retryAfter = 0
  ) {
    super(
      code ? 'Telegram API error ' + code : 'Telegram request failed, delivery may be ambiguous'
    )
  }
}

export function publisher(settings: Settings, request: typeof fetch = fetch) {
  const api = new Api(settings.token, {
    fetch: request,
    timeoutSeconds: 10,
    baseFetchConfig: { redirect: 'error' },
    sensitiveLogs: false
  })

  // Only expose status and retry timing. Raw errors may include credentials or article content.
  async function call<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation()
    } catch (error) {
      if (error instanceof GrammyError)
        throw new TelegramError(error.error_code, error.parameters?.retry_after)
      throw new TelegramError(0)
    }
  }

  return {
    async check() {
      const bot = await call(() => api.getMe())
      const chat = await call(() => api.getChat(settings.channel))
      if (chat.type !== 'channel' || !Number.isSafeInteger(chat.id)) throw new TelegramError(403)
      const member = await call(() => api.getChatMember(chat.id, bot.id))
      if (member.status !== 'administrator' || !member.can_post_messages)
        throw new TelegramError(403)
      return chat.id
    },
    async send(chatId: number, { text, ...options }: ReturnType<typeof message>) {
      const result = await call(() => api.sendMessage(chatId, text, options))
      if (!Number.isSafeInteger(result?.message_id)) throw new TelegramError(0)
      return result.message_id
    }
  }
}

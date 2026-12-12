import type { RichStack } from './stack'
import type { Directory } from './directory'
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
    async postDirectory(chatId: number, entry: Directory) {
      const bot = await call(() => api.getMe())
      const member = await call(() => api.getChatMember(chatId, bot.id))
      // Pinning has its own persisted retry step if Edit Messages is granted later.
      if (member.status !== 'administrator' || !member.can_post_messages)
        throw new TelegramError(403)
      const result = await call(() =>
        api.sendRichMessage(
          chatId,
          { html: entry.html },
          { disable_notification: settings.silent, reply_markup: entry.keyboard }
        )
      )
      if (!Number.isSafeInteger(result?.message_id) || result.message_id <= 0)
        throw new TelegramError(0)
      return result.message_id
    },
    pin(chatId: number, id: number) {
      return call(() => api.pinChatMessage(chatId, id, { disable_notification: true }))
    },
    unpin(chatId: number, id: number) {
      return call(async () => {
        try {
          return await api.unpinChatMessage(chatId, id)
        } catch (error) {
          if (
            error instanceof GrammyError &&
            error.error_code === 400 &&
            /message (?:to unpin )?not found|message is not pinned|message_id_invalid/i.test(
              error.description
            )
          )
            return true
          throw error
        }
      })
    },
    async publishStack(chatId: number, { blocks, keyboard }: RichStack, edit?: number) {
      const result = await call(async () => {
        if (edit === undefined)
          return api.sendRichMessage(
            chatId,
            { blocks },
            { disable_notification: settings.silent, reply_markup: keyboard }
          )
        try {
          return await api.editMessageText(chatId, edit, { blocks }, { reply_markup: keyboard })
        } catch (error) {
          // A previous edit can have succeeded even if its response timed out.
          if (
            error instanceof GrammyError &&
            error.error_code === 400 &&
            /message is not modified/i.test(error.description)
          )
            return true as const
          throw error
        }
      })
      const id = result === true ? edit : result?.message_id
      if (!id || !Number.isSafeInteger(id) || id < 1 || (edit !== undefined && edit !== id))
        throw new TelegramError(0)
      return id
    },
    async send(
      chatId: number,
      {
        text,
        ...options
      }: Pick<ReturnType<typeof message>, 'text' | 'entities' | 'disable_notification'>
    ) {
      const result = await call(() => api.sendMessage(chatId, text, options))
      if (!Number.isSafeInteger(result?.message_id) || result.message_id <= 0)
        throw new TelegramError(0)
      return result.message_id
    }
  }
}

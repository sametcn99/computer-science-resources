import {
  BellOff,
  ChevronDown,
  ExternalLink,
  Link2,
  LockKeyhole,
  Send,
  SquareArrowOutUpRight
} from 'lucide-react'
import { telegramLayouts, type TelegramSettings, type telegramPost } from '../../../shared/telegram'

export function TelegramMessage({
  sample,
  settings,
  update,
  output
}: {
  sample: boolean
  settings: TelegramSettings
  update: (change: Partial<TelegramSettings>) => void
  output: string
}) {
  const custom = settings.layout === 'Custom JSON'
  const message: ReturnType<typeof telegramPost> | undefined =
    !custom && output.startsWith('{') ? JSON.parse(output) : undefined
  const options = [
    ['silent', 'Silent delivery', BellOff],
    ['protect', 'Protect content', LockKeyhole],
    ['previews', 'Link preview', Link2],
    ['button', 'Article button', SquareArrowOutUpRight]
  ] as const
  return (
    <>
      <label>
        Telegram message style
        <select
          value={settings.layout}
          onChange={(e) => update({ layout: e.target.value as TelegramSettings['layout'] })}
        >
          {telegramLayouts.map((style) => (
            <option key={style}>{style}</option>
          ))}
        </select>
      </label>
      {custom ? (
        <small>
          Customize sendMessage JSON, including notifications, previews and buttons. Set the chat
          and topic in Destination.
        </small>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 max-359:grid-cols-1">
            {options.map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                aria-pressed={settings[id]}
                onClick={() => update({ [id]: !settings[id] })}
                className="text-xs justify-start! px-2!"
              >
                <Icon size={15} />
                {label}
                <span className="ml-auto text-[11px]">{settings[id] ? 'On' : 'Off'}</span>
              </button>
            ))}
          </div>
          <small>
            Silent delivery sends a notification without sound. Protect content restricts forwarding
            and saving. The article button appears on single posts.
          </small>
          {message && (
            <div className="rounded-2xl bg-[#101e2b] p-3 grid gap-2 min-w-0">
              <div className="flex gap-2 items-center text-xs text-[#8ccef9]">
                <Send size={14} />
                {sample ? 'Telegram sample preview' : 'Telegram live preview'}
              </div>
              <div className="rounded-xl rounded-bl-sm bg-[#203447] p-3 text-[#f1f6fa] whitespace-pre-wrap wrap-anywhere leading-relaxed max-h-64 overflow-auto">
                {message.entities.map(({ type, offset, length }, i) => {
                  const last = message.entities[i - 1]
                  return (
                    <span key={offset}>
                      {message.text.slice(last ? last.offset + last.length : 0, offset)}
                      <span
                        className={
                          type === 'text_link'
                            ? 'text-[#80d1ff]'
                            : type === 'bold'
                              ? 'font-semibold'
                              : 'italic text-[#abc1d3]'
                        }
                      >
                        {message.text.slice(offset, offset + length)}
                      </span>
                    </span>
                  )
                })}
                {message.text.slice(
                  (message.entities.at(-1)?.offset ?? 0) + (message.entities.at(-1)?.length ?? 0)
                )}
              </div>
              {message.reply_markup && (
                <div className="text-center bg-[#254764] rounded-lg py-2 font-medium">
                  Read article ↗
                </div>
              )}
              <span className="text-xs text-[#abc1d3]">
                {message.text.length > 4096
                  ? 'Long digests split into multiple messages.'
                  : settings.previews
                    ? 'Telegram may show a preview for the first article.'
                    : 'Link previews disabled.'}
              </span>
            </div>
          )}
        </>
      )}
    </>
  )
}
export function TelegramGuide() {
  return (
    <div className="grid gap-2">
      <details>
        <summary>
          <Send size={16} />
          Set up your bot
          <ChevronDown size={14} className="ml-auto" />
        </summary>
        <div className="grid gap-2 pt-3 leading-relaxed">
          <a
            href="https://t.me/BotFather"
            target="_blank"
            rel="noreferrer"
            className="gap-1 text-(--mint-11)"
          >
            Create a bot with @BotFather <ExternalLink size={14} />
          </a>
          <span>
            <strong>Private chat</strong> · Press Start in the bot chat and use your numeric chat
            ID.
          </span>
          <span>
            <strong>Channel</strong> · Grant the bot permission to post. Enter @channel or a numeric
            channel ID.
          </span>
          <span>
            <strong>Group</strong> · Add the bot and enter the negative chat ID. For a forum topic,
            use its message_thread_id.
          </span>
          <a
            href="/docs/rss-connections#telegram-setup"
            target="_blank"
            rel="noreferrer"
            className="gap-1 text-(--mint-11)"
          >
            Telegram setup guide <ExternalLink size={14} />
          </a>
        </div>
      </details>
      <small>
        Store your recovery backup offline. Telegram chats never receive recovery codes.
      </small>
    </div>
  )
}

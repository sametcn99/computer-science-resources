import {
  initial,
  render,
  sample,
  templateFor,
  templates,
  type Provider
} from '../shared/connections'
import { telegramDefaults } from '../shared/telegram'
import { notificationHeaders, preset } from '../shared/payloads'
import { schema, validate, send } from './config'

// Credentials come only from the operator. Never discover or decrypt user connections here.
export function liveFixture(
  provider: Provider,
  target: { url: string; headers?: Record<string, string>; chatId?: string }
) {
  const app = schema.parse({
    ...initial,
    name: 'CSBuddy integration test',
    provider,
    url: target.url,
    headers: JSON.stringify(target.headers ?? {}),
    telegramChatId: target.chatId ?? '',
    telegram: provider === 'Telegram' ? telegramDefaults : undefined,
    payload: preset(provider),
    format: provider === 'ntfy' ? 'Text' : 'JSON',
    template: provider === 'ntfy' ? '{{message}}' : templateFor(provider)
  })
  validate(app)
  const post = { ...sample, title: 'CSBuddy integration test · ' + provider }
  const id = crypto.randomUUID()
  return {
    app,
    id,
    body: render(app, [post], id, 'rss.test', new Date().toISOString()),
    headers: notificationHeaders(app, post)
  }
}

if (import.meta.main) {
  const requested = [...new Set(Bun.argv.slice(2))]
  if (!requested.length || Bun.env.CSBUDDY_ALLOW_LIVE_TESTS !== '1') {
    console.error(
      'Select explicit test providers and set CSBUDDY_ALLOW_LIVE_TESTS=1. No requests sent.'
    )
    process.exit(2)
  }
  const fixtures = []
  try {
    const targets = JSON.parse(Bun.env.CSBUDDY_TEST_TARGETS ?? '{}')
    for (const name of requested) {
      if (!Object.hasOwn(templates, name) || !Object.hasOwn(targets, name)) throw Error()
      const fixture = liveFixture(name as Provider, targets[name])
      if (!fixture.app.url.startsWith('https://')) throw Error()
      fixtures.push(fixture)
    }
  } catch {
    console.error('Invalid provider or missing test configuration. No requests sent.')
    process.exit(2)
  }
  for (const { app, id, body, headers } of fixtures) {
    const result = await send(app, body, id, undefined, headers).catch(() => null)
    const ok = result && result.code >= 200 && result.code < 300
    console.log(app.provider, ok ? 'accepted' : 'failed', result?.code ?? 'network error')
    if (!ok) process.exitCode = 1
  }
}

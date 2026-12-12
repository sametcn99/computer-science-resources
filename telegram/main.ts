import { reportSync } from './reports'
import { activeSources, directory, categoryTags, type Inventory } from './directory'
import { directorySync } from './directory-sync'
import { Database } from 'bun:sqlite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { runtime } from '../shared/runtime/database'
import { config, stateDir, type Settings } from './config'
import { message } from './message'
import { publisher, TelegramError } from './publisher'
import { store } from './store'

export function delivery(
  settings: Settings,
  queue: ReturnType<typeof store>,
  api: Pick<ReturnType<typeof publisher>, 'check' | 'send'> = publisher(settings),
  tags?: Map<string, string>,
  onVerified?: () => void
) {
  let chat: number | undefined
  let verifyAt = 0
  return async function deliver() {
    if (queue.progress().resume > Date.now()) return
    const item = queue.next()
    let sending = false
    try {
      if (!chat || Date.now() >= verifyAt) {
        chat = await api.check()
        if (!queue.bind(chat)) throw new TelegramError(403)
        onVerified?.()
        verifyAt = Date.now() + 3600000
        console.log('Telegram channel verified', settings.channel)
      }
      if (!item) return
      let body: ReturnType<typeof message>
      try {
        const post = JSON.parse(item.payload)
        body = message(post, settings, tags?.get(post.source.topic))
      } catch {
        console.warn('Invalid Telegram article', item.id)
        queue.finish(item.id, null)
        return
      }
      sending = true
      const id = await api.send(chat, body)
      queue.finish(item.id, id)
      queue.delay(Date.now() + 1500)
      console.log('Published Telegram article', item.id, id)
    } catch (error) {
      if (!(error instanceof TelegramError)) throw error
      if (error.code === 401 || error.code === 404) {
        console.warn('Telegram rejected the bot token. Replace it and restart the publisher.')
        return 'disabled'
      }
      console.error(error.message)
      if (sending && item && error.code === 400) {
        // Confirm channel access before discarding a rejected article.
        verifyAt = 0
        if (item.attempts > 0) {
          console.warn('Rejected Telegram article', item.id)
          queue.finish(item.id, null)
          queue.delay(Date.now() + 1500)
          return
        }
      }
      const paused = error.code === 403 || (!sending && error.code === 400)
      if (paused) {
        verifyAt = 0
        console.error(
          'Publication paused. Check bot token, channel identity and posting permission.'
        )
      }
      const seconds = paused ? 300 : Math.min(300, 5 * 2 ** Math.min(item?.attempts ?? 0, 6))
      queue.delay(
        Date.now() + 1000 * Math.max(seconds, error.retryAfter),
        sending ? item?.id : undefined
      )
    }
  }
}

function heartbeat() {
  writeFileSync('/tmp/csbuddy-telegram-heartbeat', String(Date.now()))
}

function disabled() {
  console.log('Telegram publisher disabled')
  // Keep Compose healthy without polling RSS or retrying an immutable credential.
  if (process.argv.includes('--container')) {
    heartbeat()
    mkdirSync(stateDir, { recursive: true })
    const maintenance = store(stateDir + '/telegram.sqlite', 'disabled')
    setInterval(() => {
      maintenance.purge()
      heartbeat()
    }, 30000)
  }
}

async function start() {
  const settings = config()
  if (!settings) return disabled()
  mkdirSync(stateDir, { recursive: true })
  // Coordinate overlapping container restarts without holding the queue database open for writes.
  const lock = new Database(stateDir + '/publisher.lock')
  lock.run('BEGIN EXCLUSIVE')
  const queue = store(stateDir + '/telegram.sqlite', settings.channel.toLowerCase())
  const api = publisher(settings)
  const index: Inventory | undefined = settings.directory
    ? process.env.TELEGRAM_INVENTORY
      ? await Bun.file(process.env.TELEGRAM_INVENTORY).json()
      : (await import('./inventory')).inventory
    : undefined
  const sync = index ? directorySync(queue.db, settings.channel.toLowerCase()) : undefined
  const reports = settings.reports
    ? reportSync(queue.db, settings.channel.toLowerCase(), settings.silent)
    : undefined
  let nextReportCheck = 0
  let nextCheck = 0
  let verified = false
  const deliver = delivery(settings, queue, api, index ? categoryTags(index) : undefined, () => {
    verified = true
  })
  let poll = 0
  let stopping = false
  process.on('SIGTERM', () => {
    stopping = true
  })
  process.on('SIGINT', () => {
    stopping = true
  })
  while (!stopping) {
    if (
      sync &&
      index &&
      verified &&
      Date.now() >= nextCheck &&
      queue.progress().resume <= Date.now()
    ) {
      nextCheck = Date.now() + 60000
      try {
        const chat = queue.progress().chat
        const db = runtime()
        if (chat && db && (await sync(chat, api, directory(index, activeSources(db))))) {
          nextCheck = Date.now() + 1500
          queue.delay(nextCheck)
        }
      } catch (error) {
        const wait = error instanceof TelegramError ? error.retryAfter : 0
        if (wait) queue.delay(Date.now() + 1000 * wait)
        nextCheck = Date.now() + Math.max(300, wait) * 1000
        console.warn(
          'Telegram directory sync deferred',
          error instanceof TelegramError ? error.code : 'Check inventory and message limits'
        )
      }
    }
    if (
      reports &&
      verified &&
      Date.now() >= nextReportCheck &&
      queue.progress().resume <= Date.now()
    ) {
      nextReportCheck = Date.now() + 60000
      try {
        const chat = queue.progress().chat
        if (chat && (await reports(chat, api))) queue.delay(Date.now() + 1500)
      } catch (error) {
        const wait = error instanceof TelegramError ? error.retryAfter : 0
        if (wait) queue.delay(Date.now() + wait * 1000)
        console.warn(
          'Telegram Most Read check failed',
          error instanceof TelegramError ? error.code : 'Check rankings or report state'
        )
      }
    }
    if ((await deliver()) === 'disabled') {
      queue.db.close()
      lock.close()
      return disabled()
    }
    if (Date.now() >= poll) {
      queue.purge()
      poll = Date.now() + 15000
      try {
        const source = runtime()
        if (source) queue.ingest(source)
        else console.warn('Waiting for RSS database')
      } catch {
        console.error('Unable to read RSS events or update queue')
      }
      heartbeat()
    }
    await Bun.sleep(1500)
  }
  queue.db.close()
  lock.close()
}

if (import.meta.main) await start()

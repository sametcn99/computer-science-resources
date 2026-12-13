import { Database } from 'bun:sqlite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Events, type Guild } from 'discord.js'
import { runtime } from '../shared/runtime/database'
import { directory } from './config'
import { client, credentials, verify, joined, emojis } from './client'
import { loadCatalog } from './filters'
import { Store } from './store'
import { interact } from './interactions'
import { drafts } from './panels'
import { deliver, failure } from './publisher'
import { writable } from './commands'

function heartbeat() {
  writeFileSync('/tmp/csbuddy-discord-heartbeat', String(Date.now()))
}
const container = process.argv.includes('--container')
async function start() {
  mkdirSync(directory, { recursive: true })
  const lock = new Database(directory + '/publisher.lock')
  lock.run('BEGIN EXCLUSIVE')
  const store = new Store(directory + '/discord.sqlite', await loadCatalog())
  const bot = client()
  let stopping = false,
    disabled = false
  const busy = new Set<string>()
  const jobs = new Set<Promise<void>>()
  const stop = () => {
    stopping = true
  }
  process.on('SIGTERM', stop)
  process.on('SIGINT', stop)
  function disable() {
    disabled = true
    console.warn('Discord publisher disabled. Check credentials and restart.')
    void bot.destroy()
    if (!container) stop()
  }
  function warn(e: unknown) {
    const { status, code } = failure(e)
    if (status === 401 || code === 4004) disable()
    else console.warn('Discord operation failed', status, code)
  }
  function track(g: Guild, fresh = false) {
    void joined(g, store, fresh).catch(warn)
  }
  bot.on(Events.Error, warn)
  bot.on(Events.ShardError, warn)
  let disconnectedAt = 0
  bot.on(Events.ShardResume, () => {
    disconnectedAt = 0
  })
  bot.on(Events.ShardReady, () => {
    disconnectedAt = 0
  })
  bot.on(Events.ShardDisconnect, (e) => {
    disconnectedAt ||= Date.now()
    if (e.code === 4004) disable()
  })
  bot.on(Events.GuildCreate, (g) => track(g, true))
  bot.on(Events.GuildAvailable, (g) => track(g))
  bot.on(Events.GuildDelete, (g) => {
    store.leave(g.id)
  })
  bot.on(Events.ChannelDelete, (ch) => store.remove(ch.id))
  bot.on(Events.InteractionCreate, (i) => {
    void interact(i, store, busy).catch(warn)
  })
  bot.once(Events.ClientReady, (ready) => {
    for (const g of ready.guilds.cache.values()) track(g)
    for (const { guild } of store.db.query<{ guild: string }, []>('SELECT guild FROM guilds').all())
      if (!ready.guilds.cache.has(guild)) store.leave(guild)
    console.log('Discord connected', ready.guilds.cache.size, 'servers')
  })
  const auth = credentials()
  if (!auth) disable()
  else {
    try {
      const api = await verify(auth.id, auth.token)
      await emojis(api, auth.id).catch(warn)
      await bot.login(auth.token)
    } catch (e) {
      if (
        failure(e).status === 401 ||
        (e instanceof Error &&
          ['TokenInvalid', 'Check application ID and Gateway settings'].includes(
            'code' in e ? String(e.code) : e.message
          ))
      )
        disable()
      else throw e
    }
  }
  let poll = 0,
    facets = 0
  while (!stopping) {
    const now = Date.now()
    if (now >= poll) {
      poll = now + 15000
      for (const [key, d] of drafts) if (d.expires <= now) drafts.delete(key)
      store.purge()
      const db = runtime()
      if (!disabled && db) {
        store.ingest(db)
        if (now >= facets) {
          store.catalog.refresh(db)
          facets = now + 300000
        }
      }
      if (disabled || !disconnectedAt || now - disconnectedAt < 30000) heartbeat()
    }
    const db = !disabled && bot.isReady() && runtime()
    if (db) {
      for (const s of store.list()) {
        if (s.paused || busy.has(s.channel) || s.retry > now) continue
        const guild = bot.guilds.cache.get(s.guild)
        if (!guild?.available) continue
        const ch = guild.channels.cache.get(s.channel)
        if (!ch) {
          store.remove(s.channel)
          continue
        }
        if (!writable(ch)) {
          store.fail(s, 403)
          continue
        }
        if (s.error === 403)
          store.db.run('UPDATE subscriptions SET error=NULL WHERE channel=?', [s.channel])
        busy.add(s.channel)
        const job = deliver(store, s, db, bot.rest)
          .catch(warn)
          .finally(() => {
            busy.delete(s.channel)
            jobs.delete(job)
          })
        jobs.add(job)
      }
    }
    await Bun.sleep(disabled ? 5000 : 1000)
  }
  await Promise.allSettled(jobs)
  await bot.destroy()
  store.db.close()
  lock.close()
}
if (import.meta.main)
  await start().catch((e) => {
    console.error('Discord startup or storage failure', failure(e).status)
    process.exit(1)
  })

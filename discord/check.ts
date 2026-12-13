import { Events, Routes, type APIEmbed } from 'discord.js'
import { mkdirSync } from 'node:fs'
import { webOrigin } from '../shared/rss/links'
import { discordInvite } from '../shared/discord-bot'
import { command } from './commands'
import { client, credentials, verify, emojis } from './client'
import { directory, invite } from './config'
import { loadCatalog, defaults } from './filters'
import { Store, type Subscription } from './store'
import { failure } from './publisher'
import { welcome, render, icons, outgoing } from './messages'
import { Draft, panel } from './panels'

const mode = process.argv[2] ?? 'check'
const image = async (key: string) =>
  'data:image/gif;base64,' +
  Buffer.from(await Bun.file('discord/emojis/' + key + '.gif').arrayBuffer()).toString('base64')
const demo: Subscription = {
  channel: '1',
  guild: '2',
  revision: 'sample',
  paused: 0,
  count: 9,
  start: 0,
  retry: 0,
  attempts: 0,
  error: null,
  last: null,
  filters: defaults()
}
const item = {
  sequence: 1,
  post: {
    title: 'How PostgreSQL picks an index',
    summary: 'See how table statistics and query costs shape the execution plan.',
    url: webOrigin + '/rss?q=postgresql',
    source: {
      topic: 'Personal Blogs',
      subtopic: 'Databases',
      name: 'Database notes',
      url: webOrigin
    },
    published: '2026-12-13T09:00:00Z',
    articleId: 'sample',
    opens: 128
  }
}
const second = {
  sequence: 2,
  post: {
    ...item.post,
    title: 'Reading a query plan',
    summary: 'Walk through a query step by step.',
    url: webOrigin + '/rss?q=sql',
    articleId: 'example'
  }
}
const sample = () => render(demo, { items: [item] }, invite).body
async function preview() {
  const c = await loadCatalog()
  const d = new Draft('demo', '2', '1')
  const names = Object.keys(icons)
  const esc = Bun.escapeHTML
  const artwork = (
    await Promise.all(
      names.map(
        async (key) =>
          '<figure><img width="52" height="52" src="' +
          (await image(key)) +
          '" alt=""><figcaption>' +
          key +
          '</figcaption></figure>'
      )
    )
  ).join('')
  function tile(label: string, embeds: APIEmbed[], buttons: string[]) {
    return (
      '<section><small>' +
      esc(label) +
      '</small><h3>CSBuddy <b>APP</b></h3>' +
      embeds
        .map(
          (e) =>
            '<article style="border-color:#' +
            e.color?.toString(16).padStart(6, '0') +
            '"><small>' +
            esc(e.author?.name ?? '') +
            '</small><strong>' +
            esc(e.title ?? '') +
            '</strong><p>' +
            esc(
              e.description
                ?.replace(/\\?\[([^\]]+)\]\([^)]+\)/g, '$1')
                .replaceAll('**', '')
                .replace('<#1>', '#backend') ?? ''
            ) +
            '</p><small>' +
            esc(e.footer?.text ?? '') +
            '</small></article>'
        )
        .join('') +
      buttons.map((label) => '<span>' + esc(label) + '</span>').join('') +
      '</section>'
    )
  }
  const entries = [
    welcome(),
    sample(),
    render(demo, { items: [item, second] }).body,
    render(demo, { items: [item, second], report: { day: '2026-12-13', period: '7d' } }).body
  ]
  const labels = ['welcome', 'article', 'stack', 'report']
  const cards = entries.map((e, i) =>
    tile(
      labels[i],
      e.embeds,
      e.components.flatMap((r) => r.components.map((v) => v.label))
    )
  )
  for (const page of ['types', 'paths', 'advanced', 'review']) {
    d.page = page
    const p = panel(d, c)
    cards.push(
      tile(
        'Setup',
        p.embeds,
        p.components.flatMap((r) =>
          r.components.map((component) => {
            const j = component.toJSON()
            return ('placeholder' in j ? j.placeholder + ' ▾' : 'label' in j ? j.label : '') ?? ''
          })
        )
      )
    )
  }
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CSBuddy · Discord</title><style>
 *{box-sizing:border-box}body{color-scheme:dark;background:#0e1115;color:#e4e6ed;font:15px/1.52 system-ui;margin:4% auto;padding:0 18px;max-width:1080px}h1{letter-spacing:-.04em}h1 em{color:#91f4d9;font-style:normal}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,410px),1fr));gap:15px}section,aside{background:#1a1d24;padding:20px;border:1px solid #303543;border-radius:15px}article{background:#232631;border-radius:5px;padding:14px 18px;border-left:4px solid;margin-bottom:8px}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0}strong{display:block;font-size:16px;color:#aed1ff}small,figcaption{color:#bac3d9}section>small{text-transform:uppercase;letter-spacing:2px}h3{margin:10px 0}span,b{display:inline-block;background:#353946;padding:6px 10px;border-radius:6px;font-size:13px;margin:4px 6px 0 0}b{background:#4855c9;font-size:10px;padding:2px 5px}aside{display:flex;flex-wrap:wrap;justify-content:space-around;margin:20px 0}figure{margin:6px;text-align:center;font-size:13px}</style>
 <h1><em>CSBuddy</em> / Discord</h1>Sample posts and channel settings · No live messages<aside>${artwork}</aside><main>${cards.join('')}</main></html>`
  const path = '.storage/discord-' + mode + '.html'
  await Bun.write(path, html)
  console.log(path)
}
async function run() {
  if (mode.endsWith('preview')) return preview()
  const auth = credentials()
  if (!auth) throw Error('Missing credentials')
  const api = await verify(auth.id, auth.token)
  if (mode === 'check') {
    const bot = client()
    try {
      const ready = new Promise<void>((resolve, reject) => {
        bot.once(Events.ClientReady, () => resolve())
        bot.once(Events.Error, reject)
        setTimeout(() => reject(Error('Connection timeout')), 30000).unref()
      })
      await bot.login(auth.token)
      await ready
      console.log(
        'Gateway connected',
        bot.guilds.cache.size,
        'servers',
        (await emojis(api, auth.id)).length,
        'application emoji'
      )
    } finally {
      await bot.destroy()
    }
  } else if (mode === 'register') {
    await api.post(Routes.applicationCommands(auth.id), { body: command.toJSON() })
    console.log('Registered /csbuddy')
  } else if (mode === 'emoji-sync') {
    const existing = await emojis(api, auth.id)
    mkdirSync(directory, { recursive: true })
    const store = new Store(directory + '/discord.sqlite', await loadCatalog())
    for (const key of Object.keys(icons)) {
      const name = 'csbuddy_' + key
      const data = await image(key)
      const hash = Bun.SHA256.hash(data, 'hex')
      const current = existing.find((e) => e.name === name)
      if (
        current &&
        store.db
          .query('SELECT 1 FROM application_emojis WHERE name=? AND id=? AND hash=?')
          .get(name, current.id, hash)
      )
        continue
      if (current) continue
      const created = (await api.post(Routes.applicationEmojis(auth.id), {
        body: { name, image: data }
      })) as { id: string }
      store.db.run('INSERT OR REPLACE INTO application_emojis VALUES(?,?,?)', [
        name,
        created.id,
        hash
      ])
      console.log('Added', name)
    }
    store.db.close()
  } else if (mode === 'test-message') {
    const channel = Bun.env.DISCORD_TEST_CHANNEL
    if (!channel || !discordInvite(channel)) throw Error('Specify a test channel')
    await api.post(Routes.channelMessages(channel), {
      body: { ...welcome(), ...outgoing(crypto.randomUUID()) }
    })
  }
}
await run().catch((e) => {
  const { status, code } = failure(e)
  console.error('Discord check failed. Verify settings and permissions.', status, code)
  process.exitCode = 1
})

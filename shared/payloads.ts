import type { Article, Config, Provider } from './connections'

export const layouts = {
  Discord: ['Embeds', 'Text'],
  Slack: ['Block Kit', 'Text'],
  Gotify: ['Notification', 'Markdown'],
  ntfy: ['Notification', 'Markdown'],
  n8n: ['Article list', 'Per article', 'Array', 'Form', 'Text'],
  Make: ['Article list', 'Per article', 'Array', 'Form'],
  Zapier: ['Article list', 'Per article', 'Array', 'Form', 'Text'],
  Custom: ['Article list', 'Per article', 'Array', 'Form', 'Text'],
  Telegram: []
} satisfies Record<Provider, string[]>
export const articleFields = [
  'title',
  'url',
  'summary',
  'source',
  'sourceUrl',
  'topic',
  'publishedAt',
  'discoveredAt',
  'opens'
] as const
export const defaults = {
  poll: '',
  answers: 'Yes\nNo',
  duration: 24,
  multiple: false,
  actionUrl: '',
  actionLabel: 'Acknowledge',
  sourceButton: false,
  title: '',
  style: '',
  summary: true,
  source: true,
  topic: false,
  date: false,
  button: true,
  color: '#57d5bb',
  silent: false,
  tts: false,
  suppress: false,
  image: '',
  thumbnail: '',
  footer: '',
  divider: true,
  heading: true,
  click: true,
  icon: '',
  attach: '',
  delay: '',
  cache: true,
  firebase: true,
  sequence: '',
  clear: false,
  root: 'items',
  fields: [...articleFields] as string[],
  label: 'Read article'
}
export type Payload = typeof defaults
export function preset(provider: Provider): Payload | undefined {
  if (provider === 'Telegram' || provider === 'Custom') return
  return {
    ...defaults,
    style: layouts[provider][0],
    root: provider === 'n8n' ? 'articles' : 'items'
  }
}
export function formatFor(provider: Provider, style: string) {
  if (provider === 'ntfy') return 'Text'
  if (['Discord', 'Slack', 'Gotify'].includes(provider)) return 'JSON'
  return style === 'Form' || style === 'Text' ? style : 'JSON'
}
export function perArticle(c: Config) {
  return c.payload?.style === 'Per article' || c.payload?.style === 'Form'
}
export function forumFields(c: Config, title: string) {
  if (!c.forum) return {}
  return {
    thread_name: shorten(
      c.forum.replaceAll('{{title}}', () => title),
      100
    ),
    applied_tags: c.tags ? c.tags.split(',').map((t) => t.trim()) : undefined
  }
}
export function payloadProblem(c: Config) {
  if (c.forum && (c.provider !== 'Discord' || !c.forum.trim() || c.thread || c.format !== 'JSON'))
    return 'For new forum posts use JSON and leave the existing thread ID empty.'
  if (c.tags && (!c.forum || !/^\d{1,20}(?:, *\d{1,20}){0,4}$/.test(c.tags)))
    return 'Enter up to five comma-separated tag IDs for new forum posts.'
  if (
    c.thread &&
    !(
      (c.provider === 'Slack' && /^\d{10,13}\.\d{1,6}$/.test(c.thread)) ||
      (c.provider === 'Discord' && /^\d{1,20}$/.test(c.thread))
    )
  )
    return 'Check the thread ID or timestamp.'
  const p = c.payload
  if (!p) return ''
  if (['Discord', 'Slack', 'Gotify', 'ntfy'].includes(c.provider) && c.method !== 'POST')
    return 'Choose POST under Advanced HTTP settings.'
  if (p.poll) {
    const answers = p.answers.split('\n')
    if (
      !p.poll.trim() ||
      answers.length < 2 ||
      answers.length > 10 ||
      answers.some((a) => !a.trim() || a.length > 55)
    )
      return 'Enter a poll question and 2–10 answers of up to 55 characters each.'
  }
  if (p.actionUrl && !p.actionLabel.trim()) return 'Enter a label for the HTTP action.'
  if (p.delay && !p.cache) return 'Enable caching to schedule an ntfy message.'
  if (!(layouts[c.provider] as string[]).includes(p.style))
    return 'Choose a supported payload style.'
  if (c.format !== formatFor(c.provider, p.style)) return 'Check the request format.'
  if (!p.fields.some((k) => k !== 'opens' || c.mostRead) && p.style !== 'Text')
    return 'Select at least one article field.'
  if (
    p.style === 'Article list' &&
    (!/^[a-zA-Z][\w-]{0,49}$/.test(p.root) ||
      [
        'constructor',
        'prototype',
        'count',
        'connection',
        'first',
        'event',
        'deliveryId',
        'timestamp'
      ].includes(p.root))
  )
    return 'Choose a unique list key starting with a letter.'
  if (!/^#[a-f\d]{6}$/i.test(p.color)) return 'Choose a six-digit hex color.'
  if (p.button && !p.label.trim() && !(c.provider === 'Slack' && p.style === 'Text'))
    return 'Enter a button label.'
  if (p.sequence && !/^[A-Za-z0-9_-]{1,64}$/.test(p.sequence))
    return 'Use letters, digits, underscores or hyphens for the sequence ID.'
  for (const url of [p.image, p.thumbnail, p.icon, p.attach, p.actionUrl])
    if (
      url &&
      (!URL.canParse(url) ||
        new URL(url).protocol !== 'https:' ||
        new URL(url).username ||
        new URL(url).password)
    )
      return 'Use an HTTPS address without credentials for media.'
  return ''
}
const shorten = (s: string, n: number) =>
  s.length <= n ? s : s.slice(0, n - 1).replace(/[\uD800-\uDBFF]$/, '') + '…'
const escapeSlack = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const escapeMD = (s: string) => s.replace(/([\\[\]()*_~`|<>!#])/g, '\\$1')
function link(url: string) {
  return url.replace(/[()<>\s\\]/g, (ch) => '%' + ch.charCodeAt(0).toString(16))
}
export function articleLines(a: Article, p: Payload) {
  return [
    a.opens && a.opens + (a.opens === 1 ? ' open' : ' opens'),
    p.source && a.source.name,
    p.topic && a.source.topic,
    p.date && a.published?.slice(0, 10)
  ]
    .filter(Boolean)
    .join(' · ')
}
function row(a: Article, p: Payload) {
  const values = {
    title: a.title,
    url: a.url,
    summary: a.summary,
    source: a.source.name,
    sourceUrl: a.source.url,
    topic: a.source.topic,
    publishedAt: a.published,
    discoveredAt: a.discoveredAt,
    opens: a.opens
  }
  return Object.fromEntries(
    articleFields
      .filter((k) => p.fields.includes(k) && (k !== 'opens' || a.opens))
      .map((k) => [k, values[k]])
  )
}
export function compose(
  c: Config,
  p: Payload,
  articles: Article[],
  id: string,
  event: string,
  now: string
) {
  let base: Record<string, unknown> = {}
  if (c.provider !== 'ntfy') {
    try {
      const parsed = JSON.parse(c.template)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) base = parsed
    } catch {
      /* Custom text templates are independent of the preset. */
    }
  }
  const first = articles[0]
  const name = c.name.trim() || 'CSBuddy'
  const summary = (a: Article) => (p.summary ? shorten(a.summary, 300) : '')
  const lines = (a: Article) => articleLines(a, p)
  const body = (md: boolean) =>
    articles
      .map((a) =>
        [
          md ? '[' + escapeMD(a.title) + '](' + link(a.url) + ')' : a.title,
          lines(a),
          summary(a),
          md ? '' : a.url
        ]
          .filter(Boolean)
          .map((s, i) => (md && i > 0 ? escapeMD(s) : s))
          .join('\n')
      )
      .join('\n\n')
  if (c.provider === 'Discord') {
    const embeds = p.style === 'Embeds'
    return JSON.stringify({
      ...forumFields(c, first.title),
      username:
        typeof base.username === 'string' && base.username ? shorten(base.username, 80) : undefined,
      avatar_url:
        typeof base.avatar_url === 'string' && base.avatar_url ? base.avatar_url : undefined,
      allowed_mentions: { parse: [] },
      flags: (p.silent ? 4096 : 0) | (!embeds && p.suppress ? 4 : 0),
      tts: p.tts,
      content: embeds ? (p.heading ? '**' + escapeMD(name) + '**' : '') : body(false),
      embeds: embeds
        ? articles.map((a) => ({
            title: shorten(a.title, 256),
            url: a.url,
            color: parseInt(p.color.slice(1), 16),
            description: escapeMD(summary(a)) || undefined,
            author: p.source && a.source.name ? { name: shorten(a.source.name, 256) } : undefined,
            fields:
              p.topic && a.source.topic
                ? [{ name: 'Topic', value: shorten(a.source.topic, 1024), inline: true }]
                : undefined,
            timestamp: p.date && a.published ? a.published : undefined,
            thumbnail: p.thumbnail ? { url: p.thumbnail } : undefined,
            image: p.image ? { url: p.image } : undefined,
            footer: p.footer ? { text: p.footer } : undefined
          }))
        : undefined,
      poll: p.poll
        ? {
            question: {
              text: shorten(
                p.poll.replaceAll('{{title}}', () => first.title),
                300
              )
            },
            answers: p.answers.split('\n').map((text) => ({ poll_media: { text: text.trim() } })),
            duration: p.duration,
            allow_multiselect: p.multiple
          }
        : undefined,
      components:
        p.button && articles.length === 1 && first.url.length <= 512
          ? [{ type: 1, components: [{ type: 2, style: 5, label: p.label, url: first.url }] }]
          : undefined
    })
  }
  if (c.provider === 'Slack') {
    const blocks: object[] = []
    if (p.heading) blocks.push({ type: 'header', text: { type: 'plain_text', text: name } })
    articles.forEach((a, i) => {
      if (i && p.divider) blocks.push({ type: 'divider' })
      const title = escapeSlack(shorten(a.title, 220).replaceAll('|', '｜'))
      const text = [
        '<' + escapeSlack(link(a.url).replaceAll('|', '%7C')) + '|' + title + '>',
        escapeSlack(lines(a)),
        escapeSlack(summary(a))
      ]
        .filter(Boolean)
        .join('\n')
      blocks.push({
        type: 'section',
        text: { type: 'mrkdwn', verbatim: true, text },
        accessory: p.button
          ? {
              type: 'button',
              text: { type: 'plain_text', text: p.label },
              url: a.url,
              action_id: 'read_' + i
            }
          : undefined
      })
    })
    if (p.image) blocks.push({ type: 'image', image_url: p.image, alt_text: name })
    if (p.footer)
      blocks.push({ type: 'context', elements: [{ type: 'plain_text', text: p.footer }] })
    const rich = p.style === 'Block Kit'
    return JSON.stringify({
      text: rich ? shorten(escapeSlack(body(false)), 3600) : escapeSlack(body(false)),
      mrkdwn: false,
      unfurl_links: base.unfurl_links !== false,
      unfurl_media: base.unfurl_media !== false,
      blocks: rich ? blocks : undefined,
      thread_ts: c.thread || undefined
    })
  }
  if (c.provider === 'Gotify') {
    const markdown = p.style === 'Markdown'
    const title = String(base.title || name).replace(
      /\{\{(connectionName|title|source|topic|count)\}\}/g,
      (_, key: string) =>
        ({
          connectionName: name,
          title: first.title,
          source: first.source.name,
          topic: first.source.topic,
          count: String(articles.length)
        })[key] ?? ''
    )
    return JSON.stringify({
      title,
      priority: Number.isInteger(base.priority) ? base.priority : 5,
      message: body(markdown),
      extras: {
        'client::action': p.actionUrl
          ? { buttons: [{ label: p.actionLabel, http: { method: 'POST', url: p.actionUrl } }] }
          : undefined,
        'client::display': { contentType: markdown ? 'text/markdown' : 'text/plain' },
        'client::notification': {
          click: p.click ? { url: first.url } : undefined,
          bigImageUrl: p.image || undefined
        }
      }
    })
  }
  if (c.provider === 'ntfy') return body(p.style === 'Markdown')
  if (p.style === 'Text') return body(false)
  const meta = {
    ...(base.count !== undefined ? { count: articles.length } : {}),
    ...(base.connection !== undefined ? { connection: name } : {}),
    ...(base.event !== undefined ? { event } : {}),
    ...(base.deliveryId !== undefined ? { deliveryId: id } : {}),
    ...(base.timestamp !== undefined ? { timestamp: now } : {}),
    ...(base.first !== undefined ? { first: row(first, p) } : {})
  }
  const records = articles.map((a) => row(a, p))
  if (p.style === 'Form')
    return new URLSearchParams(
      Object.entries({ ...meta, ...records[0] }).map(([k, v]) => [
        k,
        typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '')
      ])
    ).toString()
  return JSON.stringify(
    p.style === 'Article list'
      ? { ...meta, [p.root]: records }
      : p.style === 'Array'
        ? records.map((record) => ({ ...meta, ...record }))
        : { ...meta, ...records[0] }
  )
}

export function notificationHeaders(c: Config, a: Article) {
  const p = c.payload
  if (c.provider !== 'ntfy' || !p) return {}
  const fields: Record<string, string> = {
    'X-Title': (p.title || c.name).replaceAll('{{title}}', () => a.title).slice(0, 200),
    'X-Priority': String(c.ntfyPriority)
  }
  if (c.ntfyTags) fields['X-Tags'] = c.ntfyTags
  if (p.click) fields['X-Click'] = a.url
  if (p.icon) fields['X-Icon'] = p.icon
  if (p.attach) fields['X-Attach'] = p.attach
  if (p.sequence) fields['X-Sequence-ID'] = p.sequence
  if (p.delay) fields['X-Delay'] = p.delay
  if (!p.cache) fields['X-Cache'] = 'no'
  if (!p.firebase) fields['X-Firebase'] = 'no'
  if (p.style === 'Markdown') fields['X-Markdown'] = 'yes'
  const actions = []
  if (p.button) actions.push({ action: 'view', label: p.label, url: a.url, clear: p.clear })
  if (p.sourceButton)
    actions.push({ action: 'view', label: 'Source feed', url: a.source.url, clear: p.clear })
  if (actions.length) fields['X-Actions'] = JSON.stringify(actions)
  return fields
}
export function tooLarge(c: Config, body: string) {
  if (!c.payload || !body.startsWith('{')) return false
  if (c.provider === 'Discord') {
    const { embeds = [] } = JSON.parse(body)
    let size = 0
    for (const e of embeds)
      size +=
        e.title.length +
        (e.description?.length ?? 0) +
        (e.author?.name?.length ?? 0) +
        (e.footer?.text?.length ?? 0) +
        (e.fields?.[0]?.value.length ?? 0) +
        (e.fields ? 5 : 0)
    return embeds.length > 10 || size > 6000
  }
  if (c.provider === 'Slack') {
    const { blocks = [], text } = JSON.parse(body)
    return (
      text.length > 3700 ||
      blocks.length >= 50 ||
      blocks.some((b: { text?: { text: string } }) => Number(b.text?.text.length) > 3000)
    )
  }
  return false
}

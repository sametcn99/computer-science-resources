import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type APIEmbed
} from 'discord.js'
import { fields, types, defaults, type Catalog, type Filters } from './filters'
import { card, clip, colors, icon } from './messages'
import { normalize } from '../shared/search'
import type { Subscription } from './store'
import { reports, inviteEvery } from './config'

export class Draft {
  key = crypto.randomUUID()
  expires = Date.now() + 10 * 60000
  page = 'types'
  parent = ''
  offset = 0
  results: [string, string][] = []
  filters: Filters
  revision?: string
  constructor(
    readonly user: string,
    readonly guild: string,
    readonly channel: string,
    subscription?: Subscription
  ) {
    this.revision = subscription?.revision
    this.filters = subscription ? structuredClone(subscription.filters) : defaults()
    if (!reports)
      this.filters.types = this.filters.types.filter((t) => t === 'article' || t === 'resource')
  }
  valid(user: string, guild: string, channel: string) {
    return (
      this.user === user &&
      this.guild === guild &&
      this.channel === channel &&
      this.expires > Date.now()
    )
  }
  id = (action: string) => 'cs:' + this.key + ':' + action
}
export const drafts = new Map<string, Draft>()
export function summary(f: Filters, c: Catalog) {
  const list = (values: string[], labels: Map<string, string>) =>
    clip(values.map((v) => labels.get(v) ?? '⚠ Missing selection').join(', '), 450)
  return [
    '**Updates** · ' + (f.types.map((t) => types[t]).join(', ') || 'Choose at least one'),
    '**Interests** · ' + (list(f.paths, c.names) || 'All categories'),
    '**Publishers** · ' + (list(f.sources, c.publishers) || 'All'),
    '**Excluded publishers** · ' + (list(f.excludedSources, c.publishers) || 'None'),
    '**Include (' + (f.all ? 'all' : 'any') + ')** · ' + (f.include || 'Any'),
    '**Exclude** · ' + (f.exclude || 'None'),
    '**Search in** · ' + f.fields.join(', '),
    '**Invite button** · ' + (inviteEvery && f.invite ? 'Every ' + inviteEvery + ' posts' : 'Off')
  ].join('\n')
}
export function choosePaths(c: Catalog, paths: string[], parent: string, selected: string[]) {
  const visible = c.nodes.filter((n) => n.parent === parent).map((n) => n.id)
  const remaining = paths.filter(
    (id) =>
      !visible.includes(id) &&
      !selected.some((k) => id.startsWith(k + '/') || k.startsWith(id + '/'))
  )
  return remaining.concat(selected)
}
type Option = { label: string; value: string; default?: boolean; description?: string }
type Buttons = ActionRowBuilder<ButtonBuilder>
type Menu = ActionRowBuilder<StringSelectMenuBuilder>
export function panel(d: Draft, c: Catalog, notice = '', examples: APIEmbed[] = []) {
  const f = d.filters
  const components: (Buttons | Menu)[] = []
  function buttons(...items: [string, string, ButtonStyle?][]) {
    components.push(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        items.map(([id, label, style]) =>
          new ButtonBuilder()
            .setCustomId(d.id(id))
            .setLabel(label)
            .setStyle(style ?? ButtonStyle.Secondary)
        )
      )
    )
  }
  function menu(id: string, placeholder: string, options: Option[], min = 0, max = options.length) {
    if (options.length)
      components.push(
        new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(d.id(id))
            .setPlaceholder(placeholder)
            .setMinValues(min)
            .setMaxValues(max)
            .addOptions(options)
        )
      )
  }
  let title = 'Channel setup'
  let extra = ''
  switch (d.page) {
    case 'types': {
      title = '1 / 4 · Choose updates'
      const options = Object.entries(types)
        .filter(([k]) => reports || k === 'article' || k === 'resource')
        .map(([value, label]) => ({ label, value, default: f.types.some((t) => t === value) }))
      menu('types', 'Content types', options, 1)
      buttons(['go-paths', 'Next', ButtonStyle.Primary], ['cancel', 'Cancel'])
      break
    }
    case 'paths': {
      title = '2 / 4 · ' + (c.names.get(d.parent) ?? 'Categories')
      const nodes = c.nodes.filter((n) => n.parent === d.parent)
      const options = nodes.map((n) => ({
        label: n.name,
        value: n.id,
        default: f.paths.includes(n.id)
      }))
      menu('paths', 'Follow entire branches', options)
      const branches = options
        .filter((o) => c.nodes.some((n) => n.parent === o.value))
        .map(({ label, value }) => ({ label, value }))
      menu('drill', 'Choose individual topics within…', branches, 1, 1)
      extra =
        'Open a branch to narrow it. A full branch includes future topics. Empty selection follows all categories.'
      buttons(
        [d.parent ? 'up' : 'go-types', 'Back'],
        ['clearPaths', 'All categories'],
        ['go-advanced', 'Next', ButtonStyle.Primary],
        ['cancel', 'Cancel']
      )
      break
    }
    case 'advanced':
      title = '3 / 4 · Refine your subscription'
      menu(
        'fields',
        'Keyword fields',
        fields.map((value) => ({ label: value, value, default: f.fields.includes(value) })),
        1
      )
      buttons(
        ['sources', 'Publishers'],
        ['excludedSources', 'Exclude publishers'],
        ['keywords', 'Keywords', ButtonStyle.Primary]
      )
      buttons(
        ['any', f.all ? 'Switch to Match any' : 'Switch to Match all'],
        ['toggle', f.invite ? 'Hide invite button' : 'Show invite button'],
        ['reset', 'Reset filters']
      )
      buttons(
        ['go-paths', 'Back'],
        ['go-review', 'Review', ButtonStyle.Primary],
        ['cancel', 'Cancel']
      )
      break
    case 'sources':
    case 'excludedSources': {
      title =
        icon('search') + ' ' + (d.page === 'sources' ? 'Include publishers' : 'Exclude publishers')
      const selected = f[d.page]
      const slice = d.results.slice(d.offset, d.offset + 24)
      const options = slice.map(([url, name], i) => ({
        value: String(d.offset + i),
        label: clip(name, 100),
        description: clip(url, 100),
        default: selected.includes(url)
      }))
      menu('publishers', 'Toggle publishers on this page', options)
      extra = d.results.length
        ? 'Page ' +
          (1 + d.offset / 24) +
          ' of ' +
          Math.ceil(d.results.length / 24) +
          ' · ' +
          d.results.length +
          ' matches'
        : 'No matches. Try another search.'
      buttons(
        ['prev', 'Previous'],
        ['next', 'Next'],
        [d.page, 'Search'],
        ['clear', 'Clear list'],
        ['go-advanced', 'Done', ButtonStyle.Primary]
      )
      break
    }
    case 'remove':
      title = 'Remove this subscription?'
      extra = 'Pending posts and all channel settings will be removed.'
      buttons(['confirm', 'Unsubscribe', ButtonStyle.Danger], ['cancel', 'Cancel'])
      break
    default:
      title = '4 / 4 · Review subscription'
      extra =
        'Delivery starts with new events. Rankings can include earlier posts in the reporting window.'
      buttons(
        ['go-advanced', 'Edit'],
        ['preview', 'Preview'],
        ['save', d.revision ? 'Save changes' : 'Subscribe', ButtonStyle.Success],
        ['cancel', 'Cancel']
      )
  }
  const body = ['<#' + d.channel + '>', notice, extra, summary(f, c)].filter(Boolean).join('\n\n')
  return {
    embeds: [
      card(icon('settings') + ' ' + title, body, notice ? colors.warning : colors.mint),
      ...examples
    ],
    components,
    allowedMentions: { parse: [] }
  }
}
export function modal(d: Draft, action: string) {
  const m = new ModalBuilder()
    .setTitle(action === 'keywords' ? 'Keyword filters' : 'Find publishers')
    .setCustomId(d.id('form-' + action))
  function input(id: string, label: string, value: string, max: number) {
    const item = new TextInputBuilder()
      .setCustomId(id)
      .setLabel(label)
      .setRequired(false)
      .setStyle(TextInputStyle.Short)
      .setMaxLength(max)
    if (value) item.setValue(value)
    m.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(item))
  }
  if (action === 'keywords') {
    input('include', 'Include words or phrases, comma separated', d.filters.include, 512)
    input('exclude', 'Exclude words or phrases, comma separated', d.filters.exclude, 512)
  } else input('query', 'Name, domain or URL (blank for all)', '', 100)
  return m
}
export function change(d: Draft, c: Catalog, action: string, values: string[]) {
  const f = d.filters
  if (action.startsWith('go-')) {
    d.parent = ''
    d.page = action.slice(3)
  }
  if (action === 'types') f.types = values as Filters['types']
  if (action === 'fields') f.fields = values as Filters['fields']
  if (action === 'paths') f.paths = choosePaths(c, f.paths, d.parent, values)
  if (action === 'drill') d.parent = values[0]
  if (action === 'up') d.parent = d.parent.split('/').slice(0, -1).join('/')
  if (action === 'clearPaths') {
    d.parent = ''
    f.paths = []
  }
  if (action === 'any') f.all = !f.all
  if (action === 'toggle') f.invite = !f.invite
  if (action === 'reset') d.filters = { ...defaults(), types: f.types, invite: f.invite }
  if (action === 'form-keywords') {
    f.include = values[0]
    f.exclude = values[1]
  }
  if (action === 'form-sources' || action === 'form-excludedSources') {
    d.page = action.slice(5)
    d.offset = 0
    const query = normalize(values[0])
    d.results = [...c.publishers]
      .filter(([url, name]) => normalize(name + ' ' + url).includes(query))
      .sort((a, b) => a[1].localeCompare(b[1], 'en'))
  }
  if (d.page === 'sources' || d.page === 'excludedSources') {
    if (action === 'prev') d.offset = Math.max(0, d.offset - 24)
    if (action === 'next' && d.offset + 24 < d.results.length) d.offset += 24
    const list = d.page
    if (action === 'clear') f[list] = []
    if (action === 'publishers') {
      const visible = new Set(d.results.slice(d.offset, d.offset + 24).map(([url]) => url))
      const selected = values.map((i) => d.results[Number(i)][0])
      const updated = f[list].filter((url) => !visible.has(url)).concat(selected)
      if (updated.length > 24) return 'Choose up to 24 publishers per list.'
      f[list] = updated
    }
  }
  return ''
}

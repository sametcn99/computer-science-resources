import { readFileSync } from 'node:fs'
import { z } from 'zod'

const text = z.string().trim().min(1)
const host = text.regex(/^(?:[a-z0-9-]+\.)+[a-z0-9-]+$/)
const hosts = z.array(host).min(1)
const resourceUrl = text
  .max(4096)
  .regex(/^https?:\/\//)
  .meta({ format: 'uri' })
const url = text
  .max(4096)
  .regex(/^https:\/\/[^\s@#/?]+(?:[/?][^\s#]*)?$/)
  .refine((value) => {
    const u = URL.parse(value)
    return u && u.protocol === 'https:' && !u.port && !u.username && !u.password && !u.hash
  }, 'Expected an HTTPS URL without credentials, custom port or fragment')
  .meta({ format: 'uri' })
const path = text.regex(/^\//)
const pattern = text
  .max(2048)
  .transform((value, ctx) => {
    try {
      return new RegExp(value, 'i')
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Invalid regular expression' })
      return z.NEVER
    }
  })
  .meta({
    format: 'regex',
    description: 'Case-insensitive JavaScript regular expression without delimiters.'
  })
export const schemaPath = (name: string) => '../schemas/rss/' + name + '.json'
const pin = z
  .strictObject({
    url: resourceUrl,
    feedUrl: url,
    datedIndex: pattern.optional(),
    sectionIndex: z.strictObject({ url, pathPrefix: path }).optional()
  })
  .refine((p) => !(p.datedIndex && p.sectionIndex), 'Choose one index mode')
  .meta({ not: { required: ['datedIndex', 'sectionIndex'] } })
const sources = z.strictObject({
  $schema: z.literal(schemaPath('sources')),
  catalogOnly: z.array(resourceUrl).meta({ uniqueItems: true }),
  pinnedOnlyTopics: z.array(text),
  aggregatorTopics: z.array(text),
  blockedFeeds: z.array(
    z.strictObject({
      url: url.refine((href) => !URL.parse(href)?.search, 'Use the query field for parameters'),
      query: z.record(text, text).optional()
    })
  ),
  pins: z.array(pin)
})
const publisher = z.strictObject({
  host,
  url,
  name: text,
  topic: text,
  onlyPaths: z.array(path).min(1).optional(),
  keepPaths: z.array(path).optional(),
  keepSourcePath: z.boolean().optional()
})
const filters = z.strictObject({
  $schema: z.literal(schemaPath('filters')),
  exclude: z.array(
    z
      .strictObject({
        hosts: hosts.optional(),
        hostSuffix: text.regex(/^\./).optional(),
        url: pattern.optional(),
        path: pattern.optional(),
        title: pattern.optional()
      })
      .refine((r) => r.url || r.path || r.title, 'An exclusion needs at least one condition')
      .meta({ anyOf: [{ required: ['url'] }, { required: ['path'] }, { required: ['title'] }] })
  ),
  sections: z.array(
    z
      .strictObject({
        hosts,
        excludeCategory: pattern.optional(),
        excludeTitle: pattern.optional(),
        includePath: pattern.optional(),
        includeTitle: pattern.optional(),
        includeTitleOrCategory: pattern.optional()
      })
      .refine((r) => Object.keys(r).length > 1, 'Missing section condition')
      .meta({ minProperties: 2 })
  ),
  languages: z.array(
    z.union([
      z
        .strictObject({ host, words: z.array(text).min(1), minimum: z.number().int().positive() })
        .refine((r) => r.minimum <= new Set(r.words).size, 'Not enough distinct words'),
      z.strictObject({ host, text: z.array(pattern).min(1) }),
      z.strictObject({ host, title: pattern, summary: pattern })
    ])
  ),
  sourceRules: z.array(
    z
      .strictObject({
        topic: text.optional(),
        host: host.optional(),
        sourcePath: pattern.optional(),
        sourceUrl: resourceUrl.optional(),
        excludeTitle: pattern.optional(),
        excludeSummary: pattern.optional(),
        excludePath: pattern.optional(),
        matchQuery: text.optional(),
        requireTitleOrPath: pattern.optional()
      })
      .refine((r) => r.topic || r.host || r.sourcePath || r.sourceUrl, 'Missing source scope')
      .refine(
        (r) =>
          r.excludeTitle ||
          r.excludeSummary ||
          r.excludePath ||
          r.matchQuery ||
          r.requireTitleOrPath,
        'Missing source condition'
      )
      .meta({
        allOf: [
          {
            anyOf: ['topic', 'host', 'sourcePath', 'sourceUrl'].map((key) => ({ required: [key] }))
          },
          {
            anyOf: [
              'excludeTitle',
              'excludeSummary',
              'excludePath',
              'matchQuery',
              'requireTitleOrPath'
            ].map((key) => ({ required: [key] }))
          }
        ]
      })
  )
})
const normalization = z.strictObject({
  $schema: z.literal(schemaPath('normalization')),
  revisions: z.array(z.strictObject({ host, pathPrefix: path, removeQuery: z.array(text).min(1) })),
  identities: z.array(z.strictObject({ preferredHost: host, aliases: hosts, path: pattern })),
  summaries: z.array(
    z
      .strictObject({
        hosts,
        hide: pattern.optional(),
        trimFrom: pattern.optional(),
        tags: z.array(text).optional(),
        literalElements: z.array(text.regex(/^[a-z][\w-]*$/)).optional(),
        titleTag: z.strictObject({ pattern, label: text }).optional(),
        frontMatter: z.boolean().optional(),
        discussion: z
          .strictObject({ label: text, urlPrefix: url, metadata: pattern, articleSuffix: pattern })
          .optional()
      })
      .refine((r) => Object.keys(r).length > 1, 'Missing summary rule')
      .meta({ minProperties: 2 })
  )
})
function index<T>(rows: T[], keys: (row: T) => string[], label: string) {
  const map = new Map<string, T>()
  for (const row of rows)
    for (const key of keys(row)) {
      if (map.has(key)) throw Error('Duplicate ' + label + ' for ' + key)
      map.set(key, row)
    }
  return map
}
const rights = z.strictObject({
  $schema: z.literal(schemaPath('rights')),
  defaultMode: z.enum(['links-only', 'web-only', 'excerpts']),
  publishers: z.array(
    z
      .strictObject({
        hosts,
        mode: z.enum(['excluded', 'links-only', 'web-only', 'excerpts']),
        maxExcerptLength: z.number().int().min(1).max(240).optional(),
        policyUrl: url.optional()
      })
      .refine((r) => r.mode !== 'excerpts' || r.policyUrl, 'Document redistribution permission')
  )
})
export const schemas = {
  rights,
  sources,
  publishers: z.strictObject({
    $schema: z.literal(schemaPath('publishers')),
    publishers: z.array(publisher)
  }),
  filters,
  normalization
}
export function readRules(root = 'data/rss', previousVersion?: string) {
  const files = Object.fromEntries(
    Object.keys(schemas).map((name) => [name, readFileSync(root + '/' + name + '.json', 'utf8')])
  )
  const version = Bun.SHA256.hash(JSON.stringify(files), 'hex')
  if (version === previousVersion) return
  function parse<T extends z.ZodType>(name: keyof typeof schemas, schema: T) {
    try {
      return schema.parse(JSON.parse(files[name]))
    } catch (e) {
      throw Error(root + '/' + name + '.json: ' + String(e))
    }
  }
  const policy = parse('rights', schemas.rights)
  index(policy.publishers, (r) => r.hosts, 'publisher rights')
  const sources = parse('sources', schemas.sources)
  const filters = parse('filters', schemas.filters)
  const normalization = parse('normalization', schemas.normalization)
  const pins = index(sources.pins, (r) => [r.url], 'source pin')
  const blockedFeeds = sources.blockedFeeds.map((r) => ({ ...r, url: new URL(r.url).href }))
  const blocked = (href: string) => {
    const endpoint = URL.parse(href)
    return (
      !!endpoint &&
      blockedFeeds.some(
        (r) =>
          endpoint.origin + endpoint.pathname === r.url &&
          Object.entries(r.query ?? {}).every(
            ([key, value]) => endpoint.searchParams.get(key) === value
          )
      )
    )
  }
  const catalogOnly = new Set(sources.catalogOnly)
  if (catalogOnly.size !== sources.catalogOnly.length)
    throw Error('Duplicate catalog-only resource')
  for (const p of pins.values())
    if (blocked(p.feedUrl) || catalogOnly.has(p.url)) throw Error('Excluded RSS pin ' + p.url)
  return {
    version,
    policy,
    sources,
    pins,
    blocked,
    catalogOnly,
    adapters: index(
      sources.pins.filter((r) => r.datedIndex || r.sectionIndex),
      (r) => [r.feedUrl],
      'feed adapter'
    ),
    publishers: index(
      parse('publishers', schemas.publishers).publishers,
      (r) => [r.host],
      'publisher'
    ),
    sections: index(filters.sections, (r) => r.hosts, 'section'),
    languages: index(filters.languages, (r) => [r.host], 'language'),
    exclude: filters.exclude,
    sourceRules: filters.sourceRules,
    summaries: index(normalization.summaries, (r) => r.hosts, 'summary'),
    revisions: index(normalization.revisions, (r) => [r.host], 'revision'),
    identities: index(
      normalization.identities,
      (r) => [r.preferredHost, ...r.aliases],
      'article identity'
    )
  }
}
export type Rules = NonNullable<ReturnType<typeof readRules>>
export function validateSources(rules: Rules, rows: Iterable<{ url: string; topic: string }>) {
  const urls = new Set<string>(),
    topics = new Set<string>()
  for (const row of rows) {
    urls.add(row.url)
    topics.add(row.topic)
  }
  for (const url of [
    ...rules.catalogOnly,
    ...rules.pins.keys(),
    ...rules.sourceRules.flatMap((r) => (r.sourceUrl ? [r.sourceUrl] : []))
  ])
    if (!urls.has(url)) throw Error('Unknown RSS resource ' + url)
  for (const topic of [
    ...rules.sources.pinnedOnlyTopics,
    ...rules.sources.aggregatorTopics,
    ...rules.sourceRules.flatMap((r) => (r.topic ? [r.topic] : [])),
    ...[...rules.publishers.values()].map((p) => p.topic)
  ])
    if (!topics.has(topic)) throw Error('Unknown RSS topic ' + topic)
}

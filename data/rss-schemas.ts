import { isDeepStrictEqual } from 'node:util'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import Ajv from 'ajv'
import { z } from 'zod'
import { schema as connection } from '../shared/connection-schema'
import { host, schemas, schemaPath } from './rss-config'

const text = z.string().trim().min(1)
const topics = z.array(text).max(12)
const views = z.strictObject({
  $schema: z.literal(schemaPath('views')),
  platforms: z.array(
    z.strictObject({ name: text.max(256).refine((s) => !s.includes(' / ')), host })
  ),
  quickTopics: z.array(text).min(1).max(3).meta({ uniqueItems: true }),
  views: z.array(
    z.strictObject({
      id: text.regex(/^[a-z0-9-]+$/),
      name: text,
      filters: z.strictObject({
        tab: z.enum(['All', 'Unread', 'Saved', 'Most Read']).optional(),
        window: z.enum(['24h', '7d']).optional(),
        days: z.enum(['', '1', '7', '30']).optional(),
        query: text.optional(),
        oldest: z.boolean().optional(),
        topics: topics.optional(),
        sources: z
          .array(
            text
              .max(2048)
              .regex(/^https?:\/\//)
              .meta({ format: 'uri' })
          )
          .max(12)
          .optional()
      })
    })
  )
})
const recipes = z.strictObject({
  $schema: z.literal(schemaPath('recipes')),
  recipes: z.array(
    z.strictObject({
      title: connection.shape.name,
      description: text,
      preset: text,
      icon: z.enum([
        'Bell',
        'Blocks',
        'Hash',
        'MessagesSquare',
        'Radio',
        'Workflow',
        'Zap',
        'BrainCircuit',
        'Code2',
        'Newspaper',
        'Rocket',
        'Send',
        'TrendingUp',
        'ShieldCheck'
      ]),
      provider: connection.shape.provider.optional(),
      schedule: connection.shape.schedule,
      limit: connection.shape.limit.optional(),
      include: text.optional(),
      topics: topics.optional()
    })
  )
})

export type Recipe = z.infer<typeof recipes>['recipes'][number]
export type View = z.infer<typeof views>['views'][number]

const files = { ...schemas, views, recipes }
function jsonSchema(name: string, schema: z.ZodType) {
  return JSON.parse(
    JSON.stringify({
      title: 'CSBuddy RSS ' + name,
      ...z.toJSONSchema(schema, { target: 'draft-7', io: 'input' })
    })
  )
}
if (import.meta.main) {
  mkdirSync('data/schemas/rss', { recursive: true })
  for (const [name, schema] of Object.entries(files))
    writeFileSync(
      'data/rss/' + schemaPath(name),
      JSON.stringify(jsonSchema(name, schema), null, 2) + '\n'
    )
}

// Check the editor schema as well as runtime refinements and cross-file references.
export function validateRssFiles(knownTopics: Set<string>, urls: ReadonlyMap<string, string>) {
  const ajv = new Ajv({
    strict: true,
    // Conditional required keys are declared by their enclosing object.
    strictRequired: false,
    formats: {
      uri: (value: string) => URL.canParse(value),
      regex: (value: string) => {
        try {
          new RegExp(value, 'i')
          return true
        } catch {
          return false
        }
      }
    }
  })
  const read = (file: string) => JSON.parse(readFileSync('data/rss/' + file, 'utf8'))
  for (const file of new Bun.Glob('*.json').scanSync('data/rss'))
    if (!Object.hasOwn(files, file.slice(0, -5))) throw Error('Missing RSS schema for ' + file)
  for (const [name, schema] of Object.entries(files)) {
    const actual = read(schemaPath(name))
    if (!isDeepStrictEqual(actual, jsonSchema(name, schema)))
      throw Error('Outdated RSS schema for ' + name + '. Run bun run schemas:rss')
    const check = ajv.compile(actual)
    if (!check(read(name + '.json'))) throw Error(name + '.json ' + ajv.errorsText(check.errors))
  }
  const ids = new Set<string>()
  function checkTopics(topics: string[] = []) {
    for (const topic of topics)
      if (!knownTopics.has(topic)) throw Error('Unknown RSS topic ' + topic)
  }
  const reader = views.parse(read('views.json'))
  const hosts = new Set<string>()
  for (const { name, host } of reader.platforms) {
    if (knownTopics.has(name) || hosts.has(host)) throw Error('Duplicate RSS platform ' + name)
    if (!urls.has('https://' + host + '/')) throw Error('Unknown RSS platform ' + host)
    knownTopics.add(name)
    hosts.add(host)
  }
  checkTopics(reader.quickTopics)
  for (const view of reader.views) {
    if (ids.has(view.id)) throw Error('Duplicate RSS view ' + view.id)
    ids.add(view.id)
    checkTopics(view.filters.topics)
    for (const source of view.filters.sources ?? [])
      if (!urls.has(source)) throw Error('Unknown RSS view source ' + source)
  }
  const titles = new Set<string>()
  for (const recipe of recipes.parse(read('recipes.json')).recipes) {
    if (titles.has(recipe.title)) throw Error('Duplicate RSS recipe ' + recipe.title)
    titles.add(recipe.title)
    if (!ids.has(recipe.preset)) throw Error('Unknown RSS preset ' + recipe.preset)
    checkTopics(recipe.topics)
  }
}
